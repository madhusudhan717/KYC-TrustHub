# Development setup (Windows 11)

## A. Immediate UI
Extract ZIP and open START_PREVIEW.bat or apps/web/public/preview.html. No server or setup required. For a local HTTP origin, install Node 22.12+ and use `npm run preview`. The preview has no package dependencies. Browse http://127.0.0.1:4173.

## B. Application dependencies
Install Git, VS Code and Node 22.12+ (LTS recommended). In a terminal at the repository:
```powershell
node --version
npm --version
npm ci
npm run build
npm run dev:web
```
Open the Vite local URL (usually http://127.0.0.1:5173). The React shell currently displays the standalone preview. Next phase will replace the shell with native React route components.
In a second terminal:
```powershell
npm run dev:api
curl.exe http://127.0.0.1:4100/health
curl.exe http://127.0.0.1:4100/ready
```
Expected /health 200; /ready 503 (database/Fabric/authentication not connected). API v1 operations return 501 intentionally.
Dependency installation and TypeScript/Vite builds passed in the authoring environment with Node 24.24.0; lockfiles are included. Node 22.12+ is the recommended minimum for this starter, but the Windows setup still needs local verification.

## C. PostgreSQL
Install Docker Desktop with WSL2 integration. Use only a fresh local project database.
```powershell
Copy-Item .env.example .env
# Edit .env: enter a unique local POSTGRES_PASSWORD
docker compose config
docker compose up -d postgres
docker compose ps
docker compose logs postgres
```
Compose binds PostgreSQL to localhost. The schema runs once on initial volume creation. Do not use `docker compose down -v` unless you intend to delete local data. Migrations, tenant isolation and encryption adapters must be implemented before data ingestion.

## D. Hyperledger Fabric (WSL2 Ubuntu)
Enable Ubuntu WSL2, confirm Docker Desktop WSL integration, and install official Fabric prerequisites and samples inside WSL. Official guides:
- https://hyperledger-fabric.readthedocs.io/en/latest/prereqs.html
- https://hyperledger-fabric.readthedocs.io/en/latest/install.html
- https://hyperledger-fabric.readthedocs.io/en/latest/test_network.html
- https://hyperledger-fabric.readthedocs.io/en/latest/deploy_chaincode.html
- https://hyperledger-fabric.readthedocs.io/en/latest/write_first_app.html

Use a clean disposable test network and a mutually compatible release of Fabric, samples, images and Node chaincode runtime. The included start script does not download software or destroy existing networks. First ensure `docker info` succeeds in Ubuntu; clone/install Fabric samples following the official installation documentation, note the path, and run from the project at a Linux-accessible path:
```bash
export FABRIC_SAMPLES="$HOME/fabric-samples"
# Adjust the directory if the samples were installed elsewhere.
bash blockchain/scripts/start-test-network.sh
```
This requests the channel `trusthub` with Org1/Org2 and deploys `trusthub-demo` using TypeScript. If dependency or lifecycle deployment fails, stop, record logs, and fix the versions before proceeding.
The demo contract exposes Ping, WriteDemoAnchor, ReadDemoAnchor. Accepts only synthetic randomly generated hex references and commitments; NEVER hash or submit real IDs. Use the official Gateway/CLI examples to query Ping, invoke WriteDemoAnchor with both organizations' endorsement as required by configured policy, wait for a successful commit, then read from the other peer. A real test passes only if both peers return consistent committed state. No transaction has been run in this delivery.
Do not run network.sh down on any network containing data you want to retain.

## E. Optional tools
Python + Playwright for UI smoke testing; Tesseract OCR later; PostgreSQL client as desired. GPU not required for Phase 1. The 16 GB laptop may need Docker memory management when Fabric and database containers run together.

## Sources / setup assumptions
Fabric documentation above and https://vite.dev/guide/. Package ranges are accompanied by lockfiles from a successful authoring-environment install. PowerShell and WSL instructions have not been executed on the user's PC.
