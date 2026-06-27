@echo off
setlocal

set "ROOT=%~dp0"
set "BACKEND_DIR=%ROOT%CodeProve-Backend"
set "FRONTEND_DIR=%ROOT%CodeProve-UI"

echo Starting CodeProve full stack...
echo.
echo Backend:  http://127.0.0.1:8000
echo Frontend: http://127.0.0.1:3000
echo.

if not exist "%BACKEND_DIR%\.env" (
  echo [ERROR] Missing backend env file:
  echo %BACKEND_DIR%\.env
  echo Copy CodeProve-Backend\.env.example to .env and fill DATABASE_URL/JWT_SECRET/OPENAI_API_KEY.
  pause
  exit /b 1
)

if not exist "%BACKEND_DIR%\.venv\Scripts\python.exe" (
  echo [SETUP] Creating backend virtual environment...
  pushd "%BACKEND_DIR%"
  python -m venv .venv
  if errorlevel 1 (
    echo [ERROR] Failed to create Python venv.
    pause
    exit /b 1
  )
  ".\.venv\Scripts\python.exe" -m pip install -r requirements.txt
  if errorlevel 1 (
    echo [ERROR] Failed to install backend requirements.
    pause
    exit /b 1
  )
  popd
)

if not exist "%FRONTEND_DIR%\node_modules" (
  echo [SETUP] Installing frontend dependencies...
  pushd "%FRONTEND_DIR%"
  npm.cmd install
  if errorlevel 1 (
    echo [ERROR] Failed to install frontend dependencies.
    pause
    exit /b 1
  )
  popd
)

powershell.exe -NoProfile -Command "if (Get-NetTCPConnection -LocalPort 8000 -ErrorAction SilentlyContinue) { exit 1 }"
if errorlevel 1 (
  echo [ERROR] Port 8000 is already in use.
  echo Close the old backend terminal first, then run this file again.
  pause
  exit /b 1
)

powershell.exe -NoProfile -Command "if (Get-NetTCPConnection -LocalPort 3000 -ErrorAction SilentlyContinue) { exit 1 }"
if errorlevel 1 (
  echo [ERROR] Port 3000 is already in use.
  echo Close the old frontend terminal first, then run this file again.
  pause
  exit /b 1
)

start "CodeProve Backend" /D "%BACKEND_DIR%" cmd /k "".\.venv\Scripts\python.exe" -m alembic upgrade head && ".\.venv\Scripts\python.exe" -m app.seed.exercises_seed && ".\.venv\Scripts\python.exe" -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8000"
start "CodeProve Frontend" /D "%FRONTEND_DIR%" cmd /k "npm.cmd run dev -- --hostname 127.0.0.1 --port 3000"

echo.
echo Opened backend and frontend terminals.
echo Wait until both servers finish starting, then open:
echo http://127.0.0.1:3000/signup
echo.
timeout /t 6 /nobreak >nul
start "" "http://127.0.0.1:3000/signup"

endlocal
