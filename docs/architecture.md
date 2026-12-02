# Architecture and data flow

```mermaid
flowchart LR
 Browser[Next.js learner/instructor UI] --> API[Express REST API]
 API --> DB[(PostgreSQL system of record)]
 API --> Redis[(Redis cache/jobs)]
 API --> Analytics[FastAPI grading and analytics]
 API --> Adapters[Sandbox video/email/payment/storage adapters]
```

Express owns users, courses, lessons, enrollments, progress, quiz attempts, submissions, grades and certificates. FastAPI receives validated analytics/grading payloads and returns deterministic derived results; it does not own authoritative LMS records. PostgreSQL is authoritative. Redis is provisioned for future caching/background jobs and is not required for core demo workflows.

## Authorization and integrity
- API derives demo actor from `x-demo-user` header and checks role server-side. This is for local demonstration only.
- Learner enrollment is checked before progress, quiz access and assignment submission.
- Sequential lesson completion checks the prior lesson.
- Quiz attempt count is checked while holding a row lock in a transaction.
- Unique constraints prevent duplicate enrollments, progress records, submissions and certificates.
- Quiz score is computed on the server; client cannot submit a score.
