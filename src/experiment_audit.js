import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const appRoot = resolve(here, "..");
const resultsDir = resolve(appRoot, "experiments", "results");
const commandAuditPath = resolve(resultsDir, "command_attempts.jsonl");

export function ensureExperimentResultsDir() {
  mkdirSync(resultsDir, { recursive: true });
}

export function appendCommandAuditRecord(record) {
  ensureExperimentResultsDir();
  appendFileSync(commandAuditPath, `${JSON.stringify({ at: new Date().toISOString(), ...record })}\n`);
}

export function loadJsonLines(path = commandAuditPath) {
  if (!existsSync(path)) return [];
  return readFileSync(path, "utf8")
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      try {
        return JSON.parse(line);
      } catch {
        return null;
      }
    })
    .filter(Boolean);
}

export function writeExperimentJson(filename, payload) {
  ensureExperimentResultsDir();
  const path = resolve(resultsDir, filename);
  writeFileSync(path, JSON.stringify(payload, null, 2));
  return path;
}

export { resultsDir, commandAuditPath };
