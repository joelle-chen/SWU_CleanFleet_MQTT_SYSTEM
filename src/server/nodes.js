import crypto from "node:crypto";
import { state } from "./state.js";
import { saveJson, now } from "./helpers.js";
import { nodesPath, commandsPath, tasksPath } from "./config.js";

// ── Node lookup ───────────────────────────────────────────────────────────

export function findNode(nodeId) {
  return state.nodes.find((node) => node.node_id === nodeId);
}

// ── Access control ────────────────────────────────────────────────────────

export function canAccessAllNodes(user) {
  return (
    user &&
    (user.role === "admin" ||
      user.user_type === "Root" ||
      (user.allowed_node_ids || []).includes("*"))
  );
}

export function canAccessNode(user, nodeId) {
  if (!user) return false;
  if (canAccessAllNodes(user)) return true;
  return (user.allowed_node_ids || []).includes(nodeId);
}

export function visibleNodes(user) {
  return canAccessAllNodes(user)
    ? state.nodes
    : state.nodes.filter((node) =>
        canAccessNode(user, node.node_id),
      );
}

// ── Node enrichment ──────────────────────────────────────────────────────

export function enrichNode(node) {
  const telemetry = state.telemetry[node.node_id] || {};
  const ageMs = telemetry.last_seen_at
    ? Date.now() - Date.parse(telemetry.last_seen_at)
    : Infinity;
  const currentTask = state.tasks.find(
    (task) =>
      task.assigned_node_id === node.node_id &&
      !["Completed", "Canceled", "Failed"].includes(task.status),
  );
  return {
    ...node,
    online: ageMs < 10000,
    telemetry,
    task: currentTask || null,
  };
}

// ── Vehicle route-control validation ──────────────────────────────────────

export function validateRouteControl(node, throttle, steer) {
  const enriched = enrichNode(node);

  if (!enriched.online) {
    return {
      status: 409,
      error: "vehicle_offline",
      message: `Vehicle ${node.node_id} is offline. Power it on before sending MQTT remote control.`,
    };
  }

  if (Math.abs(throttle) < 0.01 && Math.abs(steer) < 0.01) {
    return null; // stop command is always valid
  }

  if (Math.abs(throttle) > 1.01 || Math.abs(steer) > 1.01) {
    return {
      status: 400,
      error: "invalid_remote_control_range",
      message:
        "Remote control values must stay within the [-1, 1] range.",
    };
  }

  return null;
}

// ── Commands ──────────────────────────────────────────────────────────────

export function appendCommand(nodeId, type, payload) {
  const command = {
    command_id: `cmd_${Date.now()}_${crypto.randomBytes(3).toString("hex")}`,
    node_id: nodeId,
    type,
    payload,
    created_at: now(),
    consumed_at: null,
  };
  state.commands[nodeId] = state.commands[nodeId] || [];
  state.commands[nodeId].push(command);
  state.commands[nodeId] = state.commands[nodeId].slice(-100);
  saveJson(commandsPath, state.commands);
  publishFleet();
  return command;
}

// ── Data records ──────────────────────────────────────────────────────────

export function buildDataRecords() {
  const generated = Object.values(state.telemetry).map((t) => ({
    record_id: `telemetry_${t.node_id}`,
    node_id: t.node_id,
    type: "telemetry",
    map_version: t.map_version || "",
    size_bytes: JSON.stringify(t).length,
    updated_at: t.last_seen_at || "",
    status: "hot",
  }));
  return [...generated, ...state.dataRecords];
}

// ── Fleet SSE broadcast ───────────────────────────────────────────────────

export function publishFleet() {
  for (const stream of state.streams) {
    const user = state.users.find(
      (item) => item.user_id === stream.user_id,
    );
    if (!user) continue;
    const payload = JSON.stringify(visibleNodes(user).map(enrichNode));
    stream.res.write(`event: fleet\ndata: ${payload}\n\n`);
  }
}

// ── SSE stream ────────────────────────────────────────────────────────────

export function openFleetStream(req, res, user) {
  res.writeHead(200, {
    "access-control-allow-origin": "*",
    "access-control-allow-methods": "GET,POST,DELETE,OPTIONS",
    "access-control-allow-headers": "content-type",
    "content-type": "text/event-stream; charset=utf-8",
    "cache-control": "no-cache",
    connection: "keep-alive",
  });
  const stream = { res, user_id: user.user_id };
  state.streams.add(stream);
  res.write(
    `event: fleet\ndata: ${JSON.stringify(visibleNodes(user).map(enrichNode))}\n\n`,
  );
  req.on("close", () => state.streams.delete(stream));
}
