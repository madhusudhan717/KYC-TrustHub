#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
mode="${1:-local}"
case "$mode" in
 local) envfile=.env.fabric-local; compose=deploy/compose.fabric-local.yaml; base=http://127.0.0.1:4111;;
 cloud) envfile=.env.cloud; compose=deploy/compose.cloud.yaml; domain="$(sed -n 's/^DOMAIN=//p' "$envfile")"; [[ "$domain" =~ ^[A-Za-z0-9.-]+$ && "$domain" == *.* ]] || exit 2; base="https://$domain";;
 *) echo "Expected local or cloud";exit 2;;
esac
[ "$(id -u)" -ne 0 ] || { echo "Run as dedicated non-root deployment user";exit 1; }
[ -f "$envfile" ] || { echo "Generate private Fabric environment first"; exit 1; }
docker network inspect fabric_test >/dev/null
run=(docker compose --env-file "$envfile" -f "$compose")
"${run[@]}" config --quiet
"${run[@]}" build api
"${run[@]}" run --rm --no-deps --entrypoint sh api -c 'for file in "$ORG1_TLS_CERT" "$ORG1_CLIENT_CERT" "$ORG1_CLIENT_KEY" "$ORG2_TLS_CERT" "$ORG2_CLIENT_CERT" "$ORG2_CLIENT_KEY"; do test -r "$file" || exit 1; done'
"${run[@]}" up -d --no-build
"${run[@]}" ps
for i in {1..30}; do
 if json="$(curl --connect-timeout 4 --max-time 20 -fsS "$base/ready")" && jq -e '.mode=="FABRIC" and .database=="postgres-encrypted-state" and .fabric=="connected" and .syntheticOnly==true' <<<"$json" >/dev/null; then
  echo "$json"
  echo "Ready. Run the isolated synthetic Fabric acceptance test before claiming verified blockchain operation."
  exit 0
 fi
 sleep 5
done
echo "Fabric readiness not verified; inspect container logs, network and identities. Do not reset existing state.";exit 1