@echo off
REM AMU SupportHub - Quick Start
REM This script opens two PowerShell windows and starts both services

echo ========================================
echo AMU SupportHub - Local Development Start
echo ========================================
echo.

REM Check if node is installed
node --version >nul 2>&1
if errorlevel 1 (
    echo ERROR: Node.js is not installed
    echo Please download from: https://nodejs.org/
    pause
    exit /b 1
)

echo Starting Backend (Port 3000)...
start "AMU SupportHub - Backend" powershell -NoExit -Command "cd '%~dp0backend'; npm install; npx prisma migrate dev; npx ts-node prisma/seed.ts; npm run start:dev"

timeout /t 10 /nobreak

echo.
echo Starting Frontend (Port 5173)...
start "AMU SupportHub - Frontend" powershell -NoExit -Command "cd '%~dp0frontend'; npm install; npm run dev"

echo.
echo ========================================
echo ✓ Both services starting!
echo ========================================
echo.
echo Once ready, open: http://localhost:5173
echo.
echo Test Accounts:
echo   Student: AMU/2022/001 / TestPass123
echo   Admin:   AMU/2021/002 / AdminPass123
echo.
echo Close this window when done.
pause
