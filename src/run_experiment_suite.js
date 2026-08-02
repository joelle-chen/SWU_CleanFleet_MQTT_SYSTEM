import { execFile } from "node:child_process";
import { existsSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { ensureExperimentResultsDir, resultsDir } from "./experiment_audit.js";

const here = dirname(fileURLToPath(import.meta.url));
const appRoot = resolve(here, "..");

const args = parseArgs(process.argv.slice(2));
const scenario = args.scenario || "spoof_tls";
const durationMs = clampNumber(args.duration, 30000, 5000, 120000);
const vehicleId = args.vehicle || "SWU-ACV-001";
const rate = clampNumber(args.rate, 20, 1, 100);
const connections = clampNumber(args.connections, 5, 1, 20);
const tag = sanitizeTag(args.tag || `${scenario}_${Date.now()}`);

ensureExperimentResultsDir();

const scenarios = {
  baseline_plain: async () => runSeries([
    {
      label: "baseline_metrics_plain",
      cmd: [process.execPath, resolve(here, "experiment_metrics_collector.js"), "--mode", "plain", "--duration", String(durationMs)]
    }
  ]),
  baseline_tls: async () => runSeries([
    {
      label: "baseline_metrics_tls",
      cmd: [process.execPath, resolve(here, "experiment_metrics_collector.js"), "--mode", "tls", "--duration", String(durationMs)]
    }
  ]),
  eavesdrop_plain: async () => runSeries([
    {
      label: "eavesdrop_plain",
      cmd: [process.execPath, resolve(here, "attack_eavesdrop.js"), "--mode", "plain", "--duration", String(durationMs)]
    }
  ]),
  eavesdrop_tls: async () => runSeries([
    {
      label: "eavesdrop_tls",
      cmd: [process.execPath, resolve(here, "attack_eavesdrop.js"), "--mode", "tls", "--duration", String(durationMs)]
    }
  ]),
  spoof_tls: async () => runParallel([
    {
      label: "metrics_tls",
      cmd: [process.execPath, resolve(here, "experiment_metrics_collector.js"), "--mode", "tls", "--duration", String(durationMs)]
    },
    {
      label: "spoof_viewer",
      cmd: [process.execPath, resolve(here, "attack_spoof.js"), "--mode", "tls", "--as", "viewer", "--type", "power", "--vehicle", vehicleId]
    },
    {
      label: "spoof_invalid",
      cmd: [process.execPath, resolve(here, "attack_spoof.js"), "--mode", "tls", "--as", "invalid", "--type", "power", "--vehicle", vehicleId]
    }
  ]),
  spoof_navigation_tls: async () => runParallel([
    {
      label: "metrics_tls",
      cmd: [process.execPath, resolve(here, "experiment_metrics_collector.js"), "--mode", "tls", "--duration", String(durationMs)]
    },
    {
      label: "spoof_navigation_attacker",
      cmd: [process.execPath, resolve(here, "attack_spoof.js"), "--mode", "tls", "--as", "attacker", "--type", "navigation", "--vehicle", vehicleId]
    }
  ]),
  dos_tls: async () => runParallel([
    {
      label: "metrics_tls",
      cmd: [process.execPath, resolve(here, "experiment_metrics_collector.js"), "--mode", "tls", "--duration", String(durationMs)]
    },
    {
      label: "dos_tls",
      cmd: [process.execPath, resolve(here, "attack_dos.js"), "--mode", "tls", "--vehicle", vehicleId, "--duration", String(durationMs), "--rate", String(rate), "--connections", String(connections)]
    }
  ]),
  full_tls: async () => runSeries([
    {
      label: "baseline_metrics_tls",
      cmd: [process.execPath, resolve(here, "experiment_metrics_collector.js"), "--mode", "tls", "--duration", String(durationMs)]
    },
    {
      label: "eavesdrop_tls",
      cmd: [process.execPath, resolve(here, "attack_eavesdrop.js"), "--mode", "tls", "--duration", String(durationMs)]
    },
    {
      label: "spoof_viewer",
      cmd: [process.execPath, resolve(here, "attack_spoof.js"), "--mode", "tls", "--as", "viewer", "--type", "power", "--vehicle", vehicleId]
    },
    {
      label: "spoof_invalid",
      cmd: [process.execPath, resolve(here, "attack_spoof.js"), "--mode", "tls", "--as", "invalid", "--type", "power", "--vehicle", vehicleId]
    },
    {
      label: "dos_tls_parallel",
      parallel: [
        {
          label: "metrics_tls_dos",
          cmd: [process.execPath, resolve(here, "experiment_metrics_collector.js"), "--mode", "tls", "--duration", String(durationMs)]
        },
        {
          label: "dos_tls",
          cmd: [process.execPath, resolve(here, "attack_dos.js"), "--mode", "tls", "--vehicle", vehicleId, "--duration", String(durationMs), "--rate", String(rate), "--connections", String(connections)]
        }
      ]
    }
  ])
};

if (!scenarios[scenario]) {
  console.error(`Unknown scenario: ${scenario}`);
  console.error(`Available scenarios: ${Object.keys(scenarios).join(", ")}`);
  process.exit(1);
}

const startedAt = new Date().toISOString();
const beforeFiles = listResultFiles();

try {
  const steps = await scenarios[scenario]();
  const afterFiles = listResultFiles();
  const newFiles = afterFiles.filter((file) => !beforeFiles.includes(file));
  const manifest = {
    generated_at: new Date().toISOString(),
    started_at: startedAt,
    scenario,
    tag,
    duration_ms: durationMs,
    vehicle_id: vehicleId,
    attack_rate_hz: rate,
    connection_count: connections,
    steps,
    result_files: newFiles,
    notes: [
      "Make sure broker, console, and simulator were already running before this suite started.",
      "Use the generated result files together with screenshots and screen recordings for the thesis report."
    ]
  };
  const manifestPath = resolve(resultsDir, `suite-${tag}.json`);
  writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`, "utf8");
  console.log(`Experiment suite manifest written to ${manifestPath}`);
} catch (error) {
  console.error(`Experiment suite failed: ${error.message}`);
  process.exit(1);
}

async function runSeries(items) {
  const results = [];
  for (const item of items) {
    if (item.parallel) {
      results.push({
        label: item.label,
        mode: "parallel",
        steps: await runParallel(item.parallel)
      });
      continue;
    }
    results.push(await runCommand(item));
  }
  return results;
}

async function runParallel(items) {
  return Promise.all(items.map((item) => runCommand(item)));
}

async function runCommand(item) {
  const started = Date.now();
  const before = listResultFiles();
  console.log(`\n[ExperimentSuite] Running ${item.label}`);
  console.log(`[ExperimentSuite] Command: ${item.cmd.join(" ")}`);
  try {
    const { stdout, stderr } = await execFilePromise(item.cmd[0], item.cmd.slice(1), { cwd: appRoot, timeout: durationMs + 15000 });
    const after = listResultFiles();
    return {
      label: item.label,
      command: item.cmd,
      exit_code: 0,
      elapsed_ms: Date.now() - started,
      stdout_preview: String(stdout || "").trim().slice(0, 2000),
      stderr_preview: String(stderr || "").trim().slice(0, 2000),
      new_result_files: after.filter((file) => !before.includes(file))
    };
  } catch (error) {
    const after = listResultFiles();
    return {
      label: item.label,
      command: item.cmd,
      exit_code: Number.isInteger(error.code) ? error.code : 1,
      elapsed_ms: Date.now() - started,
      stdout_preview: String(error.stdout || "").trim().slice(0, 2000),
      stderr_preview: String(error.stderr || error.message || "").trim().slice(0, 2000),
      new_result_files: after.filter((file) => !before.includes(file))
    };
  }
}

function execFilePromise(file, fileArgs, options) {
  return new Promise((resolvePromise, rejectPromise) => {
    execFile(file, fileArgs, options, (error, stdout, stderr) => {
      if (error) {
        error.stdout = stdout;
        error.stderr = stderr;
        rejectPromise(error);
        return;
      }
      resolvePromise({ stdout, stderr });
    });
  });
}

function listResultFiles() {
  if (!existsSync(resultsDir)) return [];
  return readdirSync(resultsDir)
    .filter((name) => !name.startsWith("."))
    .sort();
}

function parseArgs(argv) {
  const parsed = {};
  for (let index = 0; index < argv.length; index += 1) {
    const item = argv[index];
    if (!item.startsWith("--")) continue;
    const [key, inlineValue] = item.slice(2).split("=");
    parsed[key] = inlineValue !== undefined ? inlineValue : argv[index + 1];
    if (inlineValue === undefined) index += 1;
  }
  return parsed;
}

function clampNumber(value, fallback, min, max) {
  const num = Number(value ?? fallback);
  if (!Number.isFinite(num)) return fallback;
  return Math.max(min, Math.min(max, num));
}

function sanitizeTag(value) {
  return String(value || "suite").replace(/[^a-zA-Z0-9_.-]+/g, "_");
}
