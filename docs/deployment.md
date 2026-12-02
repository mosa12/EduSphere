# Deployment checklist

Local demo: `docker compose up --build`.

For a real deployment:
1. Use a managed secret store; rotate JWT secret and database credentials.
2. Put web/API behind a reverse proxy with HTTPS and secure headers.
3. Keep PostgreSQL and Redis on private networking; do not expose database publicly.
4. Configure backups and periodically test restore.
5. Configure object storage and signed URLs for uploads.
6. Replace sandbox video/email/payment adapters with provider SDKs and webhook signature verification.
7. Add structured log aggregation, metrics, alerting, readiness probes and rate limiting.
8. Add database migrations, staging approvals and rollback procedure.
9. Set production CORS origins and real authentication with refresh-token rotation/revocation.
10. Run security review, dependency scanning and end-to-end tests before release.
