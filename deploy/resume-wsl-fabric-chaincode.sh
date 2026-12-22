#!/usr/bin/env bash
set -euo pipefail
umask 077
cd /home/trusthub/KYC-TrustHub
status="$HOME/fabric-run-status.txt"
[ -f "$status" ] && grep -q '^exit_code=1$' "$status" && grep -q '^phase=starting_fabric_chaincode$' "$status" || { echo "Expected previous chaincode failure missing.";exit 1; }
if pgrep -u "$(id -u)" -f '^bash /home/trusthub/KYC-TrustHub/deploy/run-wsl-fabric-after-install.sh' >/dev/null; then echo "Original watcher still running";exit 1;fi
cp -n "$status" "$HOME/fabric-run-attempt1-status.txt"
phase=retrying_chaincode
paused=()
result(){ rc=$?; printf 'phase=%s\nexit_code=%s\nfinished=%s\n' "$phase" "$rc" "$(date -Is)" >"$status"; if [ "$rc" -ne 0 ] && [ "${#paused[@]}" -gt 0 ]; then docker start "${paused[@]}" >/dev/null || true; fi; }
trap result EXIT
printf 'phase=%s\nstarted=%s\n' "$phase" "$(date -Is)" >"$status"
for c in peer0.org1.example.com peer0.org2.example.com orderer.example.com; do [ "$(docker inspect "$c" --format '{{.State.Running}}')" = true ] || exit 1;done
export FABRIC_SAMPLES="$HOME/fabric-tools/fabric-samples"
# Re-use the existing trusthub channel; never run network.sh down/reset.
mapfile -t paused < <(docker ps -q --filter label=com.docker.compose.project=trusthub-demo)
if [ "${#paused[@]}" -gt 0 ]; then docker stop "${paused[@]}" >/dev/null;fi
(cd "$FABRIC_SAMPLES/test-network" && ./network.sh deployCC -c trusthub -ccn trusthub -ccp /home/trusthub/KYC-TrustHub/blockchain/chaincode -ccl typescript)
phase=launching_fabric_app
printf 'phase=%s\n' "$phase" >"$status"
bash deploy/prepare-fabric-env.sh local
bash deploy/launch-fabric.sh local
phase=testing_real_transactions
printf 'phase=%s\n' "$phase" >"$status"
TRUSTHUB_TEST_ENV=.env.fabric-local TRUSTHUB_BASE_URL=http://127.0.0.1:4111 node tests/fabric-acceptance.mjs --synthetic-demo | tee "$HOME/fabric-acceptance-result.json"
phase=verified