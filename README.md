# Automated Exam Timetable Generator

Advanced Programming project: generates a clash-free exam timetable from courses,
enrolments, rooms and invigilators (graph colouring + optimisation).

## Status

Phase 1 is the **frontend** (React + Vite). It runs on sample data in the browser;
the Python/FastAPI backend comes next.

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

```bash
cd frontend
npm install
npm run dev
```

Open http://localhost:5173.

## Project structure

```
frontend/src/
  components/   shared UI (Sidebar, PageHeader)
  context/      DataContext: data, schedule and constraint report
  data/         sample institutional data
  lib/          constraints.js (hard/soft constraint checker)
  pages/        one file per screen
```
