import { execFile } from "node:child_process";
import { promisify } from "node:util";
import mqtt from "mqtt";
import { buildMqttClientConfig, viewerPassword } from "./mqtt_client_config.js";
import { commandAuditPath, loadJsonLines, writeExperimentJson } from "./experiment_audit.js";

const execFileAsync = promisify(execFile);
const args = parseArgs(process.argv.slice(2));
const durationMs = Math.max(5000, Math.min(120000, Number(args.duration || 30000)));
const brokerUrl = args.mode === "plain" ? "mqtt://127.0.0.1:18830" : "mqtts://127.0.0.1:18883";
const topicPrefix = process.env.BRAINSEC_MQTT_TOPIC_PREFIX || "sunway/fleet";
const startedAt = Date.now();
const startedIso = new Date(startedAt).toISOString();
const startedAudits = loadJsonLines(commandAuditPath).length;
const telemetryStats = new Map();
const eventStats = {
  control_applied: new Map(),
  control_rejected: new Map(),
  power_changed: new Map(),
  task_received: new Map(),
  task_completed: new Map(),
  task_failed: new Map()
};
const mqttDelays = [];
const brokerSamples = [];

ensureLocalOnly(brokerUrl);

const { options } = buildMqttClientConfig(process.env, {
  brokerUrl,
  clientId: `BrainSecMetrics_${Math.random().toString(16).slice(2, 8)}`,
  username: "viewer_operator",
  password: viewerPassword(process.env)
});
const client = mqtt.connect(brokerUrl, options);

client.on("connect", () => {
  client.subscribe([
    `${topicPrefix}/+/telemetry`,
    `${topicPrefix}/+/status`,
    `${topicPrefix}/+/event`
  ], { qos: 0 });
});

client.on("message", (topic, payloadBuffer) => {
  let payload = {};
  try {
    payload = JSON.parse(payloadBuffer.toString("utf8"));
  } catch {
    return;
  }
  const receivedAt = Date.now();
  if (payload.timestamp) {
    const delayMs = receivedAt - Date.parse(payload.timestamp);
    if (Number.isFinite(delayMs) && delayMs >= 0) mqttDelays.push(delayMs);
  }
  const vehicleId = payload.vehicle_id || payload.node_id || extractVehicleId(topic);
  if (!vehicleId) return;

  if (topic.endsWith("/telemetry")) {
    const stat = telemetryStats.get(vehicleId) || { count: 0, received: [] };
    stat.count += 1;
    stat.received.push(receivedAt);
    if (stat.received.length > 100) stat.received.shift();
    telemetryStats.set(vehicleId, stat);
    return;
  }

  if (!topic.endsWith("/event")) return;
  const eventType = payload.event_type;
  if (eventType === "vehicle.control.applied" && payload.command_id) eventStats.control_applied.set(payload.command_id, payload);
  if (eventType === "vehicle.control.rejected" && payload.command_id) eventStats.control_rejected.set(payload.command_id, payload);
  if (eventType === "vehicle.power.changed" && payload.command_id) eventStats.power_changed.set(payload.command_id, payload);
  if (eventType === "task.received" && payload.task_id) eventStats.task_received.set(payload.task_id, payload);
  if (eventType === "task.completed" && payload.task_id) eventStats.task_completed.set(payload.task_id, payload);
  if (eventType === "task.failed" && payload.task_id) eventStats.task_failed.set(payload.task_id, payload);
});

const sampleTimer = setInterval(async () => {
  const sample = await readBrokerSample();
  if (sample) brokerSamples.push(sample);
}, 1000);

setTimeout(async () => {
  clearInterval(sampleTimer);
  const auditRecords = loadJsonLines(commandAuditPath).slice(startedAudits);
  const result = buildSummary(auditRecords);
  const path = writeExperimentJson(`metrics-${Date.now()}.json`, result);
  console.log(JSON.stringify(result, null, 2));
  console.log(`Metrics written to ${path}`);
  client.end(true, () => process.exit(0));
}, durationMs);

