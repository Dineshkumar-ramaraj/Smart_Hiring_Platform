# Setup Guide — AI Mock Practice

## 1. Prerequisites
- **Node.js** 20+ (tested with Node 25.7.0 / npm 11.10.1)
- **Python** 3.12+
- **PostgreSQL** 15+
- **MongoDB** 6+
- *(Optional)* **Docker Desktop** for running PostgreSQL and MongoDB locally via `docker-compose.yml`

---

## 2. Environment Configuration

Copy the `.env.example` file in each service before starting:

```powershell
Copy-Item client/.env.example client/.env
Copy-Item server/.env.example server/.env
Copy-Item ai-service/.env.example ai-service/.env
```

Make sure `AI_INTERNAL_SECRET` matches between `server/.env` and `ai-service/.env`.

---

## 3. Starting Databases (Docker Option)

```powershell
docker compose up -d postgres mongo
```

---

## 4. Service Installation & Startup

### A. Python AI Service (`ai-service/`)
```powershell
cd ai-service
python -m venv .venv
.venv\Scripts\Activate.ps1
pip install -r requirements.txt
python run.py
```

### B. Node.js Backend (`server/`)
```powershell
cd server
npm install
npx prisma generate
npx prisma migrate dev --name init
npm run dev
```

### C. React Frontend (`client/`)
```powershell
cd client
npm install
npm run dev
```

---

## 5. Running Automated Tests

```powershell
# Server unit & integration tests
cd server
npm test

# Client component & validation tests
cd client
npm test

# Python AI service tests (uses MockProvider; no paid API key required)
cd ai-service
pytest
```
