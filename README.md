# AMU SupportHub — Campus Maintenance & Service Management Platform

A centralized platform for **Arba Minch University** to report, track, and resolve campus maintenance and service requests. Built for a 4-person final-year project with a focus on **reliability**, **security**, **scalability**, and **measurable outcomes**.

---

## 📋 Project Overview

**AMU SupportHub** addresses the need for a unified system to manage campus-wide support requests across facilities, ICT, classrooms, libraries, and dormitories. The system connects support requests with physical assets, preventive maintenance activities, and service performance metrics.

### Core Features

✅ **Identity verification** — OCR-based ID card verification with authoritative record matching  
✅ **Request lifecycle management** — Submit, triage, assign, work, escalate, resolve, close  
✅ **Asset registry** — QR-based asset tracking with maintenance history  
✅ **Preventive maintenance** — Scheduled inspections and recurring task generation  
✅ **Duplicate detection** — TF-IDF similarity algorithm to identify related reports  
✅ **Incident management** — Link multiple requests to major incidents with status updates  
✅ **SLA tracking** — Configurable targets, breach detection, escalation alerts  
✅ **Resolution verification** — Reporter confirmation and controlled reopening  
✅ **Analytics dashboards** — Request trends, recurring faults, team workload, compliance reports  
✅ **Knowledge base** — Searchable articles with context-based suggestions  
✅ **Audit logging** — Security-sensitive events with sanitized metadata  
✅ **Inventory tracking** — Spare parts and consumables with stock alerts  

---

## 🏗️ Architecture

### Tech Stack

| Layer | Technology |
|-------|-----------|
| **Frontend** | React 18, TypeScript, Vite, Tailwind CSS, React Query, Zustand |
| **Backend** | NestJS, TypeScript, Express, Passport JWT |
| **Database** | PostgreSQL 16, Prisma ORM |
| **API** | REST with OpenAPI/Swagger documentation |
| **Authentication** | JWT (access + refresh tokens), bcrypt password hashing |
| **Scheduling** | NestJS @nestjs/schedule (cron jobs) |
| **File storage** | Private server-side uploads with access control |
| **Deployment** | Docker, docker-compose |
| **Testing** | Jest (backend), Playwright (E2E) |

### System Architecture

```
┌─────────────┐
│   Frontend  │ (React + TypeScript + Vite)
│  (SPA)      │ → Responsive UI, client-side routing
└──────┬──────┘
       │ HTTP/HTTPS
       │ REST API v1
       ↓
┌──────────────────────┐
│    Backend Server    │ (NestJS + TypeScript)
│  ┌──────────────┐    │
│  │ Auth Layer   │    │ JWT validation, role-based access
│  ├──────────────┤    │
│  │ 10+ Modules  │    │ Users, Requests, Assets, Maintenance, etc.
│  ├──────────────┤    │
│  │ SLA Scheduler│    │ Cron: check breaches every 15 min
│  ├──────────────┤    │
│  │ Audit Logger │    │ Log security and workflow events
│  └──────────────┘    │
└──────┬───────────────┘
       │ Connection pooling
       ↓
┌──────────────────────┐
│  PostgreSQL Database │ (Prisma migrations)
│  ┌──────────────┐    │
│  │ 25+ tables   │    │ Users, Roles, Requests, Assets, etc.
│  │ Indices      │    │ Performance optimization
│  │ Constraints  │    │ Data integrity
│  └──────────────┘    │
└──────────────────────┘
```

### Module Breakdown

| Module | Responsibility |
|--------|-----------------|
| **Auth** | Login, registration, JWT token management, password hashing |
| **Users** | Profile management, role assignment, account suspension |
| **Verification** | OCR, record matching, manual review queue |
| **Requests** | Request CRUD, status tracking, history |
| **Incidents** | Major incident creation, request linking, status updates |
| **Assets** | Asset registry, QR generation, maintenance history |
| **Maintenance** | Preventive plans, task scheduling, inspection tracking |
| **SLA** | Target calculation, breach detection, escalation alerts |
| **Notifications** | Notifications push, read status tracking |
| **Knowledge** | Article search, publication workflow |
| **Inventory** | Stock tracking, low-stock alerts |
| **Analytics** | Dashboards, trend analysis, recurring fault reporting |
| **Audit** | Security event logging with sanitized metadata |

---

## 🚀 Getting Started

