"""Tiny SQLite persistence: the app state is kept as one JSON document."""
import json
import os
import sqlite3
from contextlib import closing
from pathlib import Path

HERE = Path(__file__).resolve().parent
SEED = HERE / "seed.json"


def _db_path():
    return os.environ.get("TIMETABLE_DB", str(HERE.parent / "timetable.db"))


def _connect():
    conn = sqlite3.connect(_db_path())
    conn.execute("CREATE TABLE IF NOT EXISTS state (id INTEGER PRIMARY KEY CHECK (id = 1), json TEXT NOT NULL)")
    return conn


def seed_state():
    return {**json.loads(SEED.read_text(encoding="utf-8")), "lastRun": None}


def load():
    with closing(_connect()) as conn:
        row = conn.execute("SELECT json FROM state WHERE id = 1").fetchone()
    return json.loads(row[0]) if row else seed_state()


def save(state):
    with closing(_connect()) as conn, conn:
        conn.execute("INSERT OR REPLACE INTO state (id, json) VALUES (1, ?)", (json.dumps(state),))
    return state
