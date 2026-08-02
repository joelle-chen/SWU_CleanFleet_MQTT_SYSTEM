import crypto from "node:crypto";
import { state } from "./state.js";
import {
  sendOptions,
  sendJson,
  sendHtml,
  redirect,
  sendFile,
  readJson,
} from "./http_helpers.js";
import { now, saveJson, hashPassword, verifyPassword } from "./helpers.js";
import {
  getCurrentUser,
  createSession,
  destroySession,
  sessionCookie,
  clearSessionCookie,
  publicUser,
} from "./auth.js";
import {
  findNode,
  canAccessNode,
  visibleNodes,
  enrichNode,
  validateRouteControl,
  appendCommand,
  buildDataRecords,
  openFleetStream,
  publishFleet,
} from "./nodes.js";
import {
  findTask,
  filterTasksForUser,
  filterRecordsForUser,
  scheduleNode,
  updateTask,
  normalizeStatus,
  generateCommandId,
  generateTaskId,
  generateContextId,
} from "./tasks.js";
import { loadSoftwareVersions } from "./state.js";
import {
  usersPath,
  nodesPath,
  tasksPath,
  telemetryPath,
  contextsPath,
  commandsPath,
  mapOsmPath,
  appName,
  topicPrefix as mqttTopicPrefix,
} from "./config.js";
import { loginHtml } from "./views/login.js";
import { dashboardShellHtml } from "./views/dashboard.js";

// ── Injected dependencies ─────────────────────────────────────────────────

let _mqttService = null;
export function setMqttService(svc) {
  _mqttService = svc;
}

function mqtt() {
  return _mqttService;
}

let _appendCommandAuditRecord = null;
export function setAuditRecorder(fn) {
  _appendCommandAuditRecord = fn;
}

function auditRecord(entry) {
  if (_appendCommandAuditRecord) {
    _appendCommandAuditRecord(entry);
  }
}

// ── Topic helpers ─────────────────────────────────────────────────────────

const topicPrefix = mqttTopicPrefix;

function topicFor(nodeId, suffix) {
  return `${topicPrefix}/${nodeId}/${suffix}`;
}

// ── Main router ───────────────────────────────────────────────────────────

