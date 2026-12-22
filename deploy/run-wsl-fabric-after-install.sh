#!/usr/bin/env bash
set -euo pipefail
umask 077
cd /home/trusthub/KYC-TrustHub
status="$HOME/fabric-run-status.txt"
[ ! -e "$status" ] || { echo "Existing Fabric job state; inspect before rerun";exit 1; }
phase=waiting_for_installer
paused=()
result(){
 rc=$?
 printf 'phase=%s\nexit_code=%s\nfinished=%s\n' "$phase" "$rc" "$(date -Is)" >"$status"
 if [ "$rc" -ne 0 ] && [ "${#paused[@]}" -gt 0 ]; then
   echo "Restarting only the temporarily paused local demo containers."
   docker start "${paused[@]}" >/dev/null || true
 fi
}
trap result EXIT
printf 'phase=%s\nstarted=%s\n' "$phase" "$(date -Is)" >"$status"
for i in {1..180}; do
 if ! pgrep -u "$(id -u)" -f '^bash ./install-fabric.sh --fabric-version 2.5.17' >/dev/null; then break; fi
 if [ "$i" -eq 180 ]; then echo "Fabric installer still running after one hour; stopping watcher without interrupting installer";exit 1;fi
 sleep 20
done
phase=checking_downloaded_artifacts
printf 'phase=%s\n' "$phase" >"$status"
export FABRIC_SAMPLES="$HOME/fabric-tools/fabric-samples"
for bin in peer cryptogen configtxgen osnadmin fabric-ca-client; do test -x "$FABRIC_SAMPLES/bin/$bin" || { echo "Missing Fabric binary: $bin";exit 1; };done
for img in peer orderer ccenv baseos ca; do docker image inspect "hyperledger/fabric-$img:latest" >/dev/null;done
"$FABRIC_SAMPLES/bin/peer" version
if docker network inspect fabric_test >/dev/null 2>&1; then echo "Existing Fabric network detected. Refuse reset.";exit 1;fi
mapfile -t paused < <(docker ps -q --filter label=com.docker.compose.project=trusthub-demo)
if [ "${#paused[@]}" -gt 0 ]; then docker stop "${paused[@]}" >/dev/null;fi
phase=starting_fabric_chaincode
printf 'phase=%s\n' "$phase" >"$status"
bash blockchain/scripts/start-test-network.sh
phase=launching_fabric_app
printf 'phase=%s\n' "$phase" >"$status"
bash deploy/prepare-fabric-env.sh local
bash deploy/launch-fabric.sh local
phase=testing_real_transactions
printf 'phase=%s\n' "$phase" >"$status"
TRUSTHUB_TEST_ENV=.env.fabric-local TRUSTHUB_BASE_URL=http://127.0.0.1:4111 node tests/fabric-acceptance.mjs --synthetic-demo | tee "$HOME/fabric-acceptance-result.json"
phase=verified