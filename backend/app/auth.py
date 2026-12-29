"""Logins, sessions and student requests (stored in the same SQLite file)."""
import hashlib
import hmac
import secrets
import time
from contextlib import closing
from datetime import datetime, timezone

from . import store

ADMIN_ID = "admin"
DEFAULT_PASSWORDS = {"admin": "Admin@123", "student": "Student@123"}
SESSION_SECONDS = 8 * 60 * 60
MAX_FAILURES, LOCK_SECONDS = 5, 60
_failures = {}  # user id -> (count, time of last failure)


class AuthError(Exception):
    def __init__(self, status, message):
        super().__init__(message)
        self.status = status


def _hash(password, salt=None):
    salt = salt or secrets.token_bytes(16)
    digest = hashlib.pbkdf2_hmac("sha256", password.encode(), salt, 200_000)
    return f"{salt.hex()}${digest.hex()}"


def _matches(password, stored):
    salt = bytes.fromhex(stored.split("$")[0])
    return hmac.compare_digest(_hash(password, salt), stored)


def _db():
    conn = store.connect()
    conn.execute("CREATE TABLE IF NOT EXISTS passwords (user_id TEXT PRIMARY KEY, hash TEXT NOT NULL)")
    conn.execute("CREATE TABLE IF NOT EXISTS sessions (token TEXT PRIMARY KEY, user_id TEXT NOT NULL, expires REAL NOT NULL)")
    conn.execute("""CREATE TABLE IF NOT EXISTS requests (
        id INTEGER PRIMARY KEY AUTOINCREMENT, student_id TEXT NOT NULL, category TEXT NOT NULL,
        course_id TEXT NOT NULL, message TEXT NOT NULL, status TEXT NOT NULL,
        reply TEXT NOT NULL, created_at TEXT NOT NULL)""")
    return conn


def find_user(user_id):
    """The admin, or any student in the data. Returns None for anyone else."""
    if user_id == ADMIN_ID:
        return {"id": ADMIN_ID, "name": "Administrator", "role": "admin"}
    for s in store.load()["data"]["students"]:
        if s["id"] == user_id:
            return {"id": s["id"], "name": s["name"], "role": "student"}
    return None


def _stored_hash(conn, user_id):
    row = conn.execute("SELECT hash FROM passwords WHERE user_id = ?", (user_id,)).fetchone()
    return row[0] if row else None


def _check_password(conn, user, password):
    stored = _stored_hash(conn, user["id"])
    if stored:
        return _matches(password, stored)
    return hmac.compare_digest(password.encode(), DEFAULT_PASSWORDS[user["role"]].encode())


def describe(user):
    with closing(_db()) as conn:
        return {**user, "defaultPassword": _stored_hash(conn, user["id"]) is None}


def login(username, password):
    username = username.strip()
    user_id = ADMIN_ID if username.lower() == ADMIN_ID else username.upper()
    user = find_user(user_id) or find_user(username)
    key = user["id"] if user else user_id
    count, last = _failures.get(key, (0, 0))
    if count >= MAX_FAILURES and time.time() - last < LOCK_SECONDS:
        raise AuthError(429, "Too many wrong attempts. Wait one minute and try again.")
    with closing(_db()) as conn, conn:
        if not user or not _check_password(conn, user, password):
            _failures[key] = (count + 1, time.time())
            raise AuthError(401, "Wrong ID or password")
        _failures.pop(key, None)
        token = secrets.token_urlsafe(32)
        conn.execute("DELETE FROM sessions WHERE expires < ?", (time.time(),))
        conn.execute("INSERT INTO sessions VALUES (?, ?, ?)", (token, user["id"], time.time() + SESSION_SECONDS))
    return token, describe(user)


def user_for_token(token):
    if not token:
        return None
    with closing(_db()) as conn:
        row = conn.execute("SELECT user_id FROM sessions WHERE token = ? AND expires > ?", (token, time.time())).fetchone()
    return find_user(row[0]) if row else None


def logout(token):
    with closing(_db()) as conn, conn:
        conn.execute("DELETE FROM sessions WHERE token = ?", (token,))


def change_password(user, token, current, new):
    with closing(_db()) as conn, conn:
        if not _check_password(conn, user, current):
            raise AuthError(400, "Current password is wrong")
        if len(new) < 8:
            raise AuthError(400, "New password must be at least 8 characters")
        if new in (current, DEFAULT_PASSWORDS[user["role"]]):
            raise AuthError(400, "Choose a password different from the current and default one")
        conn.execute("INSERT OR REPLACE INTO passwords VALUES (?, ?)", (user["id"], _hash(new)))
        conn.execute("DELETE FROM sessions WHERE user_id = ? AND token != ?", (user["id"], token))


def reset_password(user_id):
    """Back to the default password; the user is signed out everywhere."""
    with closing(_db()) as conn, conn:
        conn.execute("DELETE FROM passwords WHERE user_id = ?", (user_id,))
        conn.execute("DELETE FROM sessions WHERE user_id = ?", (user_id,))
    _failures.pop(user_id, None)


def forget_students(ids):
    """A deleted student's login and requests must not pass to a reused ID."""
    with closing(_db()) as conn, conn:
        for table, column in (("passwords", "user_id"), ("sessions", "user_id"), ("requests", "student_id")):
            conn.executemany(f"DELETE FROM {table} WHERE {column} = ?", [(i,) for i in ids])


COLUMNS = ["id", "studentId", "category", "courseId", "message", "status", "reply", "createdAt"]


def add_request(student_id, category, course_id, message):
    with closing(_db()) as conn, conn:
        conn.execute(
            "INSERT INTO requests (student_id, category, course_id, message, status, reply, created_at) VALUES (?, ?, ?, ?, 'Open', '', ?)",
            (student_id, category, course_id, message, datetime.now(timezone.utc).isoformat()))


def list_requests(student_id=None):
    query = "SELECT id, student_id, category, course_id, message, status, reply, created_at FROM requests"
    args = ()
    if student_id:
        query, args = query + " WHERE student_id = ?", (student_id,)
    with closing(_db()) as conn:
        return [dict(zip(COLUMNS, row)) for row in conn.execute(query + " ORDER BY id DESC", args)]


def answer_request(request_id, status, reply):
    with closing(_db()) as conn, conn:
        found = conn.execute("UPDATE requests SET status = ?, reply = ? WHERE id = ?", (status, reply, request_id)).rowcount
    if not found:
        raise AuthError(404, "Request not found")


if __name__ == "__main__":  # forgotten admin password: python -m app.auth (inside backend/)
    reset_password(ADMIN_ID)
    print(f"Admin password reset to {DEFAULT_PASSWORDS['admin']}")
