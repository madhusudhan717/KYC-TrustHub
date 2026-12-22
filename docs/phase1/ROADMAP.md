# Approved scope and delivery gates

| Feature | Phase 1 | Completion gate |
|---|---|---|
| Secure login | Design only | API login, Argon2id, secure sessions, rate limit, roles, MFA tests |
| Real Hyperledger Fabric | Unrun deploy scaffold | Two peer orgs, CA identities, committed transactions verified across peers |
| KYC document vault | Sample metadata | Encrypted upload/download, tenant checks, retention controls |
| Reusable digital credentials | Version demo | SD-JWT signature/holder binding, status and issuer checks |
| Privacy Firewall | UI simulation | Server rule versioning, excess requests denied before data release |
| Selective disclosure | UI simulation | Only authorized signed claims cryptographically disclosed |
| Smart consent/revocation | UI simulation | Committed grant lifecycle and fail-closed disclosure |
| Credential synchronization | UI simulation | Old version denied and scoped update notification |
| Audit dashboard | Local events | On-chain audit commitments and independently validated receipts |
| QR-based verification | Demo ref | QR request URI with short-lived one-time challenge |
| OCR document scanning | Design only | Real local synthetic-image OCR + manual correction |
| Rule-based fraud detection | Excess-request simulation | Duplicate, rate, replay, signature and status alerts |
| Privacy exposure calculator | Field-count calculator | Experiments measuring disclosed claims and overhead |
| Zero-knowledge proofs | Design only | Trusted predicate proof, challenge binding, negative and benchmark tests |
| AI anomaly detection | Design only | Synthetic training/evaluation data, explainable scores, analyst workflow |
| Simulated credit allocation | Design only | Synthetic review checklist separate from real decisions |

## Sequence
1. Phase 1: UI review, schema, secure boundaries, executable starter, local smoke tests.
2. Phase 2: PostgreSQL integration, migrations, real auth, institution isolation.
3. Phase 3: Fabric install, Gateway client, organization identities, endorsement policy, committed anchors and chaincode tests.
4. Phase 4: Document vault, synthetic OCR, issuer review, SD-JWT credentials.
5. Phase 5: Server privacy policy, consent/expiry/revocation and fail-closed selective disclosure.
6. Phase 6: Credential version sync, QR nonce, audit evidence and rule alerts.
7. Phase 7: Advanced proof research, anomaly model, simulated credit review; benchmark and define limits.
8. Phase 8: Threat-model testing, performance measurement, research paper and demo.
The 8-week plan is provisional. Advanced ZKP and AI may require extra time; prioritize the secure working core, never claim an unimplemented feature as finished.
