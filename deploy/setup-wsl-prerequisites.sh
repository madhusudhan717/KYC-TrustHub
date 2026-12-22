#!/usr/bin/env bash
set -euo pipefail
[ "$(id -u)" -eq 0 ] || { echo "Run from provisioning root in new Ubuntu WSL only"; exit 1; }
. /etc/os-release
[ "$ID" = ubuntu ] && [ "$VERSION_ID" = 24.04 ] || { echo "Ubuntu 24.04 required"; exit 1; }
export DEBIAN_FRONTEND=noninteractive
apt-get update
apt-get install -y --no-install-recommends jq git curl ca-certificates xz-utils
if ! id trusthub >/dev/null 2>&1; then
  adduser --disabled-password --gecos "" trusthub
fi
if ! command -v node >/dev/null 2>&1; then
  version=v24.19.0
  tmp=$(mktemp -d)
  cd "$tmp"
  archive=node-$version-linux-x64.tar.xz
  curl -fSLO "https://nodejs.org/dist/$version/$archive"
  curl -fSLO "https://nodejs.org/dist/$version/SHASUMS256.txt"
  grep "  $archive$" SHASUMS256.txt | sha256sum -c -
  tar -xJf "$archive" -C /opt
  ln -s "/opt/node-$version-linux-x64/bin/node" /usr/local/bin/node
  ln -s "/opt/node-$version-linux-x64/bin/npm" /usr/local/bin/npm
fi
node --version
npm --version
jq --version
id trusthub
echo "Ubuntu Fabric prerequisites installed. Docker Desktop integration must be enabled separately."