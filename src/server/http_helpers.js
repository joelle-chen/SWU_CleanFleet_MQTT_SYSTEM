import { existsSync, readFileSync } from "node:fs";

// ── CORS ──────────────────────────────────────────────────────────────────

export function corsHeaders() {
  return {
    "access-control-allow-origin": "*",
    "access-control-allow-methods": "GET,POST,DELETE,OPTIONS",
    "access-control-allow-headers": "content-type",
  };
}

// ── HTTP response helpers ─────────────────────────────────────────────────

export function sendOptions(res) {
  res.writeHead(204, corsHeaders());
  res.end();
}

export function sendJson(res, status, body, headers = {}) {
  res.writeHead(status, {
    ...corsHeaders(),
    "content-type": "application/json; charset=utf-8",
    ...headers,
  });
  res.end(JSON.stringify(body, null, 2));
}

export function sendHtml(res, body, extraHeaders = {}) {
  res.writeHead(200, {
    ...corsHeaders(),
    "content-type": "text/html; charset=utf-8",
    "cache-control": "no-store",
    ...extraHeaders,
  });
  res.end(body);
}

export function redirect(res, location) {
  res.writeHead(302, {
    ...corsHeaders(),
    location,
    "cache-control": "no-store",
  });
  res.end();
}

export function sendFile(res, filePath, contentType) {
  if (!existsSync(filePath)) {
    return sendJson(res, 404, { error: "asset_not_found" });
  }
  res.writeHead(200, { ...corsHeaders(), "content-type": contentType });
  res.end(readFileSync(filePath));
}

// ── Request body parsing ──────────────────────────────────────────────────

export async function readJson(req) {
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  const raw = Buffer.concat(chunks).toString("utf8");
  return raw ? JSON.parse(raw) : {};
}
