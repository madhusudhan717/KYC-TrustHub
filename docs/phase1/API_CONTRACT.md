# Planned API contract (Phase 2+)
All routes below are design contracts, not currently implemented. Phase 1 API offers GET /health and GET /ready only. Use authenticated session user and organization from server context; never trust role or subject passed by client. POST modifications require CSRF protection with cookie session, input validation, explicit authorization, rate limits and idempotency where appropriate. Secrets and raw PII must not be logged.

| Method / route (prefix /api/v1) | Actor | Purpose / request input |
|---|---|---|
| POST /auth/register | Customer | email, password, consent to synthetic demo terms |
| POST /auth/login | User | credentials, MFA challenge |
| POST /auth/logout | User | revoke session |
| GET /me | User | server-resolved role and org |
| POST /kyc/applications | Customer | synthetic data + encrypted document refs |
| POST /kyc/:id/documents | Customer | limited multipart, malware/type/size check |
| POST /kyc/:id/review | Issuing officer | decision and reason |
| POST /credentials/issue | Issuing officer | approved application ID |
| GET /credentials/:ref/status | Authorized | current minimal status |
| POST /credentials/:ref/supersede | Issuing officer | approved replacement application |
| POST /credentials/:ref/revoke | Issuing officer | authorized reason |
| POST /requests | Bank officer | customer ref, purpose, claim types, duration |
| GET /requests | Scoped role | paginated own requests |
| POST /requests/:id/grant | Customer subject | allowed subset, expiry, max uses |
| POST /requests/:id/deny | Customer subject | deny |
| POST /grants/:id/revoke | Customer subject | revoke future access |
| POST /verification/challenges | Bank officer | grant ref |
| POST /verification/presentations | Authorized holder | scoped proof and nonce |
| POST /disclosures | Bank officer | grant ref, proof, idempotency key |
| GET /audit/events | Scoped user/auditor | pagination, purpose, event type |
| GET /audit/receipts/:ref | Scoped user/auditor | evidence + minimal transaction ref |
| GET /network/status | Admin/auditor | health and org summary |
| POST /institutions/:id/approve | Authorized governance | test enrollment approval |
| GET /privacy/policies | Authorized | policy versions |
| GET /fraud/alerts | Authorized bank/admin | reviewable alerts |
| POST /fraud/alerts/:id/review | Authorized reviewer | decision and explanation |
| POST /credit/sandbox | Authorized officer | synthetic scenario only, no real decision |

## Errors
400 invalid input; 401 unauthenticated; 403 forbidden/over-scope; 404 scoped missing resource; 409 stale version or duplicate; 410 expired/revoked reference where safe to disclose; 429 rate limit; 503 ledger/database unavailable. Never include raw attributes in generic errors.
