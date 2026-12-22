# UI specification

## Design system
Desktop sidebar (242px), independently navigable detail views, white cards, restrained green palette, dark teal left navigation, off-white canvas, readable compact tables, explicit demo/network status. Responsive mobile sidebar becomes horizontal navigation. Keyboard-focus states and accessible form labels. No external font, image, or third-party tracking dependency.
- Primary action: #117b65, background #f4f7f6, deep teal #103d37.
- States: green approved, amber pending, red denied/revoked, neutral planned.
- No real bank logos; synthetic demo institutions only.
- Display purpose and claims together; show scope and expiry on consent decisions; destructive updates prompt confirmation.

## Screen inventory
| Portal | Screen | Phase 1 behavior | Later implementation |
|---|---|---|---|
| Customer | Overview | Credential, grants, pending requests, events, field exposure | Authenticated API data |
| Customer | KYC wallet | Version update and status lifecycle; demo reference | SD-JWT key binding, QR nonce, issuer proof |
| Customer | Document vault | Predefined document metadata | MIME/size/malware controls, encrypted bytes, OCR review |
| Customer | Permissions | Approve subset, deny, revoke | Signed/authorized consent and committed ledger check |
| Customer | Access history | Local filterable events | Verified audit receipts |
| Customer | Privacy exposure | Field-count calculation | Measured disclosure experiments |
| Bank | Overview | Status and requests | Institution-scoped API |
| Bank | Requests | Purpose, claims, consent duration | Encrypted request persistence |
| Bank | Verification | Local purpose/role/expiry/version checks | Issuer signature, holder challenge, ledger commit, single-use enforcement |
| Bank/Admin | Privacy Firewall | Policy simulation and excess-blocking | Versioned policies + server-side enforcement |
| Bank/Admin | Alerts | Excess-request rule | More rules, review process, AI anomaly model |
| Bank | Credit sandbox | Clearly marked planned workflow | Synthetic eligibility checklist, no automated lending decision |
| Admin | Institutions | Approve synthetic bank | Cert enrollment, governance approvals |
| Admin/Auditor | Blockchain | Planned Org1, Org2, ordering topology | Gateway health and real transaction explorer |
| Auditor | Audit history | Filter synthetic events | Authorized immutable anchors + evidence verification |
| Admin/Auditor | Roadmap | Implementation boundaries | Current release metadata |

## Planned real login
Separate login and logout with server-side session, role resolved from database (not user-selected); password verification via Argon2id and TOTP optional initially/required for officers. Rate limit and CSRF defense. Never display or log secrets. No account enrollment exists in preview.

## Interaction states
Loading, empty, validation error, backend unavailable, denied, expired, revoked, superseded, invalid signature, untrusted institution, successful commit. In real release, ledger unavailability is a blocking status, never show success from optimistic UI for a disclosure.
