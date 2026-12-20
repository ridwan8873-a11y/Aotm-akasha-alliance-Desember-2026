# AOTM Firestore Security Specification

## 1. Data Invariants
1. **Strict Private Submission Isolation**: No unauthenticated visitor or non-admin authenticated user may read (`get`), query (`list`), modify (`update`), or delete (`delete`) any document in `/submissions`, `/submission_locks`, `/submission_evidence`, or `/audit_logs`.
2. **Closed & Expired Competition Gate**: Creating a submission requires the referenced `/competitions/{competitionId}` document to exist with `status == 'OPEN'` and `request.time <= deadlineAt`.
3. **Atomic Uniqueness & Evidence Integrity**: Creating a submission requires atomically creating its `/submission_locks/{lockId}` and `/submission_evidence/{id}` documents in the same Firestore batch (`existsAfter`).
4. **Zero Self-Verification / Score Tampering**: Public creates on `/submissions` must set `status == 'PENDING'`, `finalScore == 0`, `manualAdjustment == 0`, `adminNote == ''`, `confirmedAccurate == true`.
5. **Admin RBAC with Verified Email**: All admin access requires `request.auth != null && request.auth.token.email_verified == true` and either primary bootstrap admin email (`ridwan8873@gmail.com`) or an active UID record in `/admins/{uid}`.
6. **Public Winner & Hall of Fame Sanitization**: Public queries to `/winners` and `/hall_of_fame` only return documents where `published == true` and never contain private financial figures.
7. **Immutable Audit Trail**: `/audit_logs` permits admin create and read only; `update` and `delete` are denied for everyone.

## 2. Adversarial "Dirty Dozen" Payloads (All Must Yield PERMISSION_DENIED)
1. Unauthenticated `list` on `/submissions` to scrape airlines or counts.
2. Authenticated non-admin `get` on `/submissions/{id}` by guessing/manipulating URLs.
3. Unauthenticated `get`/`list` on `/submission_evidence` to view private screenshots.
4. Unauthenticated `get` on `/submission_locks/{lockId}` to probe whether an airline entered.
5. Submission `create` with spoofed `status: "VERIFIED"` and `finalScore: 100`.
6. Submission `create` with shadow field `"isAdmin": true` or `"extraField": "x"`.
7. Submission `create` when `/competitions/{competitionId}.status == "CLOSED"`.
8. Submission `create` without atomic `/submission_locks/{lockId}` in the same batch.
9. Submission `create` with invalid alliance `"SkyTeam"` (outside allowlist).
10. Admin email spoofing (`email: "ridwan8873@gmail.com"`, `email_verified: false`).
11. Unauthenticated `list` on `/winners` without `where('published', '==', true)` filter.
12. Admin attempt to `update` or `delete` an existing `/audit_logs/{logId}` record.
