"""FastAPI backend for the Automated Exam Timetable Generator."""
import threading
from datetime import date, datetime, timedelta, timezone
from pathlib import Path
from typing import Literal

from fastapi import APIRouter, Cookie, Depends, FastAPI, HTTPException, Request, Response
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

from . import auth, scheduler, store


class Course(BaseModel):
    id: str = Field(min_length=1)
    name: str
    department: str


class Room(BaseModel):
    id: str = Field(min_length=1)
    name: str
    capacity: int = Field(gt=0)


class Invigilator(BaseModel):
    id: str = Field(min_length=1)
    name: str
    department: str


class Student(BaseModel):
    id: str = Field(min_length=1)
    name: str
    courses: list[str]


class Period(BaseModel):
    startDate: str
    days: int = Field(ge=1, le=60)
    slots: list[str] = Field(min_length=1, max_length=12)


class Data(BaseModel):
    courses: list[Course]
    rooms: list[Room]
    invigilators: list[Invigilator]
    students: list[Student]
    period: Period


class Exam(BaseModel):
    courseId: str
    day: int = Field(ge=0)
    slot: int = Field(ge=0)
    rooms: list[str]
    invigilators: list[str]


class GenerateRequest(BaseModel):
    algorithm: Literal["dsatur", "welsh-powell"] = "dsatur"
    iterations: int = Field(400, ge=0, le=5000)


class MoveRequest(BaseModel):
    courseId: str
    day: int = Field(ge=0)
    slot: int = Field(ge=0)


app = FastAPI(title="Exam Timetable Generator API", version="1.0.0")
# One lock so two requests never overwrite each other's changes.
lock = threading.Lock()


@app.exception_handler(auth.AuthError)
def auth_error(_: Request, error: auth.AuthError):
    return JSONResponse({"detail": str(error)}, status_code=error.status)


def signed_in(session: str | None = Cookie(None)):
    user = auth.user_for_token(session)
    if not user:
        raise HTTPException(401, "Please sign in")
    return user


def admin_only(user=Depends(signed_in)):
    if user["role"] != "admin":
        raise HTTPException(403, "Only the admin can do this")
    return user


def student_only(user=Depends(signed_in)):
    if user["role"] != "student":
        raise HTTPException(403, "Only a student can do this")
    if auth.describe(user)["defaultPassword"]:
        raise HTTPException(403, "Change your default password first")
    return user


# Everything on this router needs an admin login.
admin = APIRouter(dependencies=[Depends(admin_only)])


class Login(BaseModel):
    username: str = Field(min_length=1, max_length=50)
    password: str = Field(min_length=1, max_length=128)


class PasswordChange(BaseModel):
    current: str = Field(max_length=128)
    new: str = Field(max_length=128)


class NewRequest(BaseModel):
    category: Literal["Exam clash", "Too many exams", "Date or time", "Room", "Wrong course", "Other"]
    courseId: str = Field("", max_length=30)
    message: str = Field(min_length=5, max_length=1000)


class Answer(BaseModel):
    status: Literal["Open", "Resolved", "Rejected"]
    reply: str = Field("", max_length=1000)


@app.post("/api/auth/login")
def login(body: Login, response: Response):
    token, user = auth.login(body.username, body.password)
    response.set_cookie("session", token, httponly=True, samesite="strict", max_age=auth.SESSION_SECONDS)
    return user


@app.get("/api/auth/me")
def me(user=Depends(signed_in)):
    return auth.describe(user)


@app.post("/api/auth/logout")
def logout(response: Response, session: str | None = Cookie(None)):
    auth.logout(session)
    response.delete_cookie("session")
    return {"ok": True}


@app.post("/api/auth/password")
def password(body: PasswordChange, user=Depends(signed_in), session: str | None = Cookie(None)):
    auth.change_password(user, session, body.current, body.new)
    return auth.describe(user)