export async function route(req, res) {
  try {
    const url = new URL(req.url, `http://${req.headers.host}`);
    const path = decodeURIComponent(url.pathname);
    const currentUser = getCurrentUser(req);

    // OPTIONS
    if (req.method === "OPTIONS") return sendOptions(res);

    // ── Auth pages ──────────────────────────────────────────────────
    if (req.method === "GET" && path === "/login") {
      if (currentUser) return redirect(res, "/");
      return sendHtml(res, loginHtml());
    }

    if (req.method === "GET" && path === "/") {
      if (!currentUser) return redirect(res, "/login");
      return sendHtml(res, dashboardShellHtml());
    }

    // ── Auth API ────────────────────────────────────────────────────
    if (req.method === "POST" && path === "/api/login") {
      return handleLogin(req, res);
    }

    if (req.method === "POST" && path === "/api/logout") {
      destroySession(req);
      return sendJson(res, 200, { ok: true }, {
        "set-cookie": clearSessionCookie(),
      });
    }

    // ── Static assets ───────────────────────────────────────────────
    if (req.method === "GET" && path === "/assets/map.osm") {
      return sendFile(res, mapOsmPath, "application/xml; charset=utf-8");
    }

    // ── Health ──────────────────────────────────────────────────────
    if (req.method === "GET" && path === "/health") {
      return sendJson(res, 200, {
        ok: true,
        service: appName,
        nodes: state.nodes.length,
        tasks: state.tasks.length,
      });
    }

    // ── MQTT topics ─────────────────────────────────────────────────
    if (req.method === "GET" && path === "/api/mqtt-topics") {
      if (!currentUser)
        return sendJson(res, 401, { error: "login_required" });
      return sendJson(res, 200, {
        topic_prefix: topicPrefix,
        vehicle_topics: {
          telemetry: `${topicPrefix}/{vehicle_id}/telemetry`,
          status: `${topicPrefix}/{vehicle_id}/status`,
          event: `${topicPrefix}/{vehicle_id}/event`,
          power_command: `${topicPrefix}/{vehicle_id}/cmd/power`,
          navigation_command: `${topicPrefix}/{vehicle_id}/cmd/task/navigation`,
          remote_control_command: `${topicPrefix}/{vehicle_id}/cmd/control`,
        },
      });
    }

    // ── Current user ────────────────────────────────────────────────
    if (req.method === "GET" && path === "/api/me") {
      if (!currentUser)
        return sendJson(res, 401, { error: "login_required" });
      return sendJson(res, 200, publicUser(currentUser));
    }

    // ── Users ───────────────────────────────────────────────────────
    if (req.method === "GET" && path === "/api/users") {
      if (!currentUser)
        return sendJson(res, 401, { error: "login_required" });
      return sendJson(res, 200, state.users.map(publicUser));
    }

    if (req.method === "POST" && path === "/api/users") {
      return handleCreateUser(req, res, currentUser);
    }

    // POST /api/users/:id
    const userMatch = path.match(/^\/api\/users\/([^/]+)$/);
    if (userMatch && req.method === "POST") {
      return handleUpdateUser(req, res, currentUser, userMatch[1]);
    }

    // ── Nodes collection ────────────────────────────────────────────
    if (req.method === "GET" && path === "/api/nodes") {
      if (!currentUser)
        return sendJson(res, 401, { error: "login_required" });
      return sendJson(
        res,
        200,
        visibleNodes(currentUser).map(enrichNode),
      );
    }

    // ── Node detail ─────────────────────────────────────────────────
    const nodeMatch = path.match(/^\/api\/nodes\/([^/]+)$/);
    if (req.method === "GET" && nodeMatch) {
      return handleGetNode(req, res, currentUser, nodeMatch[1]);
    }

    // ── Node reset password ─────────────────────────────────────────
    const resetMatch = path.match(
      /^\/api\/nodes\/([^/]+)\/reset-password$/,
    );
    if (req.method === "POST" && resetMatch) {
      return handleResetNodePassword(
        req,
        res,
        currentUser,
        resetMatch[1],
      );
    }

    // ── Node commands (agent-facing poll + console dispatch) ────────
    const commandMatch = path.match(
      /^\/api\/nodes\/([^/]+)\/commands$/,
    );
    if (commandMatch) {
      if (req.method === "GET")
        return handleAgentPollCommands(res, commandMatch[1]);
      if (req.method === "POST")
        return handleCreateCommand(
          req,
          res,
          currentUser,
          commandMatch[1],
        );
    }

    // ── Node power ──────────────────────────────────────────────────
    const powerMatch = path.match(/^\/api\/nodes\/([^/]+)\/power$/);
    if (powerMatch && req.method === "POST") {
      return handlePower(req, res, currentUser, powerMatch[1]);
    }

    // ── Node mode ───────────────────────────────────────────────────
    const modeMatch = path.match(/^\/api\/nodes\/([^/]+)\/mode$/);
    if (modeMatch && req.method === "POST") {
      return handleMode(req, res, currentUser, modeMatch[1]);
    }

    // ── Node remote control ─────────────────────────────────────────
    const controlMatch = path.match(
      /^\/api\/nodes\/([^/]+)\/control$/,
    );
    if (controlMatch && req.method === "POST") {
      return handleControl(req, res, currentUser, controlMatch[1]);
    }

    // ── Node OTA ────────────────────────────────────────────────────
    const otaMatch = path.match(/^\/api\/nodes\/([^/]+)\/ota$/);
    if (otaMatch && req.method === "POST") {
      return handleOta(req, res, currentUser, otaMatch[1]);
    }

    // ── Node RTK ────────────────────────────────────────────────────
    const rtkMatch = path.match(/^\/api\/nodes\/([^/]+)\/rtk$/);
    if (rtkMatch && req.method === "POST") {
      return handleRtk(req, res, currentUser, rtkMatch[1]);
    }

    // ── Software versions ───────────────────────────────────────────
    if (req.method === "GET" && path === "/api/software-versions") {
      if (!currentUser)
        return sendJson(res, 401, { error: "login_required" });
      return sendJson(res, 200, loadSoftwareVersions());
    }

    // ── Data records ────────────────────────────────────────────────
    if (req.method === "GET" && path === "/api/data") {
      if (!currentUser)
        return sendJson(res, 401, { error: "login_required" });
      return sendJson(
        res,
        200,
        filterRecordsForUser(buildDataRecords(), currentUser),
      );
    }

    // ── Contexts ────────────────────────────────────────────────────
    if (req.method === "GET" && path === "/api/contexts") {
      if (!currentUser)
        return sendJson(res, 401, { error: "login_required" });
      return sendJson(res, 200, state.contexts);
    }

    if (req.method === "POST" && path === "/api/contexts") {
      return handleCreateContext(req, res, currentUser);
    }

    // ── Tasks collection ────────────────────────────────────────────
    if (req.method === "GET" && path === "/api/tasks") {
      return handleListTasks(req, res, currentUser, url);
    }

    if (req.method === "POST" && path === "/api/tasks") {
      return handleCreateTask(req, res, currentUser);
    }

    // ── Task cancel ─────────────────────────────────────────────────
    const cancelMatch = path.match(
      /^\/api\/tasks\/([^/]+)\/cancel$/,
    );
    if (req.method === "POST" && cancelMatch) {
      return handleCancelTask(req, res, currentUser, cancelMatch[1]);
    }

    // ── Task events (agent-facing) ──────────────────────────────────
    const eventMatch = path.match(
      /^\/api\/tasks\/([^/]+)\/events$/,
    );
    if (req.method === "POST" && eventMatch) {
      return handleTaskEvent(req, res, eventMatch[1]);
    }

    // ── Telemetry ingest ────────────────────────────────────────────
    if (req.method === "POST" && path === "/api/telemetry") {
      return handleTelemetry(req, res);
    }

    // ── Fleet SSE stream ────────────────────────────────────────────
    if (req.method === "GET" && path === "/stream/fleet") {
      if (!currentUser)
        return sendJson(res, 401, { error: "login_required" });
      return openFleetStream(req, res, currentUser);
    }

    // ── 404 ─────────────────────────────────────────────────────────
    sendJson(res, 404, { error: "not_found" });
  } catch (error) {
    sendJson(res, 500, {
      error: "internal_error",
      message: error.message,
    });
  }
}

