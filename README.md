# AI Mock Practice

A full-stack AI Mock Interview and Coding Practice SaaS platform built with a three-service, hybrid-database architecture:

- **Frontend (`client/`)**: React 19, Vite, Tailwind CSS, React Router, Axios, React Hook Form + Zod, Monaco Editor, Recharts, Web Speech API.
- **Backend (`server/`)**: Node.js, Express.js, Prisma ORM (PostgreSQL), Mongoose ODM (MongoDB), JWT in httpOnly cookies, Multer + PDF parsing, Judge0 integration.
- **AI Microservice (`ai-service/`)**: Python 3.12+, FastAPI, Pydantic v2, HTTPX, pluggable `LLMClient` providers, SSE streaming.

## Documentation

- [System Architecture](docs/architecture.md)
- [Database Schema & ER Diagram](docs/database-schema.md)
- [API Documentation](docs/api-documentation.md)
- [Security Architecture](docs/security.md)
- [Setup Guide](docs/setup-guide.md)
