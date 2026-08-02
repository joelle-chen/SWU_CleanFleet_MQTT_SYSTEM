import crypto from "node:crypto";
import { state } from "./state.js";
import { saveJson, now } from "./helpers.js";
import { sessionsPath, sessionCookieName, usersPath } from "./config.js";

// ── Cookie parsing ────────────────────────────────────────────────────────

export function parseCookies(req) {
  const cookies = {};
  String(req.headers.cookie || "")
    .split(";")
    .forEach((item) => {
      const index = item.indexOf("=");
      if (index < 0) return;
      cookies[item.slice(0, index).trim()] = decodeURIComponent(
        item.slice(index + 1).trim(),
      );
    });
  return cookies;
}

// ── Current user ──────────────────────────────────────────────────────────

export function getCurrentUser(req) {
  const sessionId = parseCookies(req)[sessionCookieName];
  if (!sessionId) return null;
  const session = state.sessions[sessionId];
  if (!session || Date.parse(session.expires_at) < Date.now()) {
    if (session) {
      delete state.sessions[sessionId];
      saveJson(sessionsPath, state.sessions);
    }
    return null;
  }
  return (
    state.users.find(
      (user) =>
        user.user_id === session.user_id && user.status === "active",
    ) || null
  );
}

// ── Session management ────────────────────────────────────────────────────

export function createSession(user) {
  const sessionId = crypto.randomBytes(24).toString("hex");
  state.sessions[sessionId] = {
    user_id: user.user_id,
    created_at: now(),
    expires_at: new Date(
      Date.now() + 1000 * 60 * 60 * 12,
    ).toISOString(),
  };
  saveJson(sessionsPath, state.sessions);
  return sessionId;
}

export function destroySession(req) {
  const sessionId = parseCookies(req)[sessionCookieName];
  if (sessionId && state.sessions[sessionId]) {
    delete state.sessions[sessionId];
    saveJson(sessionsPath, state.sessions);
  }
}

export function sessionCookie(sessionId) {
  return `${sessionCookieName}=${encodeURIComponent(sessionId)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=43200`;
}

export function clearSessionCookie() {
  return `${sessionCookieName}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`;
}

// ── Public user profile ───────────────────────────────────────────────────

export function publicUser(user) {
  return {
    user_id: user.user_id,
    username: user.username,
    display_name: user.display_name,
    role: user.role,
    user_type: user.user_type || user.role,
    company: user.company || "",
    allowed_companies: user.allowed_companies || [],
    allowed_node_ids: user.allowed_node_ids || [],
    status: user.status,
    created_at: user.created_at,
    updated_at: user.updated_at,
    last_login_at: user.last_login_at || null,
  };
}
