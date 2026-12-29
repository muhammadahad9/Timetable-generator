#!/usr/bin/env bash
# Builds the website and starts everything on http://localhost:8000
set -e
cd "$(dirname "$0")"
(cd frontend && npm install && npm run build)
[ -x .venv/bin/pip ] || python3 -m venv --clear .venv
.venv/bin/pip install -q -r backend/requirements.txt
echo "Open http://localhost:8000"
.venv/bin/python -m uvicorn app.main:app --app-dir backend --port 8000
