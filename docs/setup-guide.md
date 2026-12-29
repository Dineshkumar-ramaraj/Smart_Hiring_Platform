# Setup & Production Deployment Guide — AI Mock Practice

## 1. Prerequisites
- **Node.js** 20+ (tested with Node 25.7.0 / npm 11.10.1)
- **Python** 3.12+ (recommended for local FastAPI development)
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
Ensure `AI_INTERNAL_SECRET` matches between `server/.env` and `ai-service/.env`, and fill in real values for `LLM_API_KEY`, `JWT_SECRET`, `COOKIE_SECRET`, and (for coding execution) `JUDGE0_API_KEY`.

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

If `.venv` breaks after a Python upgrade or Windows Store path change, recreate it:
```powershell
Remove-Item -Recurse -Force .venv
python -m venv .venv
.venv\Scripts\Activate.ps1
pip install -r requirements.txt
```

#### LLM Provider Configuration Examples (`ai-service/.env`)

- **OpenAI**
  ```env
  LLM_PROVIDER=openai
  LLM_API_KEY=sk-...
  LLM_BASE_URL=
  LLM_MODEL=gpt-4o-mini
  ```
- **Google Gemini**
  ```env
  LLM_PROVIDER=gemini
  LLM_API_KEY=AIza...
  LLM_BASE_URL=
  LLM_MODEL=gemini-3.5-flash-lite
  ```
- **Groq (OpenAI-compatible)**
  ```env
  LLM_PROVIDER=openai
  LLM_API_KEY=gsk_...
  LLM_BASE_URL=https://api.groq.com/openai/v1
  LLM_MODEL=llama-3.3-70b-versatile
  ```
- **Ollama (local OpenAI-compatible)**
  ```env
  LLM_PROVIDER=openai
  LLM_API_KEY=ollama
  LLM_BASE_URL=http://localhost:11434/v1
  LLM_MODEL=llama3.2
  ```

> **Note**: There is no mock LLM provider in production runtime. Automated tests inject `tests/fake_provider.py` via FastAPI `dependency_overrides`.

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

## 3. Health Verification

- **Backend readiness check**: `GET http://localhost:5000/api/health`
  - Reports `status` (`"ok"` when PostgreSQL is up, `ai-service` is up, and `llmConfigured` is `true`; otherwise `"degraded"`), `databases.postgres`, `databases.mongo`, `aiService`, and `judge0Configured`.
- **AI microservice liveness (fast)**: `GET http://localhost:8000/health`
- **AI microservice real LLM connectivity probe (cached 30s)**: `GET http://localhost:8000/health?probe=true`
  - Returns `llm_configured`, `llm_reachable`, `llm_status`, `last_error_code`, and `last_error_message` without consuming generation tokens.

---

## 4. Production Deployment (Docker Compose)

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
   - `GET http://localhost/api/health` returns `{ success: true, data: { status: "ok", databases: { postgres: { status: "up" }, mongo: { status: "up" } }, aiService: { status: "up", llmConfigured: true }, judge0Configured: ... } }`.

> **Note**: In `docker-compose.prod.yml`, `postgres`, `mongo`, and `ai-service` are reachable only on `internal_net`, and `server` waits for `ai-service` to pass its health check. Only `client` (Nginx port 80) is published externally, with `/api/` proxied to Express and `proxy_buffering off;` enabled for SSE interview streaming.

---

## 5. Automated Test Commands

```powershell
# Express backend tests
cd server
npm test

# React frontend tests & optimized production bundle
cd ../client
npm test
npm run build

# Python AI microservice tests (uses tests/fake_provider.py; zero API cost)
cd ../ai-service
pytest
```
