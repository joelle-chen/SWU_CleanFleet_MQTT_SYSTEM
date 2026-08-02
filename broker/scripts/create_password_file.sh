#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
PASSWORD_FILE="${ROOT_DIR}/security/password_file"
USERS_MANIFEST="${ROOT_DIR}/security/users.generated.json"

if ! command -v mosquitto_passwd >/dev/null 2>&1; then
  echo "mosquitto_passwd not found. Install Mosquitto tools first."
  exit 1
fi

node "${ROOT_DIR}/scripts/build_security_artifacts.mjs" >/dev/null

rm -f "${PASSWORD_FILE}"
touch "${PASSWORD_FILE}"
chmod 0700 "${PASSWORD_FILE}"

while IFS=$'\t' read -r username password; do
  [[ -z "${username}" ]] && continue
  mosquitto_passwd -b "${PASSWORD_FILE}" "${username}" "${password}"
done < <(
  node -e '
    const fs = require("fs");
    const manifest = JSON.parse(fs.readFileSync(process.argv[1], "utf8"));
    for (const user of manifest.users || []) {
      process.stdout.write(`${user.username}\t${user.password}\n`);
    }
  ' "${USERS_MANIFEST}"
)

chmod 0700 "${PASSWORD_FILE}"

echo "Created ${PASSWORD_FILE}"
echo "Credentials were generated from ${USERS_MANIFEST}"
