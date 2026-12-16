# System Architecture — AI Mock Practice

## 1. System Architecture

AI Mock Practice uses a **three-service, two-database** modular architecture designed for strict separation of concerns, horizontal scalability, and security isolation:

```mermaid
flowchart LR
    User["Browser (React 19 + Web Speech API + Monaco)"]
    Express["Express API Gateway & Business Service (Node.js)"]
    FastAPI["AI Microservice (Python 3.12+ / FastAPI)"]
    PG[("PostgreSQL (Prisma ORM) — Source of Truth")]
    Mongo[("MongoDB (Mongoose) — AI Context & Diagnostics")]
    Judge0["Judge0 Execution API"]
    LLM["LLM Provider (OpenAI / Pluggable)"]
    Storage["Private File Storage (Local / S3 Abstraction)"]

    User <-->|"HTTPS / JSON / SSE / httpOnly Cookies"| Express
    Express <-->|"Internal HTTP + X-Internal-Secret / SSE"| FastAPI
    Express <-->|"Prisma Client"| PG
    Express -.->|"Mongoose (Optional / Non-blocking)"| Mongo
    Express <-->|"HTTPS + API Key"| Judge0
    Express <-->|"Private Read/Write"| Storage
    FastAPI <-->|"HTTPS + Provider SDK"| LLM
```

### Key Architectural Boundaries
- **React (`client/`)**: UI rendering, routing, auth state via `AuthContext`, Zod form validation, Monaco code editing, Web Speech API (`SpeechRecognition` / `SpeechSynthesis`), Recharts visualizations, and SSE stream consumption via Express. Never connects directly to PostgreSQL, MongoDB, FastAPI, or Judge0.
- **Express (`server/`)**: Sole owner of authentication, authorization, input validation, rate limiting, resume upload & PDF text extraction, interview orchestration, Judge0 execution, PostgreSQL persistence, MongoDB AI diagnostics persistence, and SSE relaying from FastAPI to React.
- **FastAPI (`ai-service/`)**: Stateless internal AI service responsible exclusively for prompt management, LLM abstraction (`LLMClient` -> `BaseProvider`), structured Pydantic v2 validation, retry/timeout handling, and SSE streaming of interview questions. Never connects directly to PostgreSQL or MongoDB.

---

## 2. Frontend Architecture (`client/`)

### Directory Layout
- `src/api/` — Axios instance (`withCredentials: true`), interceptors for 401 session expiration, SSE helpers, and endpoint modules (`authApi`, `resumeApi`, `interviewApi`, `codingApi`, `analyticsApi`, `profileApi`).
- `src/context/` — `AuthContext` (hydrates current user from `GET /api/auth/me`, manages login/register/logout state) and `ThemeContext` / `InterviewContext` as needed.
- `src/routes/` — `ProtectedRoute`, `PublicRoute`, and central route definitions covering all public (`/`, `/login`, `/register`) and protected (`/dashboard`, `/profile`, `/resume`, `/interviews`, `/interviews/create`, `/interviews/:id`, `/interviews/:id/report`, `/coding`, `/coding/:id`, `/history`, `/analytics`, `/settings`) routes.
- `src/layouts/` — `AppLayout` (sidebar + navbar shell for SaaS pages), `AuthLayout`, and `InterviewFocusLayout` (distraction-free live interview screen).
- `src/components/` — Feature-grouped reusable UI modules:
  - `common/` (Button, Input, Select, Modal, Card, Badge, Spinner, EmptyState, Pagination, ScoreBadge)
  - `dashboard/` (StatCard, RecentInterviewsTable, SkillSummary)
  - `resume/` (ResumeUploader, ResumeAnalysisView, ResumePreviewModal)
  - `interview/` (InterviewConfigForm, QuestionCard, AnswerEditor, VoiceControls, EvaluationPanel)
  - `coding/` (ProblemPane, CodeEditorPane, TestResultsPanel, CodeReviewPanel)
  - `reports/` (ScoreRadarChart, CategoryBreakdownChart, RoadmapTimeline)
- `src/hooks/` — `useSpeechRecognition`, `useSpeechSynthesis`, `useInterviewStream`, `useDebounce`.
- `src/schemas/` — Zod schemas aligned with backend request validators for React Hook Form.

