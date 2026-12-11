# Quick Start Guide — AMU SupportHub

Get the system running in 5 minutes.

---

## Option 1: Docker Compose (Easiest)

### Prerequisites

- Docker Desktop installed and running
- 4 GB free disk space

### Steps

1. **Clone project and enter directory:**
   ```bash
   cd "c:\Users\ME5\OneDrive\Documents\Projects\AMU Support HUB"
   ```

2. **Create environment file:**
   ```bash
   cp .env.local.example .env.local
   ```

3. **Start services:**
   ```bash
   docker-compose up --build
   ```
   First build takes ~2 minutes.

4. **Wait for completion:**
   ```
   amu-supporthub-api     | listening on port 3000
   amu-supporthub-web     | listening on port 5173
   ```

5. **Open in browser:**
   - **App:** http://localhost:5173
   - **API Docs:** http://localhost:3000/api/docs
   - **Database:** postgres://localhost:5432 (user: `supporthub`)

6. **Login with test account:**
   - University ID: `AMU/2022/001`
   - Password: `TestPass123`

---

## Option 2: Local Development (Node + npm)

### Prerequisites

- Node.js 20+
- PostgreSQL 16 running locally
- npm or yarn

### Steps

1. **Set up backend:**
   ```bash
   cd backend
   cp .env.example .env.local
   ```

   Edit `.env.local`:
   ```env
   DATABASE_URL=postgresql://postgres:yourpassword@localhost:5432/amu_supporthub
   NODE_ENV=development
   ```

   Then:
   ```bash
   npm install
   npx prisma migrate dev --name init
   npm run prisma:seed
   npm run start:dev
   ```

2. **In a new terminal, set up frontend:**
   ```bash
   cd frontend
   npm install
   npm run dev
   ```

3. **Access:**
   - **App:** http://localhost:5173
   - **API:** http://localhost:3000/api/v1
   - **API Docs:** http://localhost:3000/api/docs

---

## First Steps in the App

### 1. Register as Student

1. Go to **Register** page
2. Select **Student**
3. Enter:
   - University ID: `AMU/2022/001`
   - Full name: `Test Student`
   - Email: (optional)
4. Click **Continue to verification**

### 2. Verify Identity

1. You see the **ID upload page**
2. The system will auto-verify with test data
3. Click **Continue — set your password**

### 3. Set Password

1. Enter password (must have uppercase, lowercase, number)
2. Example: `MyPass123`
3. Click **Set password and continue**
4. Redirected to **Login**

### 4. Login

1. University ID: `AMU/2022/001`
2. Password: `MyPass123`
3. Click **Sign in**

### 5. Submit Your First Request

1. Click **+ New request** on dashboard
2. Fill in:
   - **Category:** Electrical
   - **Location:** Library > Ground Floor Reading Area
   - **Title:** Reading area lights are out
   - **Description:** Several ceiling lights in the main reading area are not working.
3. Click **Submit request**
4. You'll see request number (e.g., `SR-2026-00001`)

### 6. Track Request

1. Go to **Requests**
2. Click your request
3. You can:
   - See request number and status
   - View history
   - Add comments
   - Provide feedback when resolved

---

## Testing Key Features

### Test Duplicate Detection

1. Create **Request A:** "Computer lab printer not working"
2. Create **Request B:** "Lab printer is broken"
3. Go to **Request A** → click **"Duplicates"** tab (if staff role)
4. System suggests **Request B** as potential duplicate
5. Click **"Link"** to confirm

### Test Incidents (Staff Only)

1. Login as staff/admin (see below)
2. Go to **Incidents** → **Create incident**
3. Fill in details
4. Link related requests
5. Post status updates
6. Reporters see notifications

### Test Analytics (Supervisor/Admin Only)

1. Login as admin (see Admin section)
2. Go to **Analytics**
3. See dashboards with request counts, trends, SLA compliance

### Test Admin Functions

1. Login as admin (see below)
2. Go to **Admin** panel
3. **Users tab:** View all registered users
4. **Categories tab:** Add a new support category
5. **Locations tab:** Register a campus location

---

## Admin/Staff Login

### Creating Admin User (CLI)

```bash
# Enter backend container
docker exec -it amu-supporthub-api npm run prisma:seed

# Or run this Prisma script directly
npx prisma db seed
```

Pre-seeded test accounts after running `prisma seed`:

| Role | University ID | Password | Email |
|------|---------------|----------|-------|
| Admin | `AMU/2022/001` | (no pwd initially) | - |
| Staff | `EMP-0042` | (no pwd initially) | - |

They need to go through verification → set password first.

### Alternative: Manual Admin Creation

```bash
# Connect to database
docker exec -it amu-supporthub-db psql -U supporthub -d amu_supporthub

# Insert admin user
INSERT INTO users (id, universityId, userType, fullName, accountStatus, createdAt, updatedAt)
VALUES (
  'admin-uuid-1',
  'ADMIN-001',
  'STAFF',
  'Admin User',
  'ACTIVE',
  now(),
  now()
);

# Exit psql
\q
```

Then manually set password via API (or skip verification in dev).

---

## Stopping Services

### With Docker Compose

```bash
# Stop all services (data persists)
docker-compose down

# Stop and remove all data
docker-compose down -v

# View logs
docker-compose logs -f backend
docker-compose logs -f frontend
```

### Local Development

```bash
# Kill Node processes
Ctrl+C (in each terminal)

# Manually kill port if stuck
# Windows
netstat -ano | findstr :3000
taskkill /PID <PID> /F

# macOS/Linux
lsof -i :3000
kill -9 <PID>
```

---

## Troubleshooting

### Docker: "Port 3000 already in use"

```bash
# Windows
netstat -ano | findstr :3000
taskkill /PID <PID> /F

# macOS/Linux
lsof -i :3000
kill -9 <PID>
```

### Docker: Database connection fails

```bash
# Check if postgres container is running
docker ps | grep postgres

# View postgres logs
docker logs amu-supporthub-db

# Restart postgres
docker-compose restart postgres
```

### Database migration errors

```bash
# Reset database (WARNING: deletes all data)
docker exec amu-supporthub-api npx prisma migrate reset --force

# Re-seed
docker exec amu-supporthub-api npm run prisma:seed
```

### Can't login with test account

1. Verify credentials: `AMU/2022/001` / `TestPass123`
2. Check database has data:
   ```bash
   docker exec amu-supporthub-db psql -U supporthub -d amu_supporthub \
     -c "SELECT COUNT(*) FROM users;"
   ```
3. Reset and seed:
   ```bash
   docker exec amu-supporthub-api npx prisma migrate reset --force
   docker exec amu-supporthub-api npm run prisma:seed
   ```

### Frontend not loading

1. Check frontend logs:
   ```bash
   docker logs amu-supporthub-web
   ```
2. Verify API is responding:
   ```bash
   curl http://localhost:3000/api/docs
   ```
3. Clear browser cache (Ctrl+Shift+Del)

---

## Next Steps

- **Read full docs:** See `README.md`
- **Deployment guide:** See `DEPLOYMENT.md`
- **API documentation:** http://localhost:3000/api/docs
- **Architecture:** See design documents in the repo

---

**Happy coding! 🚀**