@app.get("/api/me/timetable")
def my_timetable(user=Depends(student_only)):
    """Only the signed-in student's own exams; no other student's data."""
    state = store.load()
    data = state["data"]
    student = next(s for s in data["students"] if s["id"] == user["id"])
    courses = {c["id"]: c["name"] for c in data["courses"]}
    rooms = {r["id"]: r["name"] for r in data["rooms"]}
    exams = {e["courseId"]: e for e in state["schedule"]}
    start, slots = date.fromisoformat(data["period"]["startDate"]), data["period"]["slots"]
    result = []
    for cid in student["courses"]:
        e = exams.get(cid)
        placed = bool(e) and e["day"] < data["period"]["days"] and e["slot"] < len(slots)
        result.append({
            "courseId": cid, "name": courses.get(cid, cid),
            "date": (start + timedelta(days=e["day"])).isoformat() if placed else None,
            "slot": e["slot"] if placed else None,
            "time": slots[e["slot"]] if placed else None,
            "rooms": [rooms.get(r, r) for r in e["rooms"]] if placed else [],
        })
    result.sort(key=lambda x: (x["date"] is None, x["date"] or "", x["slot"] or 0))
    return {"student": {"id": student["id"], "name": student["name"]}, "exams": result}


@app.get("/api/me/requests")
def my_requests(user=Depends(student_only)):
    return auth.list_requests(user["id"])


@app.post("/api/me/requests")
def send_request(body: NewRequest, user=Depends(student_only)):
    if sum(r["status"] == "Open" for r in auth.list_requests(user["id"])) >= 10:
        raise HTTPException(429, "You already have 10 open requests")
    auth.add_request(user["id"], body.category, body.courseId, body.message.strip())
    return auth.list_requests(user["id"])


@admin.get("/api/requests")
def all_requests():
    names = {s["id"]: s["name"] for s in store.load()["data"]["students"]}
    return [{**r, "studentName": names.get(r["studentId"], "")} for r in auth.list_requests()]


@admin.put("/api/requests/{request_id}")
def answer(request_id: int, body: Answer):
    auth.answer_request(request_id, body.status, body.reply.strip())
    return all_requests()


@admin.post("/api/students/{student_id}/reset-password")
def reset_student(student_id: str):
    user = auth.find_user(student_id)
    if not user or user["role"] != "student":
        raise HTTPException(404, "No such student")
    auth.reset_password(student_id)
    return {"ok": True}


@app.get("/api/health")
def health():
    return {"status": "ok"}


@admin.get("/api/state")
def get_state():
    return store.load()


@admin.put("/api/data")
def put_data(data: Data):
    with lock:
        state = store.load()
        removed = {s["id"] for s in state["data"]["students"]} - {s.id for s in data.students}
        state["data"] = data.model_dump()
        auth.forget_students(removed)
        # Exams of deleted courses must not stay on the timetable.
        ids = {c.id for c in data.courses}
        state["schedule"] = [e for e in state["schedule"] if e["courseId"] in ids]
        return store.save(state)


@admin.put("/api/schedule")
def put_schedule(schedule: list[Exam]):
    with lock:
        state = store.load()
        state["schedule"] = [e.model_dump() for e in schedule]
        return store.save(state)


@admin.post("/api/generate")
def generate(request: GenerateRequest):
    with lock:
        state = store.load()
        try:
            schedule, stats = scheduler.generate(state["data"], request.algorithm, request.iterations)
        except scheduler.SchedulingError as error:
            raise HTTPException(422, str(error))
        state["schedule"] = schedule
        state["lastRun"] = {"ms": stats["ms"], "algorithm": request.algorithm,
                            "at": datetime.now(timezone.utc).isoformat(), "stats": stats}
        return store.save(state)


@admin.post("/api/move")
def move(request: MoveRequest):
    with lock:
        state = store.load()
        try:
            state["schedule"] = scheduler.move_exam(
                state["schedule"], state["data"], request.courseId, request.day, request.slot)
        except scheduler.SchedulingError as error:
            raise HTTPException(404, str(error))
        return store.save(state)


@admin.post("/api/reset")
def reset():
    with lock:
        return store.save(store.seed_state())


app.include_router(admin)

# After `npm run build`, the backend serves the website too (one server, one port).
DIST = Path(__file__).resolve().parents[2] / "frontend" / "dist"
if DIST.is_dir():
    app.mount("/", StaticFiles(directory=DIST, html=True), name="frontend")
