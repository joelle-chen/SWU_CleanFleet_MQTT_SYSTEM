#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

if ! command -v openssl >/dev/null 2>&1; then
  echo "openssl not found. Install OpenSSL first."
  exit 1
fi

if ! command -v mosquitto_passwd >/dev/null 2>&1; then
  echo "mosquitto_passwd not found. Install mosquitto-clients first."
  exit 1
fi

node "${ROOT_DIR}/scripts/build_security_artifacts.mjs"
"${ROOT_DIR}/scripts/generate_demo_certs.sh"
"${ROOT_DIR}/scripts/create_password_file.sh"

echo "Sunway demo security bundle is ready."
echo "ACL: ${ROOT_DIR}/acl/sunway_demo.acl"
echo "Password file: ${ROOT_DIR}/security/password_file"
echo "Certificates: ${ROOT_DIR}/certs"
