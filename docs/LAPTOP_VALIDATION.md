# KYC TrustHub laptop validation

## 22 December 2026
- Development machine: Windows x86-64; 12 logical processors; ~8 GB physical memory.
- Node.js v24.19.0, npm 11.17.0, Git 2.55.0.
- Frontend, domain and API builds: passed.
- Existing Node test suite: 5 passed, 0 failed.
- Local flow verified role access, selective disclosure, consent and revocation, replay rejection, replacement and audit validity with a temporary encrypted synthetic store.
- Docker Desktop Linux engine 29.10.2, Compose v5.8.1 available. Docker VM has ~3.7 GiB RAM; avoid production-scale services locally.
- Git initialized and source-only staging checked. Existing .env, encrypted storage, dependencies and build artifacts excluded; matching common private-key and access-token signatures not found.
- A new explicit synthetic Fabric acceptance script is available: node tests/fabric-acceptance.mjs --synthetic-demo. It requires a running Fabric/PostgreSQL app and locally generated demo passwords; it will not treat LOCAL mode as a valid test.
- Real Fabric commits, Docker runtime, PostgreSQL and public deployment must be separately verified. The existing project remains academic synthetic-data only.
