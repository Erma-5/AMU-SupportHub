# AMU SupportHub - Start Script
# Run both backend and frontend in PowerShell terminals

Write-Host "========================================" -ForegroundColor Cyan
Write-Host "AMU SupportHub - Local Development" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""

# Colors
$Success = "Green"
$Info = "Cyan"
$Warning = "Yellow"

Write-Host "This script will start:" -ForegroundColor $Info
Write-Host "  1. Backend (NestJS) on port 3000" -ForegroundColor $Info
Write-Host "  2. Frontend (React) on port 5173" -ForegroundColor $Info
Write-Host ""

# Confirm
$proceed = Read-Host "Do you have Node.js installed? (yes/no)"
if ($proceed -ne "yes") {
    Write-Host "Please install Node.js from https://nodejs.org/" -ForegroundColor $Warning
    exit
}

Write-Host ""
Write-Host "Starting Backend..." -ForegroundColor $Info
Write-Host "Command: npm install && npx prisma migrate dev && npx ts-node prisma/seed.ts && npm run start:dev" -ForegroundColor $Info
Write-Host ""

# Start backend in new window
$backendPath = "$PSScriptRoot\backend"
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$backendPath'; npm install; npx prisma migrate dev; npx ts-node prisma/seed.ts; npm run start:dev"

Write-Host "Backend starting in new window..." -ForegroundColor $Success
Write-Host "Waiting 10 seconds before starting frontend..." -ForegroundColor $Info
Start-Sleep -Seconds 10

Write-Host ""
Write-Host "Starting Frontend..." -ForegroundColor $Info
Write-Host "Command: npm install && npm run dev" -ForegroundColor $Info
Write-Host ""

# Start frontend in new window
$frontendPath = "$PSScriptRoot\frontend"
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$frontendPath'; npm install; npm run dev"

Write-Host "Frontend starting in new window..." -ForegroundColor $Success
Write-Host ""
Write-Host "========================================" -ForegroundColor Green
Write-Host "✓ Both services are starting!" -ForegroundColor Green
Write-Host "========================================" -ForegroundColor Green
Write-Host ""
Write-Host "Once both show 'ready', open your browser:" -ForegroundColor Cyan
Write-Host "  👉 http://localhost:5173" -ForegroundColor Yellow
Write-Host ""
Write-Host "Test Accounts:" -ForegroundColor Cyan
Write-Host "  Student: AMU/2022/001 / TestPass123" -ForegroundColor Yellow
Write-Host "  Admin:   AMU/2021/002 / AdminPass123" -ForegroundColor Yellow
Write-Host ""
Write-Host "Press Ctrl+C to stop each service" -ForegroundColor Info
