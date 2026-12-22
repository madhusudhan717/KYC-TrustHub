#!/usr/bin/env bash
set -euo pipefail
if ! id trusthub >/dev/null 2>&1; then adduser --disabled-password --gecos "" trusthub; fi
getent group docker >/dev/null || groupadd docker
usermod -aG docker trusthub
runuser -u trusthub -- bash -c 'cd "$HOME"; mkdir -p fabric-tools; cd fabric-tools; [ ! -e install-fabric.sh ] || exit 0; curl -fsSLo install-fabric.sh https://raw.githubusercontent.com/hyperledger/fabric/main/scripts/install-fabric.sh; bash -n install-fabric.sh'
id trusthub
runuser -u trusthub -- docker version --format '{{.Client.Version}} / {{.Server.Version}}'