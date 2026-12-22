# GitHub Codespaces validation (22 December 2026)

A new 2-core GitHub Codespace was provisioned with GitHub Free and an account Codespaces budget of $0, with over-budget use blocked. The reviewed bootstrap installed Hyperledger Fabric 2.5.17 and CA 1.5.17 and deployed the same two-organization demo chaincode. Docker and PostgreSQL ran in the cloud environment, not on the laptop.

The synthetic end-to-end acceptance output returned passed=true and mode=FABRIC. It exercised issuance, authorized selective disclosure, credential replacement, revocation rejection, replay rejection, privacy firewall rejection, and audit anchoring. The HTTPS readiness endpoint independently returned:

```json
{"mode":"FABRIC","database":"postgres-encrypted-state","fabric":"connected","syntheticOnly":true}
```

Only application port 4111 was forwarded; all automatically forwarded internal peer, orderer, CA and metrics ports were removed. At verification time, port 4111 was GitHub-authenticated/private. The temporary HTTPS URL is deliberately not published in source. No passwords, generated keys, environment file, or runtime database are in the repository.

This is a development/test demonstration, not a 24/7 cloud deployment, production bank system or regulatory certification. Stop the Codespace when idle, use only fabricated demo records, and never enable paid usage without an explicit decision. See CODESPACES.md to reproduce.