### Prerequisites

- **Node.js** 20+
- **Docker** & **Docker Compose** (for containerized setup)
- **PostgreSQL** 16+ (if running locally without Docker)
- **Git**

### Local Development Setup (without Docker)

1. **Clone and enter the workspace:**
   ```bash
   cd "c:\Users\ME5\OneDrive\Documents\Projects\AMU Support HUB"
   ```

2. **Set up the backend:**
   ```bash
   cd backend
   cp .env.example .env.local
   # Edit .env.local with your database URL and JWT secrets
   npm install
   npx prisma migrate dev --name init
   npm run prisma:seed
   npm run start:dev
   ```
   Backend runs on `http://localhost:3000/api/v1`

3. **In a new terminal, set up the frontend:**
   ```bash
   cd frontend
   npm install
   npm run dev
   ```
   Frontend runs on `http://localhost:5173`

4. **Access the application:**
   - **UI:** http://localhost:5173
   - **API docs:** http://localhost:3000/api/docs
   - **Test login:** Student ID = `AMU/2022/001`, password = `TestPass123`

### Docker Setup (Recommended for Deployment)

1. **Prepare environment:**
   ```bash
   cp .env.local.example .env.local
   # Edit .env.local with secure secrets
   ```

2. **Build and run:**
   ```bash
   docker-compose up --build
   ```

3. **Migrations run automatically** in the backend container

4. **Access:**
   - **UI:** http://localhost:5173
   - **API:** http://localhost:3000/api/v1
   - **Database:** postgres://localhost:5432 (user: `supporthub`)

---

## 📖 Usage Guide

### For Students/Staff

1. **Register** → Choose your role (Student or Staff)
2. **Verify identity** → Upload university ID card
3. **Set password** → Activate account
4. **Submit requests** → Report campus issues
5. **Track status** → View request history and updates
6. **Provide feedback** → Rate resolution quality

### For Service Desk / Coordinators

- **Triage requests** → Review, prioritize, assign
- **Identify duplicates** → Approve/reject similarity suggestions
- **Link incidents** → Group related requests
- **Publish updates** → Notify affected users

### For Technicians

- **View assignments** → See tasks assigned to you
- **Record work** → Document actions and parts used
- **Update status** → Move requests through workflow
- **Scan QR codes** → Link requests to assets

### For Supervisors

- **Monitor SLA** → View approaching and breached targets
- **Reassign requests** → Move work between teams
- **View team workload** → See open requests per technician
- **Access reports** → Dashboards, trends, recurring faults

### For Administrators

- **Manage users** → Create, suspend, deactivate accounts
- **Configure categories** → Add support types and routing
- **Manage locations** → Register campus areas
- **Review audit logs** → Security-sensitive events
- **Set SLA policies** → Define response/resolution targets

---

## 🔐 Security & Privacy

### Authentication

- **JWT tokens** with separate access (short-lived) and refresh (long-lived) tokens
- **Bcrypt password hashing** (12 rounds)
- **Secure session storage** in localStorage (token only; no sensitive data)
- **HTTPS enforced** in production

### Authorization

- **Role-based access control (RBAC)** with fine-grained permissions
- **Server-side enforcement** on every API endpoint (not just UI hiding)
- **Least privilege** — users get minimum necessary permissions

### Data Protection

- **ID images** stored in private server storage (not public folders)
- **File uploads** validated by type, size, and malware scanning
- **Encryption in transit** (TLS)
- **Audit logging** tracks access to sensitive data
- **Data retention policy** — ID images deleted after verification period
- **No PII in logs** — audit logs sanitized of sensitive fields

### Password Requirements

- Minimum 8 characters
- At least one uppercase letter
- At least one lowercase letter
- At least one number

---

## 🗄️ Database

### Migrations

Handled automatically by Prisma:

```bash
# Create a new migration
npx prisma migrate dev --name my_change

# Apply migrations to production
npx prisma migrate deploy

# Reset database (dev only, removes all data)
npx prisma migrate reset
```

### Schema Highlights

- **25+ tables** covering all domain entities
- **Foreign keys** with cascading deletes where appropriate
- **Indices** on frequently queried columns (status, dates, IDs)
- **Unique constraints** on natural keys (university ID, request number)
- **Enums** for controlled values (Status, Priority, Severity)

---

## 🧪 Testing

### Backend