// ── Route handlers ────────────────────────────────────────────────────────

async function handleLogin(req, res) {
  const input = await readJson(req);
  const username = String(input.username || "").trim();
  const user = state.users.find(
    (item) =>
      item.username === username &&
      verifyPassword(input.password || "", item.password_hash),
  );
  if (
    !user ||
    user.status !== "active" ||
    !verifyPassword(input.password || "", user.password_hash)
  ) {
    return sendJson(res, 401, { error: "invalid_credentials" });
  }
  user.last_login_at = now();
  saveJson(usersPath, state.users);
  const sessionId = createSession(user);
  return sendJson(res, 200, publicUser(user), {
    "set-cookie": sessionCookie(sessionId),
  });
}

async function handleCreateUser(req, res, currentUser) {
  if (!currentUser)
    return sendJson(res, 401, { error: "login_required" });
  if (currentUser.role !== "admin")
    return sendJson(res, 403, { error: "admin_required" });

  const input = await readJson(req);
  const username = String(input.username || "").trim();
  if (!/^[a-zA-Z0-9_.-]{3,32}$/.test(username)) {
    return sendJson(res, 400, { error: "invalid_username" });
  }
  if (state.users.some((user) => user.username === username)) {
    return sendJson(res, 409, { error: "user_exists" });
  }

  const user = {
    user_id: `user_${Date.now()}_${crypto.randomBytes(3).toString("hex")}`,
    username,
    display_name: String(input.display_name || username).trim(),
    role: ["admin", "operator", "viewer"].includes(input.role)
      ? input.role
      : "operator",
    status: input.status === "disabled" ? "disabled" : "active",
    allowed_node_ids: Array.isArray(input.allowed_node_ids)
      ? input.allowed_node_ids
      : [],
    allowed_companies: Array.isArray(input.allowed_companies)
      ? input.allowed_companies
      : [],
    password_hash: hashPassword(String(input.password || "123456")),
    created_at: now(),
    updated_at: now(),
    last_login_at: null,
  };
  state.users.push(user);
  saveJson(usersPath, state.users);
  return sendJson(res, 201, publicUser(user));
}

async function handleUpdateUser(req, res, currentUser, userId) {
  if (!currentUser)
    return sendJson(res, 401, { error: "login_required" });
  if (
    currentUser.role !== "admin" &&
    currentUser.user_id !== userId
  ) {
    return sendJson(res, 403, { error: "admin_required" });
  }
  const user = state.users.find((item) => item.user_id === userId);
  if (!user)
    return sendJson(res, 404, { error: "user_not_found" });

  const input = await readJson(req);
  if (currentUser.role === "admin") {
    if (input.display_name !== undefined)
      user.display_name = String(
        input.display_name || user.username,
      ).trim();
    if (["admin", "operator", "viewer"].includes(input.role))
      user.role = input.role;
    if (["active", "disabled"].includes(input.status))
      user.status = input.status;
  }
  if (input.password)
    user.password_hash = hashPassword(String(input.password));
  user.updated_at = now();
  saveJson(usersPath, state.users);
  return sendJson(res, 200, publicUser(user));
}

function handleGetNode(req, res, currentUser, nodeId) {
  if (!currentUser)
    return sendJson(res, 401, { error: "login_required" });
  const node = findNode(nodeId);
  if (node && !canAccessNode(currentUser, node.node_id)) {
    return sendJson(res, 403, { error: "node_forbidden" });
  }
  return node
    ? sendJson(res, 200, enrichNode(node))
    : sendJson(res, 404, { error: "node_not_found" });
}

function handleResetNodePassword(req, res, currentUser, nodeId) {
  if (!currentUser)
    return sendJson(res, 401, { error: "login_required" });
  const node = findNode(nodeId);
  if (!node)
    return sendJson(res, 404, { error: "node_not_found" });
  if (!canAccessNode(currentUser, node.node_id)) {
    return sendJson(res, 403, { error: "node_forbidden" });
  }
  node.password_hash = hashPassword("123456");
  node.updated_at = now();
  saveJson(nodesPath, state.nodes);
  return sendJson(res, 200, {
    node_id: node.node_id,
    reset_to: "123456",
  });
}

// Agent-facing: poll pending commands
function handleAgentPollCommands(res, nodeId) {
  const node = findNode(nodeId);
  if (!node)
    return sendJson(res, 404, { error: "node_not_found" });
  const pending = (state.commands[node.node_id] || []).filter(
    (command) => !command.consumed_at,
  );
  pending.forEach((command) => {
    command.consumed_at = now();
  });
  saveJson(commandsPath, state.commands);
  return sendJson(res, 200, pending);
}

// Console-facing: create a command
async function handleCreateCommand(req, res, currentUser, nodeId) {
  if (!currentUser)
    return sendJson(res, 401, { error: "login_required" });
  const node = findNode(nodeId);
  if (!node)
    return sendJson(res, 404, { error: "node_not_found" });
  if (!canAccessNode(currentUser, node.node_id)) {
    return sendJson(res, 403, { error: "node_forbidden" });
  }
  const input = await readJson(req);
  const command = appendCommand(
    node.node_id,
    input.type || "custom",
    input.payload || {},
  );
  return sendJson(res, 201, command);
}

async function handlePower(req, res, currentUser, nodeId) {
  if (!currentUser)
    return sendJson(res, 401, { error: "login_required" });
  const node = findNode(nodeId);
  if (!node)
    return sendJson(res, 404, { error: "node_not_found" });
  if (!canAccessNode(currentUser, node.node_id)) {
    return sendJson(res, 403, { error: "node_forbidden" });
  }
  const input = await readJson(req);
  const powerState = input.power || input.state || "on";
  const commandId = generateCommandId();
  const mqttSvc = mqtt();
  const mqttPublish = mqttSvc
    ? mqttSvc.sendPowerCommand(node.node_id, powerState, { commandId })
    : null;
  const command = appendCommand(node.node_id, "power", {
    power: powerState,
    mqtt_topic:
      mqttPublish?.topic || topicFor(node.node_id, "cmd/power"),
    command_id: commandId,
  });
  auditRecord({
    actor: currentUser.username,
    channel: "console_http",
    username:
      process.env.BRAINSEC_MQTT_USERNAME || "console_admin",
    attempt_type: "power",
    target_node_id: node.node_id,
    command_id: commandId,
    power: powerState,
    result: mqttPublish ? "published" : "publish_skipped",
  });
  return sendJson(res, 201, {
    ...command,
    mqtt_publish: mqttPublish || null,
  });
}

async function handleMode(req, res, currentUser, nodeId) {
  if (!currentUser)
    return sendJson(res, 401, { error: "login_required" });
  const node = findNode(nodeId);
  if (!node)
    return sendJson(res, 404, { error: "node_not_found" });
  if (!canAccessNode(currentUser, node.node_id)) {
    return sendJson(res, 403, { error: "node_forbidden" });
  }
  const input = await readJson(req);
  const command = appendCommand(
    node.node_id,
    "mode",
    { mode: input.mode || "auto" },
  );
  return sendJson(res, 201, command);
}

async function handleControl(req, res, currentUser, nodeId) {
  if (!currentUser)
    return sendJson(res, 401, { error: "login_required" });
  const node = findNode(nodeId);
  if (!node)
    return sendJson(res, 404, { error: "node_not_found" });
  if (!canAccessNode(currentUser, node.node_id)) {
    return sendJson(res, 403, { error: "node_forbidden" });
  }

  const input = await readJson(req);
  const throttle = Number(input.throttle || 0);
  const steer = Number(input.steer || 0);

  const routeControlError = validateRouteControl(
    node,
    throttle,
    steer,
  );
  if (routeControlError) {
    return sendJson(
      res,
      routeControlError.status,
      routeControlError,
    );
  }

  const commandId = generateCommandId();
  const mqttSvc = mqtt();
  let mqttPublish = null;
  try {
    mqttPublish = mqttSvc
      ? await mqttSvc.sendRemoteControlCommand(
          node.node_id,
          { throttle, steer },
          { commandId },
        )
      : null;
  } catch (error) {
    const status = error.message.includes("MQTT is not connected")
      ? 503
      : 400;
    auditRecord({
      actor: currentUser.username,
      channel: "console_http",
      username:
        process.env.BRAINSEC_MQTT_USERNAME || "console_admin",
      attempt_type: "control",
      target_node_id: node.node_id,
      command_id: commandId,
      throttle,
      steer,
      result: "publish_failed",
      error: error.message,
    });
    return sendJson(res, status, {
      error: "remote_control_publish_failed",
      message: error.message,
    });
  }

  auditRecord({
    actor: currentUser.username,
    channel: "console_http",
    username:
      process.env.BRAINSEC_MQTT_USERNAME || "console_admin",
    attempt_type: "control",
    target_node_id: node.node_id,
    command_id: commandId,
    throttle,
    steer,
    result: "published",
  });

  const route = state.telemetry[node.node_id]?.route || {};
  return sendJson(res, 201, {
    command_id: commandId,
    node_id: node.node_id,
    type: "control",
    payload: { throttle, steer },
    created_at: now(),
    mqtt_publish: mqttPublish,
    route_control: {
      available: Boolean(route.available),
      distance_m: Number(route.distance_m || 0),
      total_m: Number(route.total_m || 0),
    },
  });
}

async function handleOta(req, res, currentUser, nodeId) {
  if (!currentUser)
    return sendJson(res, 401, { error: "login_required" });
  const node = findNode(nodeId);
  if (!node)
    return sendJson(res, 404, { error: "node_not_found" });
  if (!canAccessNode(currentUser, node.node_id)) {
    return sendJson(res, 403, { error: "node_forbidden" });
  }
  const input = await readJson(req);
  const version = String(input.version || "").trim();
  const versions = loadSoftwareVersions().map(
    (item) => item.version,
  );
  if (!version || !versions.includes(version)) {
    return sendJson(res, 400, {
      error: "invalid_software_version",
    });
  }
  node.target_software_version = version;
  node.updated_at = now();
  saveJson(nodesPath, state.nodes);
  const command = appendCommand(node.node_id, "ota", { version });
  return sendJson(res, 201, command);
}

async function handleRtk(req, res, currentUser, nodeId) {
  if (!currentUser)
    return sendJson(res, 401, { error: "login_required" });
  const node = findNode(nodeId);
  if (!node)
    return sendJson(res, 404, { error: "node_not_found" });
  if (!canAccessNode(currentUser, node.node_id)) {
    return sendJson(res, 403, { error: "node_forbidden" });
  }
  node.rtk_enabled = true;
  node.updated_at = now();
  saveJson(nodesPath, state.nodes);
  const command = appendCommand(node.node_id, "rtk", {
    enabled: true,
  });
  return sendJson(res, 201, command);
}

async function handleCreateContext(req, res, currentUser) {
  if (!currentUser)
    return sendJson(res, 401, { error: "login_required" });
  const input = await readJson(req);
  const context = {
    context_id: generateContextId(),
    name: input.name || "Untitled Context",
    type: input.type || "zone",
    geometry: input.geometry || null,
    description: input.description || "",
    created_at: now(),
  };
  state.contexts.unshift(context);
  saveJson(contextsPath, state.contexts);
  return sendJson(res, 201, context);
}

function handleListTasks(req, res, currentUser, url) {
  const nodeId = url.searchParams.get("node_id");
  const status = url.searchParams.get("status");
  if (!currentUser && !nodeId)
    return sendJson(res, 401, { error: "login_required" });

  let tasks = state.tasks;
  if (currentUser) tasks = filterTasksForUser(tasks, currentUser);
  if (nodeId)
    tasks = tasks.filter(
      (task) => task.assigned_node_id === nodeId,
    );
  if (status)
    tasks = tasks.filter((task) => task.status === status);
  return sendJson(res, 200, tasks);
}

