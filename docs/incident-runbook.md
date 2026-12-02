# Incident simulation and RCA runbook

## Incorrect grade
Reproduce with a known answer set. Inspect `attempts.answers`, quiz question keys and server-calculated score. Verify client cannot submit a score. Add a regression test for the scoring function.

## Duplicate attempts
Submit the same quiz repeatedly until the configured maximum. Verify the API returns 409 and transaction/row locking prevents concurrent overrun. Inspect attempts by user and quiz.

## Progress desynchronization
Complete a later lesson before its prerequisite. API should return 409. Compare `progress` rows with lesson order and repair only after identifying the missing event.

## Broken video
The sample video URL is a sandbox placeholder. Simulate provider timeout/unavailable response in an adapter before wiring a real provider. Never report a placeholder as a functioning streaming service.

## Incorrect certificate
Certificate endpoint requires all lessons complete and at least one passed quiz. Inspect progress, attempts and certificates; unique constraint prevents duplicate issuance.

## RCA template
- Incident and impact:
- Detection:
- Timeline:
- Reproduction:
- Root cause:
- Data affected:
- Corrective action:
- Regression test:
- Prevention/monitoring:
