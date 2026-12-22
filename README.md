# KYC TrustHub — v0.2.0
**Privacy-preserving and auditable KYC data sharing across financial institutions.**

An academic synthetic-data prototype, with an authenticated application, encrypted persistence, credential cryptography and permissioned Fabric lifecycle chaincode. **Never enter real KYC records or connect real bank systems.** This is not a regulatory-compliant or production banking system.

## Run locally (Windows / Linux)
Install Node.js 24 LTS or compatible Node 24, npm, and optionally Tesseract OCR (English).
```bash
npm ci
npm run build
npm run setup:local
npm run start:local
```
Open http://127.0.0.1:4100. The setup script generates a private `.env` (never commit). Read its generated DEMO_PASSWORD locally. Sign in as:
- customer@trusthub.test
- issuer@trusthub.test (Bank A)
- verifier@trusthub.test (Bank B)
- admin@trusthub.test
- auditor@trusthub.test

Local mode uses encrypted file persistence and hash-linked receipts, **not a running blockchain**. It performs actual server-side authentication, signature checks, QR nonce lifecycle and policy enforcement. The development preview remains at `apps/web/public/preview.html` (standalone mock, no authentication). React/Vite build retains a Phase 1 preview shell; the authenticated application is currently served by Express, with vanilla JS screens and shared design system.

## Demo
1. Customer: add synthetic sample document and submit application.
2. Issuer: approve application, issuing signed credential.
3. Verifier: request Age eligibility (add Full address to trigger privacy denial). Submit allowed request.
4. Customer: review and grant a subset; revoke if desired.
5. Verifier: create QR challenge, redeem once; see selected signed claims, proof and receipt.
6. Customer: submit another application; issuer approval supersedes old version.
7. Auditor: view audit history, check local integrity and anchor a commitment (actual Fabric tx only in FABRIC mode).
8. Credit sandbox: request purpose, approve and redeem; checklist is a synthetic identity-evidence readiness check, never a lending decision.
9. OCR: upload only a fabricated PNG/JPEG after confirming synthetic content; local Tesseract extracts text, which is stored encrypted.

## Cloud / real Fabric
See [Ubuntu VM deployment](docs/DEPLOYMENT.md). The repository contains Docker build, PostgreSQL Compose configuration, HTTPS reverse proxy, two-org Fabric network script, chaincode and Gateway adapter. Fabric transactions required for core writes in FABRIC mode; failed commits block operation. No VM has been provisioned or live deployment verified.
Read [implementation status](docs/STATUS.md) and [security limitations](docs/SECURITY.md) before demoing. Test-network credentials and server-side custody are not production-grade. The demo supports a true educational Schnorr secret-possession proof, **not** an age predicate circuit or independently holder-generated proof.

## Tests
```bash
npm test
npm run test:integration
npm ci --prefix blockchain/chaincode
npm run build --prefix blockchain/chaincode
```
Integration tests run LOCAL mode with disposable encrypted state. Optional Chromium UI automation: `tests/live_browser.py`. GitHub Actions CI configured but remote CI only runs after pushing.

## Project structure
`apps/api/src`: Express, encrypted store, crypto, Fabric Gateway
`apps/web/public/live.*`: authenticated UI
`apps/web/public/preview.html`: original standalone design demo
`blockchain/chaincode`: lifecycle smart contract
`deploy`: Ubuntu VM Compose, Caddy and environment generator
`infra/postgres`: original relational schema design (future refactor; deployed persistence uses encrypted state row)
`docs/phase1`: original planning and mock UI specifications
`tests`: local integration, static and browser tests

Source project only, no database dump or private user documents. See `.gitignore`.

## Optional authenticator security
In an academic demo account, use Account security to enroll an authenticator app. Save access to the authenticator; no recovery service exists yet. The login form accepts a six-digit code if enrolled. Never use real personal information.

## Verified local Fabric deployment
See docs/VERIFIED_FABRIC_REPORT.md for tested functionality and real synthetic transaction receipts. Open http://127.0.0.1:4111 on the deployed laptop. The source is published to GitHub; permanent public hosting remains a separate step.


## Verified temporary cloud demo

See [Codespaces setup](docs/CODESPACES.md) and [verified cloud demo report](docs/VERIFIED_CODESPACES_REPORT.md). GitHub Codespaces synthetic Fabric acceptance and private HTTPS readiness were verified on December 22, 2026. This is a limited development/test environment, not permanent hosting.

## Core completion upgrade
See [core completion](docs/CORE_COMPLETION.md) for device-held SD-JWT binding, retention and OCR correction, Privacy Firewall version history, and scoped credential notifications. Newly issued credentials require a browser-generated P-256 public key. Create the bank challenge, refresh and sign in customer Permissions on the original device, then reopen/redeem the challenge at the bank. Legacy credentials need fresh applications for new requests. Never use actual identity data.
