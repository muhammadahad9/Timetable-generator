@echo off
rem Builds the website and starts everything on http://localhost:8000
cd /d "%~dp0"
pushd frontend
call npm install || exit /b 1
call npm run build || exit /b 1
popd
if not exist .venv python -m venv .venv || exit /b 1
.venv\Scripts\python -m pip install -q -r backend\requirements.txt || exit /b 1
echo Open http://localhost:8000
.venv\Scripts\python -m uvicorn app.main:app --app-dir backend --port 8000
