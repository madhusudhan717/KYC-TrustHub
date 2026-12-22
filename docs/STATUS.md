# v0.2.0 implementation status
| Selected feature | Implemented and local-tested | Remaining gate |
|---|---|---|
| Secure login | Argon2id, server role, sessions, CSRF, optional TOTP MFA and replay protection | Recovery and independent threat audit |
| Fabric | Runtime Gateway + lifecycle chaincode, compilation | Live two-org Docker deployment, cross-peer tests |
| KYC vault | Encrypted state and document data, role access | Independent storage/keys, malware scanning |
| Credentials | Issuer-signed token, salted disclosure and versions | SD-JWT standards interoperability and holder custody |
| Privacy Firewall | Server policy rejects excess requests | Versioned configurable policy governance |
| Selective disclosure | Cryptographic checks, only selected claims returned | Independent client verification and privacy assessment |
| Consent/revoke | Scoped, expiry/one use, revoke, chaincode | Live ledger and independent consent signatures |
| Credential sync | Active/old version replacement | Actual notifications, multiple issuers |
| Audit | Scoped hash chain, persisted salted anchor, two-org query verification | Live peer commits and failure reconciliation |
| QR | Real PNG challenge, nonce binding/expiry/use | External scanner and holder device |
| OCR | Tesseract endpoint for synthetic PNG/JPEG | Full sandbox/real-world extraction quality |
| Fraud | Over-scope rule and alerts | Expanded rules/accuracy testing |
| Privacy calculator | Baseline/allowed count preview | Measured independent benchmark |
| ZKP | Educational Schnorr possession proof, nonce-bound; tamper tests | True predicate proof and independent holder control |
| AI | Synthetic nearest-centroid classifier, scores for excess requests | Larger labeled dataset, evaluation/model governance |
| Simulated credit | Identity evidence checklist only | More synthetic scenarios; never real credit decision |
