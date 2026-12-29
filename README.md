# Automated Exam Timetable Generator

Advanced Programming project: generates a clash-free exam timetable from courses,
enrolments, rooms and invigilators (graph colouring + optimisation).

## Status

Complete: React + Vite frontend and Python/FastAPI backend. Data and the
timetable are saved in a SQLite file (`backend/timetable.db`).

## Team and branches

| Branch       | Owner  | Frontend area |
|--------------|--------|---------------|
| `dev-farhan` | Farhan | Data import (CSV), data management screens |
| `dev-ahad`   | Ahad   | Scheduler (DSATUR graph colouring), generate screen, calendar timetable with manual override |
| `dev-rohail` | Rohail | Dashboard (quality score, violations, generation time), reports and export |

`main` holds the shared base: layout, navigation, sample data, data context and the
constraint checker (`src/lib/constraints.js`). Each branch only touches its own pages,
so the three branches merge into `main` without conflicts.

## Run it

Needs Node.js 18+ and Python 3.10+.

One command (builds the site, then serves everything on http://localhost:8000):

```bash
./start.sh      # Linux / macOS
start.bat       # Windows
```

For development use two terminals:

```bash
pip install -r backend/requirements.txt
python -m uvicorn app.main:app --app-dir backend --reload --port 8000
```

```bash
cd frontend
npm install
npm run dev        # http://localhost:5173
```

## Logins

| Role | ID | Default password |
|---|---|---|
| Admin | `admin` | `Admin@123` |
| Student | student ID, e.g. `S001` | `Student@123` |

Students must change the default password on first login. The admin should change
theirs too (Change Password). Forgotten admin password:
`cd backend && ../.venv/bin/python -m app.auth`

Passwords are stored hashed. This is a local project setup: put it behind HTTPS
and change the defaults before hosting it online.

API documentation: http://localhost:8000/docs

Tests: `pip install -r backend/requirements-dev.txt && python -m pytest backend`

## Project structure

```
backend/app/
  main.py         REST API
  scheduler.py    conflict graph, DSATUR / Welsh-Powell, rooms, invigilators, hill climbing
  constraints.py  hard/soft constraint checker
  store.py        SQLite persistence
  auth.py         logins, sessions, passwords and student requests
  seed.json       sample institutional data
frontend/src/
  components/   shared UI
  context/      DataContext: loads and saves through the API
  data/         sample data helpers
  lib/          API client, constraint checker, CSV and export helpers
  pages/        one file per screen
```
