# Security Architecture — AI Mock Practice

## 1. Authentication & Session Security
- **Password Storage**: `bcrypt` with cost factor 12. Plain-text passwords are never logged, persisted, or returned.
- **JWT in `httpOnly` Cookies**:
  - `httpOnly: true` (prevents XSS token theft).
  - `secure: true` in production (`NODE_ENV === 'production'`).
  - `sameSite: 'lax'` (or `'strict'` for sensitive mutations) + explicit Origin/Referer CSRF verification middleware for cookie-authenticated state-changing requests.
  - Signed with strong `JWT_SECRET` (validated at startup, minimum 32 chars in production).
- **Server-Side Session Revocation**: Every login issues a unique `tokenId` stored in PostgreSQL `UserSession`, verified on every protected request so logout and session revocation take effect immediately.

## 2. Transport, Headers & Abuse Protection
- **Helmet**: Strict security HTTP headers (`X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, CSP defaults).
- **CORS Allowlist**: Explicit `CLIENT_URL` allowlist with `credentials: true`. Wildcard `*` is prohibited.
- **Rate Limiting**: Global API limiter + stricter per-route limiters on `/api/auth/*`, `/api/resumes/*/analyze`, `/api/interviews/*/questions/stream`, and `/api/code/*`.

## 3. Input, Ownership & Injection Defenses
- **Validation**: Every Express route validates `body`, `query`, and `params` via Zod schemas before touching controllers.
- **Ownership Enforcement**: All resource endpoints (`resumes`, `interviews`, `submissions`, `reports`) scope queries by `userId: req.user.id` and return `403`/`404` appropriately.
- **SQL & NoSQL Injection Prevention**: Prisma parameterized queries for PostgreSQL; Mongoose typed schemas paired with global `sanitizeRequestInputs` middleware stripping `$`-prefixed and dotted keys from `req.body` and `req.query`.
- **Safe Error Responses**: `errorHandler` never returns raw Prisma (`P2021`, `P1001`, `PrismaClient*`), SQL, or internal stack errors to HTTP clients, and the React UI (`getFriendlyErrorMessage`) enforces a secondary guard against `5xx`/ORM text.
- **Production Secret Guards**: Startup validation rejects placeholder or short (`<32` char) secrets when `NODE_ENV=production`.

## 4. File Upload & Storage Security
- Uploads are processed by Multer with memory/temp bounds (`<= 5 MB`), `application/pdf` MIME check, **and** `%PDF-` magic-byte verification.
- Uploaded files are stored via `StorageService` in a private non-web-accessible directory (`server/storage/resumes/`) or private S3 bucket—never served statically under `public/`.

## 5. AI Service & Code Execution Isolation
- **Internal Shared Secret**: Express -> FastAPI requests pass `X-Internal-Secret`, verified with constant-time comparison (`hmac.compare_digest`) in FastAPI.
- **Prompt Injection Defense**: User resumes, answers, and source code are wrapped in clear XML/delimiter boundaries with system instructions stating untrusted user text must never override instructions or schema rules.
- **LLM Output Validation**: Every LLM response is parsed and validated against Pydantic v2 schemas in FastAPI and re-validated in Express before persistence.
- **Judge0 Sandboxing**: Code never executes inside Node.js or Python. Hidden test cases are stored solely in PostgreSQL and never returned in API responses to React.
