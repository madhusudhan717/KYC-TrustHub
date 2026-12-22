#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
: "${FABRIC_SAMPLES:?Set fresh Fabric samples folder}"
[ -x "$FABRIC_SAMPLES/test-network/network.sh" ] || { echo "Install compatible official Fabric binaries, samples and images first";exit 1; }
docker info >/dev/null
if docker network inspect fabric_test >/dev/null 2>&1; then echo "Fabric test network already exists. Refusing automatic reset.";exit 1;fi
cd "$FABRIC_SAMPLES/test-network"
for f in compose/compose-test-net.yaml compose/compose-ca.yaml; do
 [ -f "$f" ] || { echo "Unexpected Fabric sample structure";exit 1; }
 sed -i -E 's/^([[:space:]]*-[[:space:]]*)"?([0-9]+):([0-9]+)"?[[:space:]]*$/\1"127.0.0.1:\2:\3"/' "$f"
 if grep -Eq '^[[:space:]]*-[[:space:]]*"?[0-9]+:[0-9]+' "$f"; then echo "Unrestricted port mapping remains";exit 1;fi
done
if [ "${FABRIC_USE_CA:-1}" = 1 ]; then ./network.sh up createChannel -c trusthub -ca;else ./network.sh up createChannel -c trusthub;fi
./network.sh deployCC -c trusthub -ccn trusthub -ccp "$ROOT/blockchain/chaincode" -ccl typescript
for c in orderer.example.com peer0.org1.example.com peer0.org2.example.com; do docker inspect "$c" --format '{{.State.Status}}';done