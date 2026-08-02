import http from "node:http";
import { port, host, appName, dataDir } from "./config.js";
import { initState, state } from "./state.js";
import { route, setMqttService, setAuditRecorder } from "./routes.js";

// ── Initialise persistent state ───────────────────────────────────────────

initState();

// ── Wire up external services ─────────────────────────────────────────────

// MQTT vehicle service (optional — the server runs without it)
try {
  const mqttModule = await import("../mqtt_vehicle_service.js");
  setMqttService(mqttModule.default);
} catch {
  console.warn("MQTT vehicle service not available — MQTT commands will be skipped");
}

// Experiment audit (optional)
try {
  const auditModule = await import("../experiment_audit.js");
  setAuditRecorder(auditModule.appendCommandAuditRecord);
} catch {
  // audit logging is optional
}

// ── Create and start the HTTP server ──────────────────────────────────────

const server = http.createServer(async (req, res) => {
  try {
    await route(req, res);
  } catch (error) {
    const { sendJson } = await import("./http_helpers.js");
    sendJson(res, 500, {
      error: "internal_error",
      message: error.message,
    });
  }
});

server.listen(port, host, () => {
  console.log(`${appName} listening on http://${host}:${port}`);
  console.log(`Loaded ${state.nodes.length} vehicle records`);
  console.log(`Using data directory ${dataDir}`);
});

export default server;
