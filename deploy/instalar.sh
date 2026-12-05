#!/usr/bin/env bash
# Instala SIPROX en Ubuntu 24.04. Ejecutar desde la carpeta del proyecto: sudo bash deploy/instalar.sh
set -euo pipefail
ORIGEN="$(cd "$(dirname "$0")/.." && pwd)"
DESTINO=/opt/siprox

apt-get update
apt-get install -y curl ca-certificates build-essential python3
if ! command -v node >/dev/null || [ "$(node -p 'process.versions.node.split(".")[0]')" -lt 22 ]; then
  curl -fsSL https://deb.nodesource.com/setup_22.x | bash -
  apt-get install -y nodejs
fi

id siprox >/dev/null 2>&1 || useradd --system --home "$DESTINO" --shell /usr/sbin/nologin siprox
mkdir -p "$DESTINO" /var/lib/siprox
cp -r "$ORIGEN"/{server.js,package.json,src,public,test} "$DESTINO"/
(cd "$DESTINO" && npm install --omit=dev)
chown -R siprox:siprox /var/lib/siprox

cat > /etc/systemd/system/siprox.service <<'UNIT'
[Unit]
Description=SIPROX
After=network.target

[Service]
User=siprox
WorkingDirectory=/opt/siprox
Environment=PORT=80
Environment=SIPROX_DATOS=/var/lib/siprox
ExecStart=/usr/bin/node server.js
AmbientCapabilities=CAP_NET_BIND_SERVICE
Restart=always

[Install]
WantedBy=multi-user.target
UNIT
systemctl daemon-reload
systemctl enable siprox
systemctl restart siprox
sleep 2
systemctl --no-pager status siprox
