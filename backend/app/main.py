"""FastAPI backend for the Automated Exam Timetable Generator."""
import threading
from datetime import datetime, timezone
from pathlib import Path
from typing import Literal

from fastapi import FastAPI, HTTPException
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

from . import scheduler, store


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


@app.get("/api/health")
def health():
    return {"status": "ok"}


@app.get("/api/state")
def get_state():
    return store.load()


@app.put("/api/data")
def put_data(data: Data):
    with lock:
        state = store.load()
        state["data"] = data.model_dump()
        # Exams of deleted courses must not stay on the timetable.
        ids = {c.id for c in data.courses}
        state["schedule"] = [e for e in state["schedule"] if e["courseId"] in ids]
        return store.save(state)


@app.put("/api/schedule")
def put_schedule(schedule: list[Exam]):
    with lock:
        state = store.load()
        state["schedule"] = [e.model_dump() for e in schedule]
        return store.save(state)


@app.post("/api/generate")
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


@app.post("/api/move")
def move(request: MoveRequest):
    with lock:
        state = store.load()
        try:
            state["schedule"] = scheduler.move_exam(
                state["schedule"], state["data"], request.courseId, request.day, request.slot)
        except scheduler.SchedulingError as error:
            raise HTTPException(404, str(error))
        return store.save(state)


@app.post("/api/reset")
def reset():
    with lock:
        return store.save(store.seed_state())


# After `npm run build`, the backend serves the website too (one server, one port).
DIST = Path(__file__).resolve().parents[2] / "frontend" / "dist"
if DIST.is_dir():
    app.mount("/", StaticFiles(directory=DIST, html=True), name="frontend")
