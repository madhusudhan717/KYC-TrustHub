# Architecture and threat model

## Target topology
React/TypeScript client -> role-scoped HTTPS API (institution-specific identity) -> policy + credential services -> encrypted PostgreSQL/document storage. Each institution owns keys and its Fabric Gateway identity. Fabric has two peer organizations with certificate authorities and ordering service for the academic test network. Physical deployment in the real world would need independent administrative domains, backup, monitoring, governance and legal agreements. Running two peers on one laptop is a demo, not production decentralization.

## Off-chain vs on-chain
- Off-chain: encrypted documents, attributes, holder and recipient references, detailed consent, event details and raw credentials. Envelope encryption with AES-GCM, fresh nonces, authenticated metadata and separated key management. Use library-managed signatures and SD-JWT. Retain only synthetic fixtures in development.
- On-chain: opaque high-entropy references, randomized commitments, status and minimal governance data; batch audit roots where practical. Do not include raw names, IDs, documents, direct hashes of enumerable identifiers or detailed personal consent fields. Metadata can still permit correlation; evaluate this limitation.
- Separate institution storage and enforce tenant boundaries; shared development DB schema is a starting point, not an isolation guarantee.

## Consent lifecycle
PENDING -> GRANTED or DENIED. GRANTED -> REVOKED, EXPIRED, SUPERSEDED. Bind grant to requester, subject, purpose, policy version, credential reference/version, allowed attributes, expiry and maximum uses. Access is always checked server-side. Verify fresh issuer status; reject replay and stale data. A user can grant only the intersection of requested and policy-allowed claims. Use a transaction and a durable outbox/idempotency design to handle database/ledger consistency; disclosure release requires successful ledger authorization and committed receipt. Do not release on timeouts or unavailable state. Race conditions between revoke and release must be explicitly tested. Revocation cannot remove prior copies.

## ZKP and AI
Start with signed abstract attributes (age over threshold) and SD-JWT. True ZKP is a separate advanced module: choose a maintained proof library/circuit, bind public commitment to trusted signed credential, challenge/audience and approved predicate; benchmark and test invalid proofs. An issuer-signed ageOver claim is not a zero-knowledge proof. Use synthetic audit events for explainable anomaly models; measure false positives/negatives and require human review. Do not use protected or proxy attributes for lending decisions. Credit allocation is only an educational synthetic workflow, separate from real lending.

## Threats and controls
| Threat | Planned mitigation |
|---|---|
| Credential tampering | Issuer signature + disclosed claim integrity + current status |
| Enumeration | Random references, scoped lookup, rate limit |
| Malicious bank | Organization identity, tenant authorization, purpose policy, consent and audit |
| Customer impersonation | Server-side sessions, MFA, secure key management |
| Replay | Single-use nonce, audience binding, timestamp and redemption limits |
| Key theft | Managed secret store, separation, rotation/revocation, backup |
| Raw PII on ledger | Schema/lint restrictions; test synthetic data only |
| Ledger outage | Fail closed and retry safe operations with idempotency |
| Privileged insider | Least privilege, access receipts, independent review |
| Audit tampering | Off-chain event commitments anchored in Fabric; verify proofs |
| Linkability | Limit stable public references; assess correlation and minimize metadata |

## Research references
- W3C Verifiable Credentials Data Model 2.0: https://www.w3.org/TR/vc-data-model-2.0/
- RFC 9901, SD-JWT: https://www.rfc-editor.org/rfc/rfc9901
- Fabric test network: https://hyperledger-fabric.readthedocs.io/en/latest/test_network.html
- OWASP Cryptographic Storage and Password Storage cheat sheets.
These are implementation references, not a claim of regulatory compliance or novel invention.
