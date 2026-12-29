import pytest
from fastapi.testclient import TestClient

from app import auth
from app.main import app


@pytest.fixture(autouse=True)
def temp_db(tmp_path, monkeypatch):
    monkeypatch.setenv("TIMETABLE_DB", str(tmp_path / "test.db"))
    auth._failures.clear()


def sign_in(username, password):
    client = TestClient(app)
    response = client.post("/api/auth/login", json={"username": username, "password": password})
    return client, response


def student(username="S001", password="Student@123", new="MyNewPass1"):
    client, _ = sign_in(username, password)
    assert client.post("/api/auth/password", json={"current": password, "new": new}).status_code == 200
    return client


def test_nothing_is_open_without_login():
    client = TestClient(app)
    for path in ("/api/state", "/api/requests", "/api/me/timetable"):
        assert client.get(path).status_code == 401
    assert client.post("/api/reset").status_code == 401


def test_student_must_change_default_password_first():
    client, response = sign_in("s001", "Student@123")
    assert response.json()["defaultPassword"] is True
    assert client.get("/api/me/timetable").status_code == 403
    client = student()
    table = client.get("/api/me/timetable").json()
    assert table["student"]["id"] == "S001" and table["exams"]
    assert sign_in("S001", "Student@123")[1].status_code == 401
    assert sign_in("S001", "MyNewPass1")[1].status_code == 200


def test_student_cannot_use_admin_routes():
    client = student()
    assert client.get("/api/state").status_code == 403
    assert client.get("/api/requests").status_code == 403
    assert client.post("/api/generate", json={}).status_code == 403


def test_request_goes_to_admin_and_reply_comes_back():
    client = student()
    client.post("/api/me/requests", json={"category": "Exam clash", "message": "Two papers together"})
    admin, _ = sign_in("admin", "Admin@123")
    request = admin.get("/api/requests").json()[0]
    assert request["studentId"] == "S001"
    admin.put(f"/api/requests/{request['id']}", json={"status": "Resolved", "reply": "Fixed"})
    assert client.get("/api/me/requests").json()[0]["reply"] == "Fixed"
    assert student("S002").get("/api/me/requests").json() == []


def test_new_student_gets_login_and_reset_restores_default():
    admin, _ = sign_in("admin", "Admin@123")
    data = admin.get("/api/state").json()["data"]
    data["students"].append({"id": "S999", "name": "New Student", "courses": ["CS101"]})
    assert admin.put("/api/data", json=data).status_code == 200
    client = student("S999")
    assert admin.post("/api/students/S999/reset-password").status_code == 200
    assert client.get("/api/me/timetable").status_code == 401
    assert sign_in("S999", "Student@123")[1].status_code == 200


def test_repeated_wrong_passwords_are_blocked():
    for _ in range(5):
        assert sign_in("admin", "nope")[1].status_code == 401
    assert sign_in("admin", "Admin@123")[1].status_code == 429