function buildSummary(auditRecords) {
  const authorized = auditRecords.filter((item) => !item.unauthorized && item.result === "published");
  const unauthorized = auditRecords.filter((item) => item.unauthorized);
  const successfulAuthorized = authorized.filter((item) => {
    if (item.attempt_type === "control") return eventStats.control_applied.has(item.command_id);
    if (item.attempt_type === "power") return eventStats.power_changed.has(item.command_id);
    if (item.attempt_type === "navigation_task") return eventStats.task_received.has(item.task_id) || eventStats.task_completed.has(item.task_id);
    return false;
  });
  const blockedUnauthorized = unauthorized.filter((item) => ["publish_denied", "publish_blocked_by_acl", "subscribe_denied", "connection_closed_by_broker", "connection_or_protocol_error", "publish_failed"].includes(item.result));

  const vehicleUpdateFrequency = Object.fromEntries(Array.from(telemetryStats.entries()).map(([vehicleId, stat]) => {
    const seconds = Math.max(1, durationMs / 1000);
    return [vehicleId, Number((stat.count / seconds).toFixed(2))];
  }));

  return {
    generated_at: new Date().toISOString(),
    collection_started_at: startedIso,
    duration_ms: durationMs,
    broker_url: brokerUrl,
    authorized_command_attempts: authorized.length,
    authorized_command_success_count: successfulAuthorized.length,
    command_success_rate: ratio(successfulAuthorized.length, authorized.length),
    unauthorized_attempts: unauthorized.length,
    unauthorized_blocked_count: blockedUnauthorized.length,
    illegal_command_block_rate: ratio(blockedUnauthorized.length, unauthorized.length),
    average_message_delay_ms: average(mqttDelays),
    max_message_delay_ms: max(mqttDelays),
    vehicle_status_update_hz: vehicleUpdateFrequency,
    broker_cpu_avg_pct: average(brokerSamples.map((item) => item.cpu_pct)),
    broker_cpu_max_pct: max(brokerSamples.map((item) => item.cpu_pct)),
    broker_memory_avg_mb: average(brokerSamples.map((item) => item.memory_mb)),
    broker_memory_max_mb: max(brokerSamples.map((item) => item.memory_mb)),
    broker_samples
      : brokerSamples
  };
}

async function readBrokerSample() {
  try {
    const { stdout: pidStdout } = await execFileAsync("pgrep", ["-n", "-f", "mosquitto.*broker/config/mosquitto.conf"]);
    const pid = String(pidStdout || "").trim();
    if (!pid) return null;
    const { stdout } = await execFileAsync("ps", ["-p", pid, "-o", "%cpu=,rss="]);
    const [cpuText = "0", rssText = "0"] = String(stdout || "").trim().split(/\s+/);
    return {
      at: new Date().toISOString(),
      pid: Number(pid),
      cpu_pct: Number(cpuText),
      memory_mb: Number(rssText) / 1024
    };
  } catch {
    return null;
  }
}

function extractVehicleId(topic) {
  const parts = topic.split("/");
  return parts.length >= 3 ? parts[2] : "";
}

function average(values) {
  const valid = values.filter((value) => Number.isFinite(value));
  if (!valid.length) return 0;
  return Number((valid.reduce((sum, value) => sum + value, 0) / valid.length).toFixed(2));
}

function max(values) {
  const valid = values.filter((value) => Number.isFinite(value));
  if (!valid.length) return 0;
  return Number(Math.max(...valid).toFixed(2));
}

function ratio(numerator, denominator) {
  if (!denominator) return 0;
  return Number((numerator / denominator).toFixed(4));
}

function ensureLocalOnly(urlText) {
  const url = new URL(urlText);
  if (!["127.0.0.1", "localhost"].includes(url.hostname)) {
    throw new Error(`Refusing to collect metrics from non-local broker host ${url.hostname}`);
  }
}

function parseArgs(argv) {
  const parsed = {};
  for (let index = 0; index < argv.length; index += 1) {
    const item = argv[index];
    if (!item.startsWith("--")) continue;
    const [key, inlineValue] = item.slice(2).split("=");
    parsed[key] = inlineValue !== undefined ? inlineValue : argv[index + 1];
    if (inlineValue === undefined) index += 1;
  }
  return parsed;
}
