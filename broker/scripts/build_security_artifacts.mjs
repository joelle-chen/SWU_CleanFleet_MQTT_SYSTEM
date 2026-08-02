import { chmodSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { attackerPassword, consolePassword, vehiclePasswordForId, viewerPassword } from "../../src/mqtt_client_config.js";

const here = dirname(fileURLToPath(import.meta.url));
const brokerRoot = resolve(here, "..");
const appRoot = resolve(brokerRoot, "..");
const aclPath = resolve(brokerRoot, "acl", "sunway_demo.acl");
const securityDir = resolve(brokerRoot, "security");
const usersManifestPath = resolve(securityDir, "users.generated.json");
const passwordExamplePath = resolve(securityDir, "password_file.example");

mkdirSync(securityDir, { recursive: true });

const topicPrefix = process.env.BRAINSEC_MQTT_TOPIC_PREFIX || "sunway/fleet";
const nodes = loadNodes();
const vehicleIds = nodes.map((node) => node.node_id).filter(Boolean);
const users = [
  { username: "console_admin", password: consolePassword(process.env), role: "console_admin" },
  { username: "viewer_operator", password: viewerPassword(process.env), role: "viewer_operator" },
  { username: "attacker_probe", password: attackerPassword(process.env), role: "attacker_probe" },
  ...vehicleIds.map((vehicleId) => ({
    username: vehicleId,
    password: vehiclePasswordForId(vehicleId, process.env),
    role: "vehicle",
    vehicle_id: vehicleId
  }))
];

writeFileSync(usersManifestPath, JSON.stringify({
  generated_at: new Date().toISOString(),
  topic_prefix: topicPrefix,
  users
}, null, 2));

writeFileSync(aclPath, buildAcl(topicPrefix, vehicleIds));
writeFileSync(passwordExamplePath, buildPasswordExample(users));
chmodSync(aclPath, 0o700);

console.log(`Generated ${aclPath}`);
console.log(`Generated ${usersManifestPath}`);
console.log(`Generated ${passwordExamplePath}`);

function loadNodes() {
  const nodesJsonPath = resolve(appRoot, "data_demo", "nodes.json");
  if (existsSync(nodesJsonPath)) {
    return JSON.parse(readFileSync(nodesJsonPath, "utf8"));
  }

  const robotsPath = resolve(appRoot, "bev_simulator", "data", "robots.json");
  if (!existsSync(robotsPath)) return [];
  const robots = JSON.parse(readFileSync(robotsPath, "utf8"));
  return robots
    .filter((robot) => robot?.vin)
    .map((robot) => ({
      node_id: String(robot.vin).trim()
    }));
}

function buildAcl(prefix, vehicleIds) {
  const lines = [
    "# Auto-generated Sunway University demo ACL",
    "# Rebuild with: node broker/scripts/build_security_artifacts.mjs",
    "",
    "user console_admin",
    `topic read ${prefix}/+/telemetry`,
    `topic read ${prefix}/+/status`,
    `topic read ${prefix}/+/event`,
    `topic write ${prefix}/+/cmd/#`,
    "",
    "user viewer_operator",
    `topic read ${prefix}/+/telemetry`,
    `topic read ${prefix}/+/status`,
    `topic read ${prefix}/+/event`,
    "",
    "user attacker_probe",
    "# No topic permissions on purpose: used for blocked publish demonstrations",
    ""
  ];

  for (const vehicleId of vehicleIds) {
    lines.push(
      `user ${vehicleId}`,
      `topic read ${prefix}/${vehicleId}/cmd/#`,
      `topic write ${prefix}/${vehicleId}/telemetry`,
      `topic write ${prefix}/${vehicleId}/status`,
      `topic write ${prefix}/${vehicleId}/event`,
      ""
    );
  }

  return `${lines.join("\n").trim()}\n`;
}

function buildPasswordExample(users) {
  const lines = [
    "# Auto-generated credential hints for the Sunway demo",
    "# Real Mosquitto password hashes are created by:",
    "#   ./scripts/create_password_file.sh",
    ""
  ];
  for (const user of users) {
    lines.push(`# ${user.username} (${user.role}) => ${user.password}`);
  }
  lines.push("");
  return lines.join("\n");
}
