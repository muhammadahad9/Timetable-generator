import pytest
from fastapi.testclient import TestClient

from app.constraints import evaluate
from app.main import app


@pytest.fixture
def client(tmp_path, monkeypatch):
    monkeypatch.setenv("TIMETABLE_DB", str(tmp_path / "test.db"))
    client = TestClient(app)
    login = client.post("/api/auth/login", json={"username": "admin", "password": "Admin@123"})
    assert login.status_code == 200
    return client


@pytest.mark.parametrize("algorithm", ["dsatur", "welsh-powell"])
def test_generate_has_no_hard_violations(client, algorithm):
    state = client.post("/api/generate", json={"algorithm": algorithm}).json()
    report = evaluate(state["schedule"], state["data"])
    assert report["hard"] == []
    assert len(state["schedule"]) == len(state["data"]["courses"])
    assert client.get("/api/state").json()["schedule"] == state["schedule"]


def test_move_into_clash_is_reported(client):
    state = client.post("/api/generate", json={}).json()
    a = next(e for e in state["schedule"] if e["courseId"] == "CS101")
    moved = client.post("/api/move", json={"courseId": "MT101", "day": a["day"], "slot": a["slot"]}).json()
    assert any(v["type"] == "Student clash" for v in evaluate(moved["schedule"], moved["data"])["hard"])


def test_deleting_a_course_removes_its_exam(client):
    data = client.get("/api/state").json()["data"]
    data["courses"] = [c for c in data["courses"] if c["id"] != "CS101"]
    state = client.put("/api/data", json=data).json()
    assert "CS101" not in [e["courseId"] for e in state["schedule"]]


def test_impossible_period_gives_clear_error(client):
    data = client.get("/api/state").json()["data"]
    data["period"]["days"] = 1
    client.put("/api/data", json=data)
    response = client.post("/api/generate", json={})
    assert response.status_code == 422
    assert "Could not place" in response.json()["detail"]


def test_bad_data_is_rejected(client):
    data = client.get("/api/state").json()["data"]
    data["rooms"][0]["capacity"] = 0
    assert client.put("/api/data", json=data).status_code == 422


def test_reset_restores_sample_data(client):
    client.post("/api/generate", json={})
    assert client.post("/api/reset").json()["lastRun"] is None
