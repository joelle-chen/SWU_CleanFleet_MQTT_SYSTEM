#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
CONF_FILE="${ROOT_DIR}/config/mosquitto.conf"

mkdir -p "${ROOT_DIR}/data" "${ROOT_DIR}/logs"

if ! command -v mosquitto >/dev/null 2>&1; then
  echo "mosquitto not found. Install Mosquitto first."
  exit 1
fi

cd "${ROOT_DIR}"
exec mosquitto -c "${CONF_FILE}" -v
