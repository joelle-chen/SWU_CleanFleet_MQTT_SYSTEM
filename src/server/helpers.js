import crypto from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";

// ── JSON file I/O ──────────────────────────────────────────────────────────

export function loadJson(path, fallback) {
  if (!existsSync(path)) return fallback;
  const raw = readFileSync(path, "utf8").trim();
  return raw ? JSON.parse(raw) : fallback;
}

export function saveJson(path, value) {
  writeFileSync(path, `${JSON.stringify(value, null, 2)}\n`, "utf8");
}

// ── CSV parsing ────────────────────────────────────────────────────────────

export function loadCsvRecords(filePath) {
  if (!existsSync(filePath)) return [];
  const text = decodeTextFile(filePath).replace(/^﻿/, "");
  const rows = parseCsv(text).filter((row) =>
    row.some((value) => String(value).trim()),
  );
  if (!rows.length) return [];
  const headers = rows[0].map((value) => String(value).trim());
  return rows
    .slice(1)
    .map((row) => {
      const record = {};
      headers.forEach((header, index) => {
        record[header] = String(row[index] || "").trim();
      });
      return record;
    })
    .filter((record) => Object.values(record).some(Boolean));
}

function decodeTextFile(path) {
  const bytes = readFileSync(path);
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder("gb18030").decode(bytes);
  }
}

function parseCsv(text) {
  const rows = [];
  let row = [];
  let value = "";
  let quoted = false;
  for (let index = 0; index < text.length; index += 1) {
    const ch = text[index];
    const next = text[index + 1];
    if (quoted) {
      if (ch === '"' && next === '"') {
        value += '"';
        index += 1;
      } else if (ch === '"') {
        quoted = false;
      } else {
        value += ch;
      }
    } else if (ch === '"') {
      quoted = true;
    } else if (ch === ",") {
      row.push(value);
      value = "";
    } else if (ch === "\n") {
      row.push(value);
      rows.push(row);
      row = [];
      value = "";
    } else if (ch !== "\r") {
      value += ch;
    }
  }
  row.push(value);
  if (row.length > 1 || row[0]) rows.push(row);
  return rows;
}

// ── Password hashing ──────────────────────────────────────────────────────

const SALT = "brainnet-mvp";

export function hashPassword(password) {
  return `sha256:${crypto.createHash("sha256").update(`${SALT}:${password}`).digest("hex")}`;
}

export function verifyPassword(password, passwordHash) {
  const current = hashPassword(String(password || ""));
  const left = Buffer.from(current);
  const right = Buffer.from(String(passwordHash || ""));
  return left.length === right.length && crypto.timingSafeEqual(left, right);
}

// ── Time ──────────────────────────────────────────────────────────────────

export function now() {
  return new Date().toISOString();
}
