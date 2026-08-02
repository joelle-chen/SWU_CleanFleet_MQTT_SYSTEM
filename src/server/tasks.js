import crypto from "node:crypto";
import { state } from "./state.js";
import { saveJson, now } from "./helpers.js";
import { tasksPath } from "./config.js";
import { canAccessNode, canAccessAllNodes, visibleNodes, enrichNode, publishFleet } from "./nodes.js";

// ── Task lookup ───────────────────────────────────────────────────────────

export function findTask(taskId) {
  return state.tasks.find((task) => task.task_id === taskId);
}

// ── Task filtering ────────────────────────────────────────────────────────

export function filterTasksForUser(tasks, user) {
  if (canAccessAllNodes(user)) return tasks;
  return tasks.filter((task) =>
    canAccessNode(user, task.assigned_node_id),
  );
}

export function filterRecordsForUser(records, user) {
  if (canAccessAllNodes(user)) return records;
  return records.filter(
    (record) =>
      !record.node_id || canAccessNode(user, record.node_id),
  );
}

// ── Node scheduling ───────────────────────────────────────────────────────

export function scheduleNode(user) {
  const nodes = visibleNodes(user).filter(
    (node) => node.status === "active",
  );
  const online = nodes.find((node) => enrichNode(node).online);
  return (online || nodes[0])?.node_id;
}

// ── Task update ───────────────────────────────────────────────────────────

export function updateTask(task, status, eventType) {
  task.status = status;
  task.updated_at = now();
  task.events.push({ at: now(), type: eventType });
  saveJson(tasksPath, state.tasks);
  publishFleet();
}

// ── Status normalisation ──────────────────────────────────────────────────

export function normalizeStatus(value) {
  const map = {
    "task.accept": "Accepted",
    "task.accepted": "Accepted",
    "task.running": "Running",
    "task.progress": "Running",
    "task.complete": "Completed",
    "task.completed": "Completed",
    "task.fail": "Failed",
    "task.failed": "Failed",
    "task.cancel": "Canceled",
    "task.canceled": "Canceled",
  };
  return map[String(value).toLowerCase()] || value;
}

// ── Command ID helper ─────────────────────────────────────────────────────

export function generateCommandId() {
  return `cmd_${Date.now()}_${crypto.randomBytes(3).toString("hex")}`;
}

export function generateTaskId() {
  return `task_${Date.now()}_${crypto.randomBytes(3).toString("hex")}`;
}

export function generateContextId() {
  return `ctx_${Date.now()}_${crypto.randomBytes(3).toString("hex")}`;
}
