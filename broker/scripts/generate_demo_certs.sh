#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
CA_DIR="${ROOT_DIR}/certs/ca"
SERVER_DIR="${ROOT_DIR}/certs/server"
CLIENTS_DIR="${ROOT_DIR}/certs/clients"
USERS_MANIFEST="${ROOT_DIR}/security/users.generated.json"

if ! command -v openssl >/dev/null 2>&1; then
  echo "openssl not found. Install OpenSSL first."
  exit 1
fi

mkdir -p "${CA_DIR}" "${SERVER_DIR}" "${CLIENTS_DIR}"
node "${ROOT_DIR}/scripts/build_security_artifacts.mjs" >/dev/null

openssl req -x509 -newkey rsa:2048 -sha256 -days 3650 -nodes \
  -keyout "${CA_DIR}/ca.key" \
  -out "${CA_DIR}/ca.crt" \
  -subj "/C=MY/ST=Selangor/L=Bandar Sunway/O=Sunway University/OU=Demo CA/CN=Sunway Demo CA"

openssl req -newkey rsa:2048 -nodes \
  -keyout "${SERVER_DIR}/server.key" \
  -out "${SERVER_DIR}/server.csr" \
  -subj "/C=MY/ST=Selangor/L=Bandar Sunway/O=Sunway University/OU=MQTT Broker/CN=127.0.0.1"

cat > "${SERVER_DIR}/server.ext" <<'EOF'
subjectAltName=IP:127.0.0.1,DNS:localhost
extendedKeyUsage=serverAuth
EOF

openssl x509 -req -in "${SERVER_DIR}/server.csr" \
  -CA "${CA_DIR}/ca.crt" -CAkey "${CA_DIR}/ca.key" -CAcreateserial \
  -out "${SERVER_DIR}/server.crt" -days 825 -sha256 \
  -extfile "${SERVER_DIR}/server.ext"

while IFS= read -r client_id; do
  [[ -z "${client_id}" ]] && continue
  mkdir -p "${CLIENTS_DIR}/${client_id}"
  openssl req -newkey rsa:2048 -nodes \
    -keyout "${CLIENTS_DIR}/${client_id}/${client_id}.key" \
    -out "${CLIENTS_DIR}/${client_id}/${client_id}.csr" \
    -subj "/C=MY/ST=Selangor/L=Bandar Sunway/O=Sunway University/OU=MQTT Client/CN=${client_id}"
  cat > "${CLIENTS_DIR}/${client_id}/${client_id}.ext" <<EOF
extendedKeyUsage=clientAuth
subjectAltName=DNS:${client_id}
EOF
  openssl x509 -req -in "${CLIENTS_DIR}/${client_id}/${client_id}.csr" \
    -CA "${CA_DIR}/ca.crt" -CAkey "${CA_DIR}/ca.key" -CAcreateserial \
    -out "${CLIENTS_DIR}/${client_id}/${client_id}.crt" -days 825 -sha256 \
    -extfile "${CLIENTS_DIR}/${client_id}/${client_id}.ext"
done < <(
  node -e '
    const fs = require("fs");
    const manifest = JSON.parse(fs.readFileSync(process.argv[1], "utf8"));
    for (const user of manifest.users || []) process.stdout.write(`${user.username}\n`);
  ' "${USERS_MANIFEST}"
)

echo "Demo certificates generated under ${ROOT_DIR}/certs"