```bash
cd backend
npm run test              # Run all tests
npm run test:watch       # Watch mode
npm run test:cov         # Coverage report
npm run test:e2e         # End-to-end tests
```

### Frontend

```bash
cd frontend
npm run test             # Unit + integration tests
npm run test:cov        # Coverage report
```

### Manual Testing

**Test user (pre-seeded):**
- University ID: `AMU/2022/001`
- Password: `TestPass123` (set after verification)

---

## 📊 Key Algorithms

### Duplicate Detection (TF-IDF + Cosine Similarity)

1. **Tokenize** title + description (remove stop words)
2. **Build vocabulary** from recent open requests
3. **Compute TF vectors** for new request vs. candidates
4. **Calculate cosine similarity**
5. **Apply bonuses** for matching category (+0.10) and location (+0.15)
6. **Score threshold:** 0.35 (configurable)
7. **Present top 10** candidates to service desk for confirmation

### SLA Breach Detection

**Cron (every 15 minutes):**
1. Query all open requests with due targets
2. Identify events where `targetAt < now` and `isBreached = false`
3. Mark as breached, create escalation event
4. Notify assigned technician and supervisor

### Risk Scoring (Asset Inspection Priority)

**Formula (transparent, not ML-based):**
- Recent faults (past 30 days): × 3
- Older faults (30–90 days): × 1
- Overdue maintenance tasks: × 2
- **Capped at 100**, used to prioritize inspection queue

---

## 📚 Documentation

### API Documentation

Auto-generated OpenAPI/Swagger:
- **URL:** `http://localhost:3000/api/docs`
- **Includes:** All endpoints, request/response schemas, auth requirements

### Deployment Guide

See `DEPLOYMENT.md` for:
- Production environment setup
- SSL/TLS configuration
- Database backup and recovery
- Monitoring and alerting

### Architecture Decision Records (ADRs)

See `docs/adr/` for rationale on key technical choices.

---

## 🐛 Known Limitations & Future Work

### Current Limitations

- **OCR:** Mock adapter only (requires AMU-approved integration for real ID verification)
- **Knowledge articles:** Basic search (no full-text search optimization)
- **Risk scoring:** Rules-based (not ML; sufficient historical data needed for prediction)
- **Asset dependencies:** Manual recording (not auto-detected)
- **Notifications:** In-app only (no email/SMS in MVP)

### Future Enhancements

- Real OCR integration with ID card provider
- Email and SMS notifications
- Advanced analytics (anomaly detection, predictive maintenance)
- Mobile app (React Native)
- Dependency-aware incident root cause analysis
- Capacity planning module
- Cost tracking for maintenance parts

---

## 🤝 Contributing

### Code Style

- **Backend:** TypeScript with ESLint + Prettier
- **Frontend:** React best practices, component isolation
- **Database:** Prisma migrations, no raw SQL

### Branch Strategy

- `main` — production-ready, reviewed code
- `develop` — integration branch
- `feature/*` — feature branches (created from `develop`)

### Commit Messages

```
<type>(<scope>): <subject>

<body>

<footer>
```

Types: `feat`, `fix`, `docs`, `style`, `refactor`, `test`, `chore`

---

## 📝 License

This project is developed for **Arba Minch University** as a final-year project.

---

## 👥 Team

**Developers:** (4 team members)
- **Member 1:** Backend Architecture & Security
- **Member 2:** Support Requests & Incident Management
- **Member 3:** Assets & Maintenance Management
- **Member 4:** Frontend & Analytics

**Supervisor:** [Faculty advisor name]

---

## 📞 Support

For issues or questions:

1. Check the **FAQ** section in the wiki
2. Search **existing issues** in the repository
3. Create a **new issue** with detailed reproduction steps
4. Contact the **project team** directly

---

## 🎓 Learning Outcomes

This project demonstrates:

- **Full-stack web development** (TypeScript, React, NestJS, PostgreSQL)
- **Secure authentication and authorization** (JWT, RBAC)
- **Database design and optimization** (schema, indices, migrations)
- **API design principles** (REST, OpenAPI)
- **Docker containerization and orchestration**
- **Agile development** (4-person team, iterative delivery)
- **Quality assurance** (testing, security, performance)
- **User-centered design** (responsive UI, accessibility)
- **Project management** (requirements, design docs, handover)

---

**Last Updated:** October 13, 2026  
**Version:** 1.0.0
