import crypto from "node:crypto";
import { existsSync } from "node:fs";
import {
  nodesPath,
  tasksPath,
  telemetryPath,
  commandsPath,
  dataRecordsPath,
  contextsPath,
  usersPath,
  sessionsPath,
  robotsPath,
  usersCsvPath,
  appRoot,
} from "./config.js";
import {
  loadJson,
  saveJson,
  loadCsvRecords,
  hashPassword,
  now,
} from "./helpers.js";

// ── In-memory state ───────────────────────────────────────────────────────

export const state = {
  nodes: [],
  tasks: [],
  telemetry: {},
  commands: {},
  dataRecords: [],
  contexts: [],
  users: [],
  sessions: {},
  streams: new Set(),
};

// ── Initialise state from disk ────────────────────────────────────────────

export function initState() {
  state.nodes = loadNodes();
  state.tasks = loadJson(tasksPath, []);
  state.telemetry = loadJson(telemetryPath, {});
  state.commands = loadJson(commandsPath, {});
  state.dataRecords = loadJson(dataRecordsPath, []);
  state.contexts = loadJson(contextsPath, []);
  state.users = loadUsers();
  state.sessions = loadJson(sessionsPath, {});
}

// ── Node loading ──────────────────────────────────────────────────────────

function loadNodes() {
  if (existsSync(nodesPath)) return loadJson(nodesPath, []);

  const robots = loadJson(robotsPath, []);
  const nodes = robots.map((robot) => ({
    node_id: robot.vin,
    password_hash: hashPassword(String(robot.password || "123456")),
    assembly: robot.assembly || "",
    customer: robot.customer || "",
    model: robot.model || "",
    capabilities: ["navigation", "coverage", "telemetry", "diskdata"],
    dimensions: {
      length_m: robot.lengthM || 1.6,
      width_m: robot.widthM || 1.2,
    },
    status: "active",
    created_at: now(),
    updated_at: now(),
  }));
  saveJson(nodesPath, nodes);
  return nodes;
}

// ── User loading ──────────────────────────────────────────────────────────

function loadUsers() {
  const csvUsers = loadUsersFromCsv();
  if (csvUsers.length) {
    saveJson(usersPath, csvUsers);
    return csvUsers;
  }
  if (existsSync(usersPath)) return loadJson(usersPath, []);
  const user = {
    user_id: "user_admin",
    username: process.env.BRAINSTORM_ADMIN_USER || "admin",
    display_name: "Administrator",
    role: "admin",
    status: "active",
    password_hash: hashPassword(
      process.env.BRAINSTORM_ADMIN_PASSWORD || "123456",
    ),
    created_at: now(),
    updated_at: now(),
    last_login_at: null,
  };
  saveJson(usersPath, [user]);
  return [user];
}

function loadUsersFromCsv() {
  const rows = loadCsvRecords(usersCsvPath);
  if (!rows.length) return [];

  const companyNodes = new Map();
  const demoNodes = existsSync(nodesPath)
    ? loadJson(nodesPath, [])
    : loadNodesFallback();
  for (const node of demoNodes) {
    if (!node.customer) continue;
    if (!companyNodes.has(node.customer))
      companyNodes.set(node.customer, []);
    companyNodes.get(node.customer).push(node.node_id);
  }
  const demoCompanies = Array.from(companyNodes.keys());
  const roleMap = { Root: "admin", Manager: "operator", Operator: "operator" };

  return rows
    .filter((row) => row.User)
    .map((row, index) => {
      const userType = row.Type || "Operator";
      const root = userType === "Root";
      const company = root
        ? ""
        : demoCompanies[index % demoCompanies.length] || "";
      const username = String(row.User).trim();
      return {
        user_id: `user_${String(index + 1).padStart(3, "0")}_${username.replace(/[^a-zA-Z0-9_.-]/g, "_")}`,
        username,
        display_name: row.Name || username,
        role: roleMap[userType] || "operator",
        user_type: userType,
        company,
        allowed_companies: root ? ["*"] : company ? [company] : [],
        allowed_node_ids: root
          ? ["*"]
          : (companyNodes.get(company) || []),
        status: "active",
        password_hash: hashPassword(String(row.Password || "123456")),
        created_at: now(),
        updated_at: now(),
        last_login_at: null,
      };
    });
}

function loadNodesFallback() {
  const robots = loadJson(robotsPath, []);
  return robots.map((robot) => ({
    node_id: robot.vin,
    customer: robot.customer || "",
  }));
}

// ── Software versions ─────────────────────────────────────────────────────

export function loadSoftwareVersions() {
  const rows = loadCsvRecords(
    `${appRoot}/SoftwareVersion_list.csv`,
  );
  return rows
    .map((row) => ({
      version:
        row.Version || row.version || row.SoftwareVersion || "",
      description: row.Description || row.description || "",
    }))
    .filter((row) => row.version);
}
