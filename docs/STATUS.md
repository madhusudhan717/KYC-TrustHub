# v0.2.0 implementation status
| Selected feature | Implemented and local-tested | Remaining gate |
|---|---|---|
| Secure login | Argon2id, server role, sessions, CSRF, optional TOTP MFA and replay protection | Recovery and independent threat audit |
| Fabric | Runtime Gateway + lifecycle chaincode, compilation | Live two-org Docker deployment, cross-peer tests |
| KYC vault | Encrypted owner-scoped document download, retention 1?365 days, expiry/purge, tombstones/audit | Backup erasure, independent storage/keys, malware scanning |
| Credentials | Mandatory device-held P-256 key for new credentials; cnf.jwk, SD-JWT disclosures and independent ES256 KB-JWT, issuer/version/status checks | Third-party wallet/profile interoperability and recovery |
| Privacy Firewall | Admin revision history, current and historical rules, optimistic concurrency, version-bound grants | Independent multi-institution governance |
| Selective disclosure | Cryptographic checks, only selected claims returned | Independent client verification and privacy assessment |
| Consent/revoke | Scoped, expiry/one use, revoke, chaincode | Live ledger and independent consent signatures |
| Credential sync | Supersession and recipient-scoped in-app notifications/read status | External delivery, multiple issuers |
| Audit | Scoped hash chain, persisted salted anchor, two-org query verification | Live peer commits and failure reconciliation |
| QR | Real PNG challenge, nonce binding/expiry/use | External scanner and holder device |
| OCR | Tesseract extraction, owner manual correction, preserved original and pending-review protection | Full sandbox/real-world extraction quality |
| Fraud | Over-scope rule and alerts | Expanded rules/accuracy testing |
| Privacy calculator | Baseline/allowed count preview | Measured independent benchmark |
| ZKP | Educational Schnorr possession proof, nonce-bound; tamper tests | True predicate proof and independent holder control |
| AI | Synthetic nearest-centroid classifier, scores for excess requests | Larger labeled dataset, evaluation/model governance |
| Simulated credit | Identity evidence checklist only | More synthetic scenarios; never real credit decision |

See [core completion details](CORE_COMPLETION.md). Original Fabric/cloud reports establish prior deployment; verify the upgraded branch on its target before claiming live upgrade.
