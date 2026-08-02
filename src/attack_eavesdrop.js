import mqtt from "mqtt";
import { buildMqttClientConfig, viewerPassword } from "./mqtt_client_config.js";
import { writeExperimentJson } from "./experiment_audit.js";

const args = parseArgs(process.argv.slice(2));
const mode = args.mode || "plain";
const durationMs = Math.max(2000, Math.min(20000, Number(args.duration || 8000)));
const brokerUrl = mode === "plain" ? "mqtt://127.0.0.1:18830" : "mqtts://127.0.0.1:18883";
const topicPrefix = process.env.BRAINSEC_MQTT_TOPIC_PREFIX || "sunway/fleet";

ensureLocalOnly(brokerUrl);

const { options } = buildMqttClientConfig(process.env, {
  brokerUrl,
  clientId: `BrainSecEavesdrop_${Math.random().toString(16).slice(2, 8)}`,
  username: "viewer_operator",
  password: viewerPassword(process.env)
});
const client = mqtt.connect(brokerUrl, options);

const captured = [];
let subscribeOk = false;

client.on("connect", () => {
  console.log(`[Attack:eavesdrop] Connected to ${brokerUrl} as viewer_operator`);
  client.subscribe([
    `${topicPrefix}/+/telemetry`,
    `${topicPrefix}/+/status`,
    `${topicPrefix}/+/event`
  ], { qos: 0 }, (error) => {
    subscribeOk = !error;
    if (error) console.error("[Attack:eavesdrop] Subscribe failed:", error.message);
  });
});

client.on("message", (topic, payloadBuffer) => {
  const sample = {
    topic,
    payload_preview: payloadBuffer.toString("utf8").slice(0, 240)
  };
  captured.push(sample);
  if (captured.length <= 3) {
    console.log(`[Attack:eavesdrop] ${topic} => ${sample.payload_preview}`);
  }
});

client.on("error", (error) => {
  console.error("[Attack:eavesdrop] MQTT error:", error.message);
});

setTimeout(() => {
  const result = {
    script: "attack_eavesdrop",
    mode,
    broker_url: brokerUrl,
    subscribe_ok: subscribeOk,
    captured_message_count: captured.length,
    captured_samples: captured.slice(0, 5),
    note: mode === "plain"
      ? "This local-only demo shows that messages are readable JSON over the insecure MQTT listener."
      : "TLS mode requires decryption by an authenticated client. Passive plaintext inspection is no longer demonstrated on the insecure listener."
  };
  const path = writeExperimentJson(`eavesdrop-${mode}-${Date.now()}.json`, result);
  console.log(`[Attack:eavesdrop] Captured ${captured.length} messages`);
  console.log(`[Attack:eavesdrop] Wrote ${path}`);
  client.end(true, () => process.exit(0));
}, durationMs);

function ensureLocalOnly(urlText) {
  const url = new URL(urlText);
  if (!["127.0.0.1", "localhost"].includes(url.hostname)) {
    throw new Error(`Refusing to run eavesdrop demo against non-local broker host ${url.hostname}`);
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
