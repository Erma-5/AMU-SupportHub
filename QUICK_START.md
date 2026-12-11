# 🚀 Quick Start - AMU SupportHub

## Option 1: One-Click Start (Easiest)

### Windows
**Double-click:** `START.bat`

That's it! Two PowerShell windows will open and start both services.

---

## Option 2: Manual PowerShell Commands

### Terminal 1 - Backend
```powershell
cd "backend"
npm install
npx prisma migrate dev
npx ts-node prisma/seed.ts
npm run start:dev
```

**Wait for:** `Listening on port 3000` ✅

### Terminal 2 - Frontend  
```powershell
cd "frontend"
npm install
npm run dev
```

**Wait for:** `Local: http://localhost:5173/` ✅

---

## Step 3: Open Browser

Once both are ready, open:

```
http://localhost:5173
```

---

## Test Login

### Student Account
```
ID:       AMU/2022/001
Password: TestPass123
```

### Admin Account
```
ID:       AMU/2021/002
Password: AdminPass123
```

---

## Common Commands

### Stop Services
Press `Ctrl+C` in each PowerShell window

### Reset Database
```powershell
cd backend
npx prisma migrate reset --force
npx ts-node prisma/seed.ts
```

### View Database
```powershell
cd backend
npx prisma studio
# Opens http://localhost:5555
```

### Run Tests
```powershell
npm run test
```

---

## What Each Service Does

| Service | Port | Technology |
|---------|------|-----------|
| **Frontend** | 5173 | React + Vite + TypeScript |
| **Backend** | 3000 | NestJS + Prisma + SQLite |

---

## Troubleshooting

### "npm is not recognized"
- Install Node.js: https://nodejs.org/
- Restart PowerShell after installation

### Port already in use
```powershell
# Kill process on port 3000
Get-Process -Id (Get-NetTCPConnection -LocalPort 3000).OwningProcess | Stop-Process -Force

# Kill process on port 5173
Get-Process -Id (Get-NetTCPConnection -LocalPort 5173).OwningProcess | Stop-Process -Force
```

### Database locked
```powershell
cd backend
npx prisma migrate reset --force
npx ts-node prisma/seed.ts
npm run start:dev
```

### Slow startup
- First run is slow (npm installs dependencies)
- Subsequent runs are much faster
- Be patient on first-time setup

---

## Dashboard Features

Your dashboard now includes:

✅ 4 Stat Cards (Open, Resolved, In Progress, Overdue)  
✅ Request Trend Chart (7-day view)  
✅ Requests by Category (pie chart)  
✅ My Assigned Tasks (table)  
✅ Recent Activity timeline  
✅ Campus Map preview  
✅ Notifications widget  
✅ System Status monitor  
✅ Quick Actions buttons  
✅ Live Support section  

---

## API Documentation

Once backend is running:
```
http://localhost:3000/api/docs
```

---

**Ready?** Start with `START.bat` or run the PowerShell commands above! 🎉
