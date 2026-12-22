# KYC TrustHub verified local Fabric deployment
Date: 22 December 2026

## Verified outcomes
- Original v0.2.0 source upgraded with optional RFC 6238 authenticator MFA, mandatory OTP after enrollment, expiry, reuse rejection and invalidation of other sessions.
- API, web and shared domain build passed. Seven Node tests passed, including login/MFA, KYC role checks, selective disclosure, credential replacement, revocation, privacy firewall, replay protection and audit integrity.
- Docker + PostgreSQL LOCAL mode acceptance passed, including actual Tesseract OCR on synthetic input, encrypted PostgreSQL state, consent lifecycle, audit and simulated credit evidence review. No real customers or credit decisions.
- Ubuntu 24.04.5 WSL 2, Hyperledger Fabric 2.5.17 and Fabric CA 1.5.17 installed. Two peer organizations, one orderer, three CAs, and TypeScript chaincode deployed to channel trusthub.
- Fixed Fabric production-only chaincode installation by replacing the unconditional npm prepare hook with prepublishOnly; host build compiles the TypeScript before packaging.
- The real Fabric acceptance test passed at 15:43:26 UTC. Live /ready independently checked at 15:52 UTC: FABRIC mode, postgres-encrypted-state, Fabric connected, syntheticOnly=true.
- Both organization peers independently reported ledger height 13 and identical current block hash oHEovTpzV1VGNSQfaxgJZ4dMOJMYcsQA7pAPEjP+vE0=. Both report committed chaincode trusthub version 1.0, sequence 1, Org1MSP=true and Org2MSP=true.

## Sample committed Fabric transaction IDs
These are synthetic demonstration transactions, not private customer information.

| Operation | Transaction ID |
|---|---|
| KYC credential issuance | ca8e0c61e43d5d887e5c9272e9df4c4a89c28b592f4d224a36712645aaa3cd5a |
| Authorized selective disclosure | 697c9901498740e71e286d0590ae272fd927b633b244d3c7c9d7feba8ebb8b11 |
| Credential replacement | 9120b55785df0274b071e9d5fdbdef31e307ad2984666e503032be3cc57d0dce |
| Audit anchor | cea0a5ff6dfb77bfd12e8a9fd61d09f7fad22b53bbcce64a8eaa9937496f28e1 |

Revoked consent, replayed nonce and over-disclosure requests were rejected. Salted audit anchor commitment independently queried on both organization peers successfully.

## Access
- Local Fabric app: http://127.0.0.1:4111
- Demo customer: customer@trusthub.test. Other roles: issuer, verifier, admin, auditor @trusthub.test.
- Role passwords generated separately in private Linux deployment environment .env.fabric-local. Never include this file in a ZIP or public repository.
- Original LOCAL-mode demo on port 4110 is paused to conserve memory, not deleted.

## Remaining release gates
This is a verified **local academic demo**, not a production banking system. Fabric test network is not independently governed production infrastructure; advanced possession proof is not a full private predicate ZKP; anomaly metrics are illustrative synthetic only. GitHub push and public HTTPS Ubuntu VM deployment require authorized GitHub sign-in and a separately provisioned server/domain. Do not use real KYC documents, expose the laptop, or claim production compliance.
