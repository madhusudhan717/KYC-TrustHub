#!/usr/bin/env bash
set -euo pipefail
umask 077
[[ "${CODESPACES:-}" == true && -n "${CODESPACE_NAME:-}" ]] || { echo "Run only inside GitHub Codespaces."; exit 1; }
[[ "$(id -u)" -ne 0 ]] || { echo "Run as non-root Codespace user."; exit 1; }
cd "$(dirname "$0")/.."
ROOT="$PWD"
docker info >/dev/null
docker compose version
node --version
if ! command -v jq >/dev/null; then sudo apt-get update && sudo apt-get install -y jq; fi
if docker network inspect fabric_test >/dev/null 2>&1 || [[ -e .env.fabric-local || -e secrets/fabric-local ]]; then
  echo "Existing Fabric state detected; refusing automatic reset."; exit 1
fi
export FABRIC_SAMPLES="$HOME/fabric-tools/fabric-samples"
mkdir -p "$HOME/fabric-tools"
cd "$HOME/fabric-tools"
if [[ ! -x "$FABRIC_SAMPLES/bin/peer" ]]; then
  curl -fsSLo install-fabric.sh https://raw.githubusercontent.com/hyperledger/fabric/main/scripts/install-fabric.sh
  printf '%s\n' '61de0b7aaca1a9893bf2515a780eeb5357bf08b99fafcd22e1017fd772b46516  install-fabric.sh' | sha256sum -c -
  bash install-fabric.sh --fabric-version 2.5.17 --ca-version 1.5.17 docker binary samples
fi
cd "$ROOT"
export FABRIC_USE_CA=1
bash blockchain/scripts/start-test-network.sh
bash deploy/prepare-fabric-env.sh local
bash deploy/launch-fabric.sh local
TRUSTHUB_TEST_ENV=.env.fabric-local TRUSTHUB_BASE_URL=http://127.0.0.1:4111 node tests/fabric-acceptance.mjs --synthetic-demo | tee "$HOME/trusthub-codespaces-acceptance.json"
echo "Codespaces synthetic demo is verified. Keep the forwarded port 4111 PRIVATE unless explicitly authorized to share it."
