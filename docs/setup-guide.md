# Setup & Production Deployment Guide — AI Mock Practice

## 1. Prerequisites
- **Node.js** 20+ (tested with Node 25.7.0 / npm 11.10.1)
- **Python** 3.12+ (for local FastAPI development)
- **PostgreSQL** 15+
- **MongoDB** 6+ (optional; core PostgreSQL workflows continue if unavailable)
- **Docker Desktop** (for containerized local DBs or full production deployment)

---

## 2. Local Development Setup

### A. Copy Environment Templates
```powershell
Copy-Item client/.env.example client/.env
Copy-Item server/.env.example server/.env
Copy-Item ai-service/.env.example ai-service/.env
```
Ensure `AI_INTERNAL_SECRET` matches between `server/.env` and `ai-service/.env`.

### B. Start PostgreSQL & MongoDB (Docker)
```powershell
docker compose up -d postgres mongo
```

### C. Python AI Service (`ai-service/`)
```powershell
cd ai-service
python -m venv .venv
.venv\Scripts\Activate.ps1
pip install -r requirements.txt
python run.py
```
- Set `LLM_PROVIDER=mock` for offline/free local testing, or `LLM_PROVIDER=openai` with `LLM_API_KEY` for live OpenAI inference.

### D. Express Backend (`server/`)
```powershell
cd server
npm install
npx prisma generate
npx prisma migrate dev --name init
npm run dev
```

### E. React Frontend (`client/`)
```powershell
cd client
npm install
npm run dev
```

---

## 3. Production Deployment (Docker Compose)

1. Create `.env.production` from the template:
   ```powershell
   Copy-Item .env.production.example .env.production
   ```
2. Replace all secrets (`POSTGRES_PASSWORD`, `JWT_SECRET`, `COOKIE_SECRET`, `AI_INTERNAL_SECRET`, `LLM_API_KEY`, `JUDGE0_API_KEY`) with strong 32+ character values.
3. Build and start the full isolated stack (`postgres`, `mongo`, `ai-service`, `server`, `client` Nginx proxy):
   ```powershell
   docker compose --env-file .env.production -f docker-compose.prod.yml up -d --build
   ```
4. Verify health:
   - `GET http://localhost/api/health` returns `{ status: "ok", databases: { postgres: { status: "up" }, mongo: { status: "up" } }, aiService: { status: "up" } }`.

> **Note**: In `docker-compose.prod.yml`, `postgres`, `mongo`, and `ai-service` are reachable only on `internal_net`. Only `client` (Nginx port 80) is published externally, with `/api/` proxied to Express and `proxy_buffering off;` enabled for SSE interview streaming.

---

## 4. Automated Test Commands

```powershell
# Express backend tests
cd server
npm test

# React frontend tests & optimized production bundle
cd ../client
npm test
npm run build

# Python AI microservice tests (uses MockProvider; zero API cost)
cd ../ai-service
pytest
```
