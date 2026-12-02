# EduSphere LMS Demo

A runnable educational LMS demonstration aligned with Project 05. It includes learner/instructor/admin workflows, course authoring, enrollment, lessons, progress, quizzes, assignments, grading, certificates, analytics, sandbox integrations, tests, Docker and CI scaffolding.

## Quick start
1. Install Docker Desktop.
2. Copy `.env.example` to `.env`.
3. Run `docker compose up --build`.
4. Open http://localhost:3000 (UI), http://localhost:4000/docs (API Swagger), http://localhost:8000/docs (analytics API).

Demo accounts (select role in the UI; demo mode only):
- learner@example.com
- instructor@example.com
- admin@example.com
- Password: `Demo123!`

The demo login is intentionally simplified for local evaluation. Replace it with production authentication before deployment.

## Services
- `web`: Next.js App Router + TypeScript
- `api`: Express REST API, PostgreSQL access, RBAC
- `analytics`: FastAPI grading and learning analytics
- `db`: PostgreSQL schema and synthetic seed data
- `redis`: cache/job infrastructure placeholder

## Main demo journey
1. Sign in as learner.
2. Enroll in "Full-Stack Foundations".
3. Open lessons and mark them complete.
4. Take the quiz and view score.
5. Submit an assignment.
6. Sign in as instructor to grade it.
7. Return as learner to view progress and certificate eligibility.
8. Sign in as admin to inspect reports.

## Important honesty note
This is a local demonstration implementation, not a production-ready commercial LMS. Payment, email, calendar, video hosting and object storage are sandbox adapters. Deployment, TLS, real refresh-token revocation, monitoring, backups and production security require environment-specific configuration. Do not use real personal data.

## Tests
- API: `cd apps/api && npm test`
- Analytics: `cd services/analytics && pip install -r requirements.txt && pytest`
- UI: `cd apps/web && npm install && npm run build`

## API
Swagger UI: `/docs`. API endpoints are under `/api/v1`.
