#!/usr/bin/env bash
set -euo pipefail
umask 077
[[ "${CODESPACES:-}" == true && -n "${CODESPACE_NAME:-}" ]] || { echo "Run only inside existing GitHub Codespaces."; exit 1; }
cd "$(dirname "$0")/.."
[[ -f .env.fabric-local && -d secrets/fabric-local ]] || { echo "Existing env and identities required; refusing initialization."; exit 1; }
docker network inspect fabric_test >/dev/null
run=(docker compose --env-file .env.fabric-local -f deploy/compose.fabric-local.yaml)
pg=$("${run[@]}" ps -aq postgres)
api=$("${run[@]}" ps -aq api)
[[ -n "$pg" && -n "$api" ]] || { echo "Existing DB and API containers required; refusing fresh state."; exit 1; }
for c in orderer.example.com peer0.org1.example.com peer0.org2.example.com; do
  [[ "$(docker inspect -f '{{.State.Running}}' "$c")" == true ]] || docker start "$c" >/dev/null
done
"${run[@]}" start postgres
for attempt in {1..30}; do
  if "${run[@]}" exec -T postgres pg_isready -U trusthub -d trusthub >/dev/null; then break; fi
  [[ "$attempt" != 30 ]] || { echo "Database readiness failed"; exit 1; }
  sleep 2
done
backup_dir="$HOME/trusthub-upgrade-backups"
mkdir -p "$backup_dir"
chmod 700 "$backup_dir"
backup="$backup_dir/state-$(date -u +%Y%m%dT%H%M%SZ).dump"
"${run[@]}" exec -T postgres pg_dump -U trusthub -d trusthub -Fc >"$backup"
[[ -s "$backup" ]] || { echo "Backup is empty, refusing upgrade"; exit 1; }
"${run[@]}" exec -T postgres pg_restore -l <"$backup" >/dev/null
echo "Existing encrypted DB backed up and archive verified."
previous=$(docker inspect -f '{{.Image}}' "$api")
docker tag "$previous" trusthub-api:pre-core-upgrade
"${run[@]}" build api
"${run[@]}" up -d --no-deps --no-build api
for attempt in {1..30}; do
  if json=$(curl -fsS --connect-timeout 4 --max-time 12 http://127.0.0.1:4111/ready) && jq -e '.mode=="FABRIC" and .database=="postgres-encrypted-state" and .fabric=="connected" and .syntheticOnly==true' <<<"$json" >/dev/null; then
    echo "$json"
    curl -fsS http://127.0.0.1:4111/health
    echo
    echo "Upgrade ready. Existing state and keys preserved; only API was replaced."
    exit 0
  fi
  sleep 5
done
echo "Upgrade readiness failed; inspect logs; backup and previous image preserved. Do not reset database or ledger."
exit 1
