# Deployment Guide — AMU SupportHub

This guide covers production deployment of AMU SupportHub.

---

## Pre-Deployment Checklist

- [ ] Generate strong JWT secrets (see Security section below)
- [ ] Set up PostgreSQL database (or use managed service)
- [ ] Configure SSL/TLS certificates
- [ ] Set up environment secrets (don't commit `.env.local`)
- [ ] Test database backups and restores
- [ ] Define monitoring and alerting
- [ ] Prepare disaster recovery procedures
- [ ] Obtain university security and privacy approvals

---

## Environment Configuration

### Generate Secrets

```bash
# Access token secret
node -e "console.log(require('crypto').randomBytes(64).toString('hex'))"

# Refresh token secret
node -e "console.log(require('crypto').randomBytes(64).toString('hex'))"

# Database password
openssl rand -base64 32
```

### Production .env.local

```env
# Database
DATABASE_URL=postgresql://supporthub:your_secure_password@your-db-host:5432/amu_supporthub

# JWT
JWT_ACCESS_SECRET=your_generated_access_secret_here
JWT_REFRESH_SECRET=your_generated_refresh_secret_here
JWT_ACCESS_EXPIRES_IN=15m
JWT_REFRESH_EXPIRES_IN=7d

# Application
NODE_ENV=production
PORT=3000
CORS_ORIGIN=https://your-domain.amu.edu.et

# File uploads
MAX_FILE_SIZE_BYTES=5242880
UPLOAD_STORAGE_PATH=/var/lib/supporthub/uploads

# Identity verification (when AMU integration is ready)
ID_VERIFICATION_ADAPTER=amu-api
ID_VERIFICATION_ENDPOINT=https://idverify.amu.edu.et/api
ID_VERIFICATION_API_KEY=your_api_key_here
```

---

## Docker Deployment

### Using Docker Compose

1. **Prepare environment:**
   ```bash
   cp .env.local.example .env.local
   # Edit .env.local with production values
   chmod 600 .env.local  # Secure the file
   ```

2. **Build images:**
   ```bash
   docker-compose build
   ```

3. **Start services:**
   ```bash
   docker-compose up -d
   ```

4. **Verify:**
   ```bash
   docker-compose ps
   docker logs amu-supporthub-api
   docker logs amu-supporthub-web
   ```

### Using Kubernetes (Optional)

For large-scale deployments, use Kubernetes:

```bash
kubectl apply -f k8s/namespace.yaml
kubectl apply -f k8s/configmap.yaml
kubectl apply -f k8s/secrets.yaml
kubectl apply -f k8s/postgres.yaml
kubectl apply -f k8s/backend.yaml
kubectl apply -f k8s/frontend.yaml
kubectl apply -f k8s/ingress.yaml
```

---

## Database Setup

### Initial Migration

```bash
# Apply all migrations
docker exec amu-supporthub-api npx prisma migrate deploy

# Seed with initial data (roles, categories, locations)
docker exec amu-supporthub-api npm run prisma:seed
```

### Backup Strategy

**Daily automated backups (recommended):**

```bash
# Using pg_dump
docker exec amu-supporthub-db pg_dump \
  -U supporthub amu_supporthub \
  -Fc -f /backups/amu_supporthub_$(date +%Y%m%d).dump

# Using Docker volume backups
docker run --rm -v postgres_data:/data \
  -v /backups:/backups \
  postgres:16-alpine \
  tar czf /backups/postgres_data_$(date +%Y%m%d).tar.gz /data
```

### Restore from Backup

```bash
# Restore from dump
docker exec -i amu-supporthub-db pg_restore \
  -U supporthub -d amu_supporthub \
  /backups/amu_supporthub_20260101.dump

# Verify restore
docker exec amu-supporthub-db psql -U supporthub \
  -d amu_supporthub -c "SELECT COUNT(*) FROM support_requests;"
```

---

## SSL/TLS Configuration

### With Let's Encrypt (Certbot)

```bash
# Install certbot
sudo apt-get install certbot python3-certbot-nginx

# Generate certificate
sudo certbot certonly --standalone \
  -d your-domain.amu.edu.et \
  -d api.your-domain.amu.edu.et

# Configure renewal (runs automatically)
sudo systemctl enable certbot.timer
```

### Nginx Reverse Proxy

```nginx
server {
    listen 443 ssl;
    server_name api.your-domain.amu.edu.et;

    ssl_certificate /etc/letsencrypt/live/your-domain.amu.edu.et/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/your-domain.amu.edu.et/privkey.pem;

    ssl_protocols TLSv1.2 TLSv1.3;
    ssl_ciphers HIGH:!aNULL:!MD5;

    # API backend
    location /api {
        proxy_pass http://localhost:3000/api;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}

server {
    listen 443 ssl;
    server_name your-domain.amu.edu.et;

    ssl_certificate /etc/letsencrypt/live/your-domain.amu.edu.et/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/your-domain.amu.edu.et/privkey.pem;

    # Frontend SPA
    location / {
        proxy_pass http://localhost:5173;
        proxy_set_header Host $host;
        proxy_set_header Connection "upgrade";
        proxy_set_header Upgrade $http_upgrade;
    }
}

# Redirect HTTP to HTTPS
server {
    listen 80;
    server_name _;
    return 301 https://$host$request_uri;
}
```

---

## Monitoring & Logging

### Health Checks

Backend includes a `/api/v1/health` endpoint (checked by Docker health check):

```bash
curl https://api.your-domain.amu.edu.et/api/v1/health
```

### Structured Logging

Logs should be:
- Aggregated to a centralized system (ELK stack, Datadog, etc.)
- Indexed by timestamp, level, service
- Sanitized (no sensitive PII in logs)

### Key Metrics to Monitor

- **API response time** (p50, p95, p99)
- **Error rate** (HTTP 4xx, 5xx)
- **Database connection pool usage**
- **Request rate** (RPS)
- **SLA compliance** percentage
- **File upload success rate**

### Example: Prometheus Metrics

Add a `/metrics` endpoint that exports Prometheus metrics:

```bash
npm install @prometheus/client
```

---

## Performance Tuning

### Database

```sql
-- Check query performance
EXPLAIN ANALYZE SELECT * FROM support_requests WHERE status = 'IN_PROGRESS';

-- Monitor table sizes
SELECT schemaname, tablename, pg_size_pretty(pg_total_relation_size(schemaname||'.'||tablename))
FROM pg_tables WHERE schemaname = 'public'
ORDER BY pg_total_relation_size(schemaname||'.'||tablename) DESC;

-- Rebuild indices if needed
REINDEX DATABASE amu_supporthub;
```

### Backend

- Enable response compression (already configured in NestJS)
- Use database connection pooling (Prisma default: 10 connections)
- Cache frequently accessed data (Redis if needed)
- Use CDN for static assets

### Frontend

- Minimize bundle size (analyze with `npm run build`)
- Enable code splitting for large modules
- Use lazy loading for routes
- Set appropriate cache headers

---

## Incident Response

### Database Connection Issues

```bash
# Check connections
docker exec amu-supporthub-db psql -U supporthub -d amu_supporthub \
  -c "SELECT count(*) FROM pg_stat_activity;"

# Kill idle connections if necessary
docker exec amu-supporthub-db psql -U supporthub -d amu_supporthub \
  -c "SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE state = 'idle';"
```

### API Memory Leak

```bash
# Monitor memory in container
docker stats amu-supporthub-api

# Check Node memory
docker exec amu-supporthub-api node -e "console.log(process.memoryUsage())"

# Restart if necessary
docker-compose restart backend
```

### Disk Space

```bash
# Check upload directory
du -sh /var/lib/supporthub/uploads

# Clean old uploads if needed (implement retention policy)
find /var/lib/supporthub/uploads -mtime +30 -delete
```

---

## Security Hardening

### API Rate Limiting

```typescript
// Add to auth endpoint
import { ThrottlerModule } from '@nestjs/throttler';

@Module({
  imports: [
    ThrottlerModule.forRoot([
      {
        ttl: 60000,      // 60 seconds
        limit: 10,       // Max 10 requests per minute
      },
    ]),
  ],
})
export class AppModule {}
```

### CORS Hardening

```typescript
// Restrict to university domain
app.enableCors({
  origin: ['https://your-domain.amu.edu.et', 'https://api.your-domain.amu.edu.et'],
  credentials: true,
  methods: ['GET', 'POST', 'PATCH'],
  allowedHeaders: ['Content-Type', 'Authorization'],
});
```

### CSRF Protection

For state-changing requests (POST, PATCH, DELETE), require CSRF tokens:

```typescript
// Add csrf middleware if needed
import * as csurf from 'csurf';
app.use(csurf());
```

---

## Maintenance Windows

### Zero-Downtime Deployment

1. Deploy new backend version to a separate container
2. Run migrations if needed
3. Switch load balancer to new container
4. Keep old container running for a rollback period
5. Monitor for errors
6. After 1 hour with no issues, stop old container

### Database Migrations

Always test migrations on a backup before production:

```bash
# Create migration
npx prisma migrate dev --name migration_name

# Test on production backup
docker-compose exec db psql -U supporthub -d amu_supporthub_backup \
  < migration.sql

# Deploy to production
docker-compose exec backend npx prisma migrate deploy
```

---

## Compliance & Auditing

### Data Retention

- **ID card images:** Delete after 30 days post-verification
- **Audit logs:** Retain for 1 year (compliance requirement)
- **Request attachments:** Delete per university policy

### Privacy Impact Assessment

- Document processing of personal data
- Map data flows (collection, storage, access, deletion)
- Identify and mitigate risks
- Obtain university approval before production

### Regular Security Audits

```bash
# Dependency audit
npm audit

# OWASP Top 10 checklist
# - Injection prevention (input validation)
# - Broken authentication (JWT security)
# - Sensitive data exposure (TLS, encryption)
# - XXE (XML parsing disabled by default)
# - Broken access control (RBAC enforced)
# - Security misconfiguration (minimum required)
# - XSS (React auto-escapes by default)
# - CSRF (tokens on state changes)
# - Using components with known vulnerabilities (npm audit)
# - Insufficient logging (audit log all sensitive actions)
```

---

## Rollback Plan

If deployment fails:

```bash
# Revert to previous image
docker-compose down
docker pull old-image:tag
docker-compose up -d
```

Keep previous Docker images tagged for quick rollback.

---

**Last Updated:** October 13, 2026
