# KYC TrustHub deployment and validation

Academic synthetic-data prototype only. No real KYC/customer records, bank data or lending decisions. The Fabric sample network represents two demo institutions, not independently governed production banking infrastructure.

## 1. Local Windows Docker demo (without Fabric)
From the project root:
- Install Docker Desktop and Node.js.
- Run docker build -t kyc-trusthub:local-test .
- Run powershell -File deploy/start-docker-demo.ps1
- Visit http://127.0.0.1:4110. The private .env.docker-demo generates per-role passwords and a separate PostgreSQL encrypted state database. Local mode does not claim blockchain transactions.
- Stop the demo without deleting its database: docker compose --env-file .env.docker-demo -f deploy/compose.demo.yaml stop

## 2. Ubuntu WSL 2 development and real Fabric (local-only)
Use Ubuntu 24.04 x86-64, Docker Desktop WSL Integration enabled for Ubuntu, and a dedicated Linux user with Docker access. Docker access is root-equivalent; never grant it to unknown users. Use the Linux filesystem (e.g. /home/trusthub/KYC-TrustHub) to avoid Windows bind mount/permission problems. Copy tracked source only, never .env or var data.

Official tool installation sources:
- https://learn.microsoft.com/windows/wsl/install
- https://docs.docker.com/desktop/features/wsl/
- https://hyperledger-fabric.readthedocs.io/en/release-2.5/install.html

Install Git, curl, jq, OpenSSL, Node.js 24 and official Fabric 2.5 binaries/images/samples with compatible Fabric CA 1.5 version. Inspect the installer before running it, pin versions, and run from a dedicated directory. For a fresh Fabric 2.5.17 / CA 1.5.17 sample checkout set FABRIC_SAMPLES to the absolute path of fabric-samples.

From the Linux project root on a fresh test network:
  export FABRIC_SAMPLES="$HOME/fabric-tools/fabric-samples"
  bash blockchain/scripts/start-test-network.sh
  bash deploy/prepare-fabric-env.sh local
  bash deploy/launch-fabric.sh local

The Fabric startup script binds sample peer/orderer/CA published ports to 127.0.0.1 and refuses existing fabric_test network resets. On constrained hardware, FABRIC_USE_CA=0 uses cryptogen for the synthetic test (no CA-service demo). The app connects to both peers using the private fabric_test Docker network and six read-only demo credential files. Never expose these admin test identities publicly.

Access the Fabric app at http://127.0.0.1:4111. Verify end-to-end on a fresh synthetic instance:
  TRUSTHUB_TEST_ENV=.env.fabric-local TRUSTHUB_BASE_URL=http://127.0.0.1:4111 node tests/fabric-acceptance.mjs --synthetic-demo

The acceptance test requires valid Fabric transaction IDs for issuance, disclosure, revocation, replacement and audit anchor, rejection of replay and over-disclosure, and matching anchor commitments across organization gateways. Readiness is necessary, not proof of a completed workflow.

## 3. Public academic demo on Ubuntu VM
Recommended estimated starting point: Ubuntu 24.04 LTS x86-64, 4 vCPU, 16 GB RAM, 80 GB SSD. Real resource use must be measured. A WSL VM on a laptop is a development environment, not permanent public hosting. An authorized cloud VM, domain and SSH access are required; never send passwords or private keys in chat. Do not expose the laptop to the public Internet.

Configure cloud firewall before starting: SSH restricted to authorized admin IPs, HTTPS/HTTP for Caddy and certificate issuance only. No database, Fabric administrative, peer or CA ports exposed to the Internet. Use an SSH key and non-root deployment user. Docker port publication can bypass local UFW, so enforce provider firewall rules.

Install official Docker Engine with Compose plugin, Git, jq, curl, Node 24, OpenSSL and the same Fabric tools. After copying audited source to the VM, point the DNS A/AAAA record at the VM. Run from the project root on a fresh network:
  export FABRIC_SAMPLES="$HOME/fabric-tools/fabric-samples"
  export DOMAIN="trusthub.example.org"
  bash blockchain/scripts/start-test-network.sh
  bash deploy/prepare-cloud-env.sh
  bash deploy/launch-fabric.sh cloud
  TRUSTHUB_TEST_ENV=.env.cloud TRUSTHUB_BASE_URL="https://$DOMAIN" node tests/fabric-acceptance.mjs --synthetic-demo

Caddy alone publishes 80/443 and obtains TLS certificates. API and PostgreSQL stay private. The app runs as the host non-root UID/GID with only six private test-network certificate/key files mounted read-only. For non-demo usage, require independently controlled institution identities, least-privilege credentials, customer-signed consent, recovery, durable reconciliation, independent security audit, privacy and compliance reviews.

## 4. Preserve and update the deployed state
Never regenerate .env or STORE_KEY over an existing database. Back up encrypted PostgreSQL state, separately escrow STORE_KEY, back up Fabric identities and ledger. Keep deployment credentials private. Use tested changes, rebuild API images, and follow Fabric lifecycle version/sequence upgrade procedures for chaincode. Never automatically reset a live network or delete volumes.

## 5. Release gate
Node builds and local tests are not evidence of Fabric transactions, public hosting, independent security certification or production-grade proof/AI model validation. Record observed Docker, PostgreSQL, real Fabric and HTTPS readiness/acceptance outcomes in validation docs. Public GitHub push must exclude .env*, private keys, credentials, source-machine data and build outputs.