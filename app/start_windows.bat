@echo off
title Viral Clipper by Sachin
cd /d "%~dp0"
if not exist ".venv\Scripts\activate.bat" (
  echo Setup has not been run yet. Run:  powershell -ExecutionPolicy Bypass -File setup_windows.ps1
  pause
  exit /b 1
)
call ".venv\Scripts\activate.bat"
echo ===================================================
echo   Viral Clipper by Sachin
echo   Opening http://localhost:3000  (first load can take ~20 s)
echo   Keep this window open. Close it to stop the app.
echo ===================================================

REM Start the Python backend server in a background window
start "Viral Clipper Backend" /min cmd /c "cd /d "%~dp0" && .venv\Scripts\python.exe backend\server.py"

start "" cmd /c "timeout /t 8 >nul & start http://localhost:3000"
cd frontend
npm run dev
