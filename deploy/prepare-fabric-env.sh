#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
mode="${1:-local}"
case "$mode" in
 local) envfile=.env.fabric-local; identities=secrets/fabric-local; domain="" ;;
 cloud) envfile=.env.cloud; identities=secrets/fabric-cloud; domain="${DOMAIN:?Set a public DNS hostname}" ;;
 *) echo "Use local or cloud" >&2; exit 2 ;;
esac
if [ "$mode" = cloud ]; then [[ "$domain" =~ ^[A-Za-z0-9]([A-Za-z0-9.-]*[A-Za-z0-9])?$ && "$domain" == *.* && "$domain" != *..* ]] || { echo "Invalid DNS hostname";exit 1; }; fi
: "${FABRIC_SAMPLES:?Set path to initialized Fabric samples}"
[ "$(id -u)" -ne 0 ] || { echo "Run as non-root Linux deployment user";exit 1; }
[ ! -e "$envfile" ] && [ ! -e "$identities" ] || { echo "Existing environment or keys found. Refusing overwrite.";exit 1; }
orgroot="$(realpath "$FABRIC_SAMPLES")/test-network/organizations"
[ -d "$orgroot" ] || { echo "Start Fabric first";exit 1; }
docker network inspect fabric_test >/dev/null
umask 077
mkdir -p secrets
tmp="$(mktemp -d secrets/.fabric-stage.XXXXXX)"
out="$(mktemp .env.fabric.tmp.XXXXXX)"
trap 'rm -rf -- "$tmp"; rm -f -- "$out"' EXIT
for org in 1 2; do
 domain_org="org${org}.example.com"
 dir="$orgroot/peerOrganizations/$domain_org"
 admin="$dir/users/Admin@$domain_org/msp"
 mapfile -t keys < <(find "$admin/keystore" -maxdepth 1 -type f)
 mapfile -t certs < <(find "$admin/signcerts" -maxdepth 1 -type f)
 [ "${#keys[@]}" -eq 1 ] && [ "${#certs[@]}" -eq 1 ] || { echo "Missing or ambiguous Org $org demo identity";exit 1; }
 install -m 600 "${keys[0]}" "$tmp/org${org}-key.pem"
 install -m 600 "${certs[0]}" "$tmp/org${org}-cert.pem"
 install -m 600 "$dir/peers/peer0.$domain_org/tls/ca.crt" "$tmp/org${org}-tls.pem"
done
pg="$(openssl rand -hex 24)"
cat > "$out" <<ENV
DOMAIN=$domain
POSTGRES_PASSWORD=$pg
DATABASE_URL=postgresql://trusthub:$pg@postgres:5432/trusthub
STORE_KEY=$(openssl rand -base64 32 | tr -d '\n')
DEMO_PASSWORD=$(openssl rand -hex 20)
DEMO_PASSWORD_CUSTOMER=$(openssl rand -hex 20)
DEMO_PASSWORD_ISSUER=$(openssl rand -hex 20)
DEMO_PASSWORD_VERIFIER=$(openssl rand -hex 20)
DEMO_PASSWORD_ADMIN=$(openssl rand -hex 20)
DEMO_PASSWORD_AUDITOR=$(openssl rand -hex 20)
APP_UID=$(id -u)
APP_GID=$(id -g)
LEDGER_MODE=FABRIC
FABRIC_CHANNEL=trusthub
FABRIC_CHAINCODE=trusthub
ENV
for org in 1 2; do
 host="peer0.org${org}.example.com"
 port=7051; [ "$org" = 2 ] && port=9051
 cat >> "$out" <<ENV
ORG${org}_ENDPOINT=$host:$port
ORG${org}_HOST_ALIAS=$host
ORG${org}_TLS_CERT=/fabric/identities/org${org}-tls.pem
ORG${org}_CLIENT_CERT=/fabric/identities/org${org}-cert.pem
ORG${org}_CLIENT_KEY=/fabric/identities/org${org}-key.pem
ENV
done
mv "$tmp" "$identities"
mv "$out" "$envfile"
echo "Generated $envfile and six private demo identity files; never share or commit them."