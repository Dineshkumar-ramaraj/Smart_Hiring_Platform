# AI Mock Practice

A production-ready full-stack AI Mock Interview and Coding Practice SaaS platform built with a three-service, hybrid-database architecture:

- **Frontend (`client/`)**: React 19, Vite, Tailwind CSS v4, React Router, Axios, React Hook Form + Zod, `@monaco-editor/react`, Recharts, Web Speech API (`SpeechRecognition` & `SpeechSynthesis`).
- **Backend (`server/`)**: Node.js, Express.js, Prisma ORM (PostgreSQL), Mongoose ODM (MongoDB), JWT in `httpOnly` cookies + `UserSession` revocation, Multer + PDF parsing, Judge0 integration, SSE streaming relay.
- **AI Microservice (`ai-service/`)**: Python 3.12+, FastAPI, Pydantic v2, HTTPX, pluggable `LLMClient` (`OpenAIProvider` for OpenAI/Groq/OpenRouter/Ollama, and `GeminiProvider` for Google Gemini), typed error hierarchy, retry budgets, versioned prompt templates, SSE streaming.

## Key Capabilities

1. Secure cookie-based authentication, CSRF & NoSQL sanitization, and session management.
2. Real-time SaaS dashboard & performance analytics powered by PostgreSQL aggregations.
3. Private PDF resume storage, text extraction, and AI skill-gap analysis.
4. Adaptive AI mock interviews across 10 interview types with resilient SSE question streaming.
5. Browser Web Speech voice interviews with editable dictation and graceful text fallback.
6. Monaco coding practice workspace with Judge0 sample/hidden execution and retryable AI code reviews.
7. Persisted AI performance reports, multi-phase learning roadmaps, retry endpoints, and searchable/paginated history.

## Documentation

- [System Architecture](docs/architecture.md)
- [Database Schema & ER Diagram](docs/database-schema.md)
- [API Documentation](docs/api-documentation.md)
- [Security Architecture](docs/security.md)
- [Setup & Deployment Guide](docs/setup-guide.md)

## Quick Test Commands

```powershell
# Express backend tests
cd server
npm test

# React frontend tests & production build
cd ../client
npm test
npm run build

# Python AI microservice tests (uses tests/fake_provider.py; zero API cost)
cd ../ai-service
pytest
```