async function handleCreateTask(req, res, currentUser) {
  if (!currentUser)
    return sendJson(res, 401, { error: "login_required" });

  const input = await readJson(req);
  const payload = input.payload || {};
  const assigned =
    input.node_id ||
    input.assigned_node_id ||
    scheduleNode(currentUser);

  if (!assigned || !findNode(assigned)) {
    return sendJson(res, 400, {
      error: "assignable_node_required",
    });
  }
  if (!canAccessNode(currentUser, assigned)) {
    return sendJson(res, 403, { error: "node_forbidden" });
  }

  const taskId = generateTaskId();
  const mqttSvc = mqtt();
  const navigationGeoPath =
    payload.navigation_geo_path ||
    payload.geojson_path ||
    input.navigation_geo_path ||
    input.geojson_path;
  const hasInlineRoute =
    Array.isArray(payload.route_points) &&
    payload.route_points.length >= 2;
  let mqttPublish = null;

  if (navigationGeoPath && mqttSvc) {
    try {
      mqttPublish = await mqttSvc.sendNavigationTaskFromGeoJsonFile(
        assigned,
        navigationGeoPath,
        { taskId },
      );
    } catch (error) {
      const status = error.message.includes("MQTT is not connected")
        ? 503
        : 400;
      auditRecord({
        actor: currentUser.username,
        channel: "console_http",
        username:
          process.env.BRAINSEC_MQTT_USERNAME || "console_admin",
        attempt_type: "navigation_task",
        target_node_id: assigned,
        task_id: taskId,
        result: "publish_failed",
        error: error.message,
      });
      return sendJson(res, status, {
        error: "navigation_task_publish_failed",
        message: error.message,
      });
    }
  } else if (
    (hasInlineRoute || payload.destination) &&
    mqttSvc
  ) {
    try {
      mqttPublish = await mqttSvc.sendNavigationTaskPayload(
        assigned,
        payload,
        { taskId },
      );
    } catch (error) {
      const status = error.message.includes("MQTT is not connected")
        ? 503
        : 400;
      auditRecord({
        actor: currentUser.username,
        channel: "console_http",
        username:
          process.env.BRAINSEC_MQTT_USERNAME || "console_admin",
        attempt_type: "navigation_task",
        target_node_id: assigned,
        task_id: taskId,
        result: "publish_failed",
        error: error.message,
      });
      return sendJson(res, status, {
        error: "navigation_task_publish_failed",
        message: error.message,
      });
    }
  }

  auditRecord({
    actor: currentUser.username,
    channel: "console_http",
    username:
      process.env.BRAINSEC_MQTT_USERNAME || "console_admin",
    attempt_type: "navigation_task",
    target_node_id: assigned,
    task_id: taskId,
    result: mqttPublish
      ? "published"
      : "created_without_mqtt_publish",
  });

  const task = {
    task_id: taskId,
    type: input.type || "point_to_point",
    status: "Assigned",
    priority: Number(input.priority || 5),
    assigned_node_id: assigned,
    map_version: input.map_version || "diskmap_yunnai_20260501",
    payload,
    mqtt_publish: mqttPublish,
    progress: 0,
    events: [
      { at: now(), type: "task.assigned" },
      ...(mqttPublish
        ? [
            {
              at: now(),
              type: "task.mqtt.published",
              message: mqttPublish.topic,
            },
          ]
        : []),
    ],
    created_at: now(),
    updated_at: now(),
  };
  state.tasks.unshift(task);
  saveJson(tasksPath, state.tasks);

  publishFleet();
  return sendJson(res, 201, task);
}

async function handleCancelTask(req, res, currentUser, taskId) {
  if (!currentUser)
    return sendJson(res, 401, { error: "login_required" });
  const task = findTask(taskId);
  if (!task)
    return sendJson(res, 404, { error: "task_not_found" });
  if (!canAccessNode(currentUser, task.assigned_node_id)) {
    return sendJson(res, 403, { error: "node_forbidden" });
  }
  updateTask(task, "Canceling", "task.cancel.requested");
  return sendJson(res, 200, task);
}

async function handleTaskEvent(req, res, taskId) {
  const task = findTask(taskId);
  if (!task)
    return sendJson(res, 404, { error: "task_not_found" });
  const input = await readJson(req);
  if (input.node_id && input.node_id !== task.assigned_node_id) {
    return sendJson(res, 403, {
      error: "task_assigned_to_other_node",
    });
  }
  task.status = normalizeStatus(
    input.status || input.type || task.status,
  );
  task.progress = Number.isFinite(input.progress)
    ? input.progress
    : task.progress;
  task.events.push({
    at: now(),
    type: input.type || `task.${task.status}`,
    message: input.message || "",
  });
  task.updated_at = now();
  saveJson(tasksPath, state.tasks);
  publishFleet();
  return sendJson(res, 200, task);
}

async function handleTelemetry(req, res) {
  const input = await readJson(req);
  const nodeId = input.node_id || input.vin;
  if (!nodeId || !findNode(nodeId)) {
    return sendJson(res, 400, {
      error: "known_node_id_required",
    });
  }
  state.telemetry[nodeId] = {
    ...state.telemetry[nodeId],
    ...input,
    node_id: nodeId,
    last_seen_at: now(),
  };
  saveJson(telemetryPath, state.telemetry);
  publishFleet();
  return sendJson(res, 202, { ok: true, node_id: nodeId });
}