---

## 3. Backend Architecture (`server/`)

Layered MVC + Service + Repository pattern:
1. **Routes (`src/routes/`)** — Express routers with endpoint-specific rate limits, auth middleware, Multer upload middleware, and Zod validation middleware.
2. **Middleware (`src/middleware/`)** — `authMiddleware` (verifies JWT cookie + active `UserSession`), `validateMiddleware`, `uploadMiddleware` (PDF magic-bytes & size check), `errorMiddleware`, `rateLimitMiddleware`, `csrfProtection`.
3. **Controllers (`src/controllers/`)** — Thin HTTP adapters: extract validated input + `req.user`, call service methods, return standardized `{ success, message, data }` payloads.
4. **Services (`src/services/`)** — Business logic, ownership checks, orchestration between PostgreSQL repositories, MongoDB repositories (best-effort/non-blocking), `aiClient`, `judge0Client`, and `storageService`.
5. **Repositories (`src/repositories/postgres/`, `src/repositories/mongo/`)** — Encapsulate all Prisma and Mongoose queries; controllers and services never build raw DB queries outside repositories.
6. **Integrations (`src/integrations/ai/`, `src/integrations/judge0/`)** — Typed HTTP clients with timeouts, `X-Internal-Secret` headers, SSE stream piping, and Judge0 polling/submission handling.

---

## 4. FastAPI Architecture (`ai-service/`)

Stateless internal AI microservice:
1. **API Routes (`app/api/routes/`)** — `/ai/resume/parse`, `/ai/interview/question` (JSON & SSE stream), `/ai/interview/evaluate`, `/ai/code/review`, `/ai/report/generate`, plus `/health`.
2. **Core (`app/core/`)** — Internal secret verification dependency (`X-Internal-Secret`), structured logging (redacting secrets/PII), exception handlers, prompt injection sanitization helpers.
3. **Schemas (`app/schemas/`)** — Strict Pydantic v2 request/response models enforcing structured LLM JSON output.
4. **LLM Abstraction (`app/llm/`)** — `LLMClient` delegating to `BaseProvider` implementations:
   - `OpenAIProvider` (production OpenAI-compatible structured JSON + streaming)
   - `MockProvider` (deterministic local/test provider requiring zero paid API calls)
   - Extensible for future providers (`AnthropicProvider`, `GeminiProvider`).
5. **Prompts (`app/prompts/`)** — Versioned prompt templates separated by domain (`resume/`, `interview/`, `coding/`, `report/`).
6. **Services (`app/services/`)** — Combines sanitized inputs, versioned prompts, `LLMClient` retries with exponential backoff, and Pydantic output validation.

---

## 5. Development Roadmap

| Phase | Scope | Status |
|---|---|---|
| **Phase 1** | Architecture docs, monorepo structure, React/Express/FastAPI skeletons, Prisma & Mongoose schemas, env config, health checks | Completed |
| **Phase 2** | Authentication (register, login, logout, httpOnly JWT cookies, `UserSession`, protected routes, profile management) | Completed |
| **Phase 3** | SaaS Dashboard (real PostgreSQL aggregates, empty states, Recharts performance widgets, `/analytics`) | Completed |
| **Phase 4** | Resume Management (private storage abstraction, PDF validation/text extraction, FastAPI parsing, structured display) | Completed |
| **Phase 5** | AI Mock Interviews (config, contextual question generation, SSE streaming, idempotent answer submission, evaluation) | Completed |
| **Phase 6** | Voice Interview (Web Speech API STT/TTS, confirmation before submit, graceful text fallback) | Completed |
| **Phase 7** | Coding Practice (Monaco Editor, Judge0 sample/hidden execution, AI code review) | Completed |
| **Phase 8** | Performance Reports & History (AI report synthesis, persisted reports, searchable/paginated history) | Completed |
| **Phase 9** | Security Hardening & Optimization (NoSQL sanitization, AI/code rate limiters, React ErrorBoundary, route/vendor chunk splitting) | Completed |
| **Phase 10** | Production Deployment Config (multi-stage Dockerfiles, Nginx SPA/SSE reverse proxy, `docker-compose.prod.yml`, full docs) | Completed |
