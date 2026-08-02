import { existsSync, mkdirSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const appRoot = resolve(here, "..", "..");

export const appName =
  process.env.BRAINSEC_APP_NAME ||
  "Sunway University Autonomous Cleaning Vehicle Monitoring System";

export const dataDir = resolve(
  process.env.BRAINSEC_DATA_DIR || resolve(appRoot, "data_demo"),
);

export const port = Number(
  process.env.BRAINSEC_PORT || process.env.BRAINSTORM_PORT || 18080,
);

export const host =
  process.env.BRAINSEC_HOST || process.env.BRAINSTORM_HOST || "127.0.0.1";

export const sessionCookieName =
  process.env.BRAINSEC_SESSION_COOKIE || "brainsec_session";

export const topicPrefix =
  process.env.BRAINSEC_MQTT_TOPIC_PREFIX || "sunway/fleet";

// Data file paths
export const nodesPath = resolve(dataDir, "nodes.json");
export const tasksPath = resolve(dataDir, "tasks.json");
export const telemetryPath = resolve(dataDir, "telemetry.json");
export const commandsPath = resolve(dataDir, "commands.json");
export const dataRecordsPath = resolve(dataDir, "data_records.json");
export const contextsPath = resolve(dataDir, "contexts.json");
export const usersPath = resolve(dataDir, "users.json");
export const sessionsPath = resolve(dataDir, "sessions.json");

export const robotsPath = resolve(appRoot, "bev_simulator", "data", "robots.json");
export const usersCsvPath = resolve(appRoot, "User_list.csv");
export const softwareVersionsCsvPath = resolve(appRoot, "SoftwareVersion_list.csv");
export const mapOsmPath = resolve(appRoot, "map.osm");

// Ensure data directory exists
mkdirSync(dataDir, { recursive: true });

export { appRoot };
