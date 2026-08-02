import mqtt from "mqtt";
import { buildMqttClientConfig, attackerPassword, viewerPassword } from "./mqtt_client_config.js";
import { appendCommandAuditRecord, writeExperimentJson } from "./experiment_audit.js";

const args = parseArgs(process.argv.slice(2));
const mode = args.mode || "tls";
const attackAs = args.as || "attacker";
const vehicleId = args.vehicle || "SWU-ACV-001";
const attemptType = args.type || "power";
const brokerUrl = mode === "plain" ? "mqtt://127.0.0.1:18830" : "mqtts://127.0.0.1:18883";
const targetTopic = resolveTargetTopic(attemptType, vehicleId);
const commandId = `spoof_${Date.now()}`;
const credentials = resolveCredentials(attackAs);
const payload = buildPayload(attemptType, vehicleId, commandId);
const startedAt = Date.now();

ensureLocalOnly(brokerUrl);

const isInvalidUser = attackAs === "invalid";
const { options } = buildMqttClientConfig(process.env, {
  brokerUrl,
  clientId: `BrainSecSpoof_${attackAs}_${Math.random().toString(16).slice(2, 8)}`,
  username: credentials.username,
  password: credentials.password,
  // Don't auto-reconnect for invalid users — one failure is enough
  ...(isInvalidUser ? { reconnectPeriod: 0, connectTimeout: 5000 } : {})
});
const client = mqtt.connect(brokerUrl, options);

let finalStatus = "unknown";
let finalError = "";
let messageEchoed = false;
let finished = false;

client.on("connect", () => {
  console.log(`[Attack:spoof] Connected as ${credentials.username} to ${brokerUrl}`);

  // Subscribe to the target topic to detect if the broker actually delivers our spoofed message
  client.subscribe(targetTopic, { qos: 0 }, (subError) => {
    if (subError) {
      finalStatus = "subscribe_denied";
      finalError = subError.message;
      finish();
      return;
    }
    // Now publish — if ACL blocks it, we won't see the echo
    client.publish(targetTopic, JSON.stringify(payload), { qos: 1 }, (pubError) => {
      if (pubError) {
        finalStatus = "publish_denied";
        finalError = pubError.message;
        finish();
        return;
      }
      console.log(`[Attack:spoof] Publish attempted to ${targetTopic}, waiting for echo...`);
      // Wait up to 2 seconds to see if our message echoes back
      setTimeout(() => {
        if (!finalStatus || finalStatus === "unknown") {
          finalStatus = messageEchoed ? "publish_confirmed_delivered" : "publish_blocked_by_acl";
        }
        finish();
      }, 2000);
    });
  });
});

client.on("message", (topic) => {
  if (topic === targetTopic) {
    messageEchoed = true;
    console.log("[Attack:spoof] Message echoed by broker — ACL allowed publication");
  }
});

client.on("error", (error) => {
  if (!finalStatus || finalStatus === "unknown") finalStatus = "connection_or_protocol_error";
  finalError = error.message;
  // For invalid users, stop immediately on error — don't keep reconnecting
  if (isInvalidUser) finish();
});

client.on("close", () => {
  if (!finalStatus || finalStatus === "unknown") finalStatus = "connection_closed_by_broker";
  if (isInvalidUser) finish();
});

function finish() {
  if (finished) return;
  finished = true;
  const result = {
    script: "attack_spoof",
    mode,
    attack_as: attackAs,
    username: credentials.username,
    target_topic: targetTopic,
    target_vehicle_id: vehicleId,
    attempt_type: attemptType,
    command_id: commandId,
    result: finalStatus,
    error: finalError || null,
    elapsed_ms: Date.now() - startedAt
  };
  appendCommandAuditRecord({ ...result, unauthorized: true });
  const path = writeExperimentJson(`spoof-${Date.now()}.json`, result);
  console.log(`[Attack:spoof] Result: ${finalStatus}${finalError ? ` (${finalError})` : ""}`);
  console.log(`[Attack:spoof] Wrote ${path}`);
  client.end(true, () => process.exit(finalStatus.includes("denied") || finalStatus.includes("blocked") || finalStatus.includes("closed") || finalStatus.includes("error") ? 0 : 1));
}

function resolveTargetTopic(type, vehicle) {
  const prefix = process.env.BRAINSEC_MQTT_TOPIC_PREFIX || "sunway/fleet";
  if (type === "navigation") return `${prefix}/${vehicle}/cmd/task/navigation`;
  if (type === "control") return `${prefix}/${vehicle}/cmd/control`;
  return `${prefix}/${vehicle}/cmd/power`;
}

function buildPayload(type, vehicle, issuedCommandId) {
  if (type === "navigation") {
    return {
      vehicle_id: vehicle,
      type: "navigation",
      task_id: `spoof_task_${Date.now()}`,
      issued_at: new Date().toISOString(),
      destination: { lat: 3.0675, lon: 101.6045 },
      route_points: [
        { lat: 3.0672, lon: 101.6038 },
        { lat: 3.0675, lon: 101.6045 }
      ]
    };
  }
  if (type === "control") {
    return {
      vehicle_id: vehicle,
      type: "control",
      command_id: issuedCommandId,
      throttle: 1,
      steer: 0
    };
  }
  return {
    vehicle_id: vehicle,
    type: "power",
    command_id: issuedCommandId,
    power: "off",
    issued_at: new Date().toISOString()
  };
}

function resolveCredentials(identity) {
  if (identity === "viewer") {
    return { username: "viewer_operator", password: viewerPassword(process.env) };
  }
  if (identity === "invalid") {
    return { username: "intruder_invalid", password: "wrong-password-demo" };
  }
  return { username: "attacker_probe", password: attackerPassword(process.env) };
}

function ensureLocalOnly(urlText) {
  const url = new URL(urlText);
  if (!["127.0.0.1", "localhost"].includes(url.hostname)) {
    throw new Error(`Refusing to run spoof attack against non-local broker host ${url.hostname}`);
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
