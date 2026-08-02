import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

export function buildMqttClientConfig(env = process.env, overrides = {}) {
  const brokerUrl = overrides.brokerUrl
    || env.BRAINSEC_MQTT_BROKER_URL
    || env.MQTT_BROKER_URL
    || "mqtt://127.0.0.1:18830";

  const options = {
    clientId: overrides.clientId || `${env.BRAINSEC_MQTT_CLIENT_PREFIX || "BrainSecDemo"}_${Math.random().toString(16).slice(2, 10)}`,
    username: pickDefined(overrides.username, env.BRAINSEC_MQTT_USERNAME, env.MQTT_USERNAME, "console_admin"),
    password: pickDefined(overrides.password, env.BRAINSEC_MQTT_PASSWORD, env.MQTT_PASSWORD, consolePassword(env)),
    connectTimeout: Number(pickDefined(overrides.connectTimeout, env.BRAINSEC_MQTT_CONNECT_TIMEOUT_MS, 5000)),
    reconnectPeriod: Number(pickDefined(overrides.reconnectPeriod, env.BRAINSEC_MQTT_RECONNECT_MS, 2000))
  };

  const ca = loadOptionalFile(overrides.caFile || env.BRAINSEC_MQTT_CA_FILE || env.MQTT_CA_FILE);
  const cert = loadOptionalFile(overrides.certFile || env.BRAINSEC_MQTT_CERT_FILE || env.MQTT_CERT_FILE);
  const key = loadOptionalFile(overrides.keyFile || env.BRAINSEC_MQTT_KEY_FILE || env.MQTT_KEY_FILE);

  if (ca) options.ca = ca;
  if (cert) options.cert = cert;
  if (key) options.key = key;

  const rejectUnauthorized = pickDefined(
    overrides.rejectUnauthorized,
    env.BRAINSEC_MQTT_REJECT_UNAUTHORIZED,
    env.MQTT_REJECT_UNAUTHORIZED
  );
  if (rejectUnauthorized !== undefined) {
    options.rejectUnauthorized = toBoolean(rejectUnauthorized, true);
  }

  const servername = pickDefined(overrides.servername, env.BRAINSEC_MQTT_SERVERNAME, env.MQTT_SERVERNAME);
  // Node.js ≥26 rejects IP addresses as TLS ServerName (SNI)
  if (servername && !isIpAddress(servername)) options.servername = servername;

  return { brokerUrl, options };
}

export function vehiclePasswordForId(vehicleId, env = process.env) {
  if (!vehicleId) return "";
  const suffix = env.BRAINSEC_MQTT_VEHICLE_PASSWORD_SUFFIX || "-demo";
  return `${vehicleId}${suffix}`;
}

export function consolePassword(env = process.env) {
  return env.BRAINSEC_MQTT_CONSOLE_PASSWORD || "console-admin-demo";
}

export function viewerPassword(env = process.env) {
  return env.BRAINSEC_MQTT_VIEWER_PASSWORD || "viewer-operator-demo";
}

export function attackerPassword(env = process.env) {
  return env.BRAINSEC_MQTT_ATTACKER_PASSWORD || "attacker-probe-demo";
}

function loadOptionalFile(path) {
  if (!path) return undefined;
  const resolved = resolve(path);
  return existsSync(resolved) ? readFileSync(resolved) : undefined;
}

function pickDefined(...values) {
  for (const value of values) {
    if (value !== undefined && value !== null && value !== "") return value;
  }
  return undefined;
}

function isIpAddress(value) {
  // Simple check: IPv4 dotted decimal or bracketed IPv6
  return /^[\d.]+$/.test(value) || value.startsWith("[");
}

function toBoolean(value, defaultValue) {
  if (value === undefined || value === null || value === "") return defaultValue;
  return ["1", "true", "yes", "on"].includes(String(value).toLowerCase());
}
