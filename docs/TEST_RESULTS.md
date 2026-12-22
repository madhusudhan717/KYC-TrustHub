# v0.2.0 observed verification
Linux, Node 24.24.0, local encrypted state, synthetic fixtures only.
- TypeScript backend, domain and Vite build (original React preview shell): compiled.
- Fabric lifecycle chaincode: TypeScript compiled; deployment not run.
- Node integration: role and session isolation, CSRF negative case, issuer-only issuance, excessive requests blocked, invalid scope blocked, issuer-signed disclosures, QR PNG, single redemption, revocation, supersession, audit chain, ciphertext check, logout. All passed.
- Educational Schnorr proof: valid proof passed; changed nonce and tampered response rejected.
- Real Tesseract OCR on synthetic PNG: expected text extracted and endpoint test passed.
- Playwright/Chromium authenticated UI flow: login, synthetic document, application, issuer approval, consent, QR challenge, selective disclosure, exhaustion, responsive overview, no browser page errors. Passed.
- GitHub Actions: configured, not run remotely until push.
- Docker, PostgreSQL container, two-org Fabric deployment, HTTPS and VM provisioning: unavailable in authoring environment; unverified. Local implementation is not evidence of actual distributed ledger operation or real-world compliance.
