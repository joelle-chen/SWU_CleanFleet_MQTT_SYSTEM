# Sunway University Autonomous Cleaning Vehicle Monitoring System

This is the standalone local demo for your graduation project. It is isolated from the original `brainnet_sim/brainsec_demo` runtime and is meant to run multiple roles on one computer only.

Default isolated settings:

- HTTP console: `http://127.0.0.1:18080`
- session cookie: `brainsec_session`
- data directory: `./data_demo`
- MQTT topic prefix: `sunway/fleet`
- secure broker endpoint: `mqtts://127.0.0.1:18883`
- plain broker baseline: `mqtt://127.0.0.1:18830`
- default map center: Sunway University, Bandar Sunway, Malaysia (`3.0672267, 101.603841`)

Runtime data source notes:

- vehicle catalog now uses `data_demo/nodes.json`
- if `data_demo/nodes.json` does not exist yet, it is initialized from `bev_simulator/data/robots.json`
- `BrainNode_list.csv` and the old ZMQ compatibility layer are no longer part of the runtime path

## What Is Already Implemented

- Sunway-branded standalone console and data directory isolation
- per-vehicle MQTT identity model
- ACL generation for `console_admin`, `viewer_operator`, `attacker_probe`, and all vehicles
- TLS certificate generation scripts
- multi-vehicle simulator with per-vehicle command subscription and telemetry publishing
- fault injection switches for delay, drop, offline, GNSS loss, and task failure
- attack demo scripts for eavesdropping, spoofing, and DoS
- experiment audit and metrics collection output under `experiments/results`

## Required System Dependency

The secure broker flow uses Mosquitto, not the bundled Node broker.

On Ubuntu, install:

```bash
sudo apt update
sudo apt install -y mosquitto mosquitto-clients
```

You need `mosquitto` and `mosquitto_passwd` available in `PATH`.

## Secure Demo Flow

1. Prepare security artifacts:

```bash
cd /home/pengr/StudioProjects/brainnode_v3/brainsec_demo_standalone
npm run security:prepare
```

This generates:

- `broker/acl/sunway_demo.acl`
- `broker/security/users.generated.json`
- `broker/security/password_file`
- `broker/certs/ca`
- `broker/certs/server`
- `broker/certs/clients`

2. Start the secure Mosquitto broker:

```bash
cd /home/pengr/StudioProjects/brainnode_v3/brainsec_demo_standalone
set -a
source ./.env.demo
set +a
npm run broker
```

3. Start the cloud console backend:

```bash
cd /home/pengr/StudioProjects/brainnode_v3/brainsec_demo_standalone
set -a
source ./.env.demo
set +a
npm start
```

4. Start the multi-vehicle simulator:

```bash
cd /home/pengr/StudioProjects/brainnode_v3/brainsec_demo_standalone
set -a
source ./.env.demo
set +a
npm run sim:fleet
```

5. Open:

```text
http://127.0.0.1:18080
```

## Plain Baseline Flow

Use this only for comparison experiments such as eavesdropping before TLS is enabled.

Terminal 1:

```bash
cd /home/pengr/StudioProjects/brainnode_v3/brainsec_demo_standalone
set -a
source ./.env.plain.demo
set +a
npm run broker:local
```

Terminal 2:

```bash
cd /home/pengr/StudioProjects/brainnode_v3/brainsec_demo_standalone
set -a
source ./.env.plain.demo
set +a
npm start
```

Terminal 3:

```bash
cd /home/pengr/StudioProjects/brainnode_v3/brainsec_demo_standalone
set -a
source ./.env.plain.demo
set +a
npm run sim:fleet
```

## MQTT Permission Model

- `console_admin`
  - publish: `sunway/fleet/+/cmd/#`
  - subscribe: `sunway/fleet/+/telemetry`, `status`, `event`
- `viewer_operator`
  - subscribe only: `sunway/fleet/+/telemetry`, `status`, `event`
- `SWU-ACV-001` and other vehicles
  - subscribe only: `sunway/fleet/<vehicle_id>/cmd/#`
  - publish only: `sunway/fleet/<vehicle_id>/telemetry|status|event`
- `attacker_probe`
  - no topic permissions by design

## Simulator Controls

- `BRAINSEC_SIM_VEHICLE_COUNT`
- `BRAINSEC_SIM_VEHICLE_IDS`
- `BRAINSEC_SIM_INTERVAL_MS`
- `BRAINSEC_SIM_STATUS_EVERY`
- `BRAINSEC_SIM_FAULT_FILE`
- `BRAINSEC_SIM_FAULT_DELAY_MS`
- `BRAINSEC_SIM_FAULT_DELAY_IDS`
- `BRAINSEC_SIM_FAULT_DROP_RATE`
- `BRAINSEC_SIM_FAULT_OFFLINE_IDS`
- `BRAINSEC_SIM_FAULT_GNSS_LOSS_IDS`
- `BRAINSEC_SIM_FAULT_TASK_FAIL_IDS`

Example:

```bash
export BRAINSEC_SIM_FAULT_OFFLINE_IDS=SWU-ACV-003
export BRAINSEC_SIM_FAULT_GNSS_LOSS_IDS=SWU-ACV-002
export BRAINSEC_SIM_FAULT_DELAY_MS=800
```

## Runtime Fault Switches

The simulator now hot-reloads `data_demo/sim_faults.json` while it is running, so you can turn fault injection on and off without restarting `npm run sim:fleet`.

Default file:

- [sim_faults.json](/home/pengr/StudioProjects/brainnode_v3/brainsec_demo_standalone/data_demo/sim_faults.json:1)

Example:

```json
{
  "delay_ms": 1200,
  "delay_vehicle_ids": ["SWU-ACV-001"],
  "offline_vehicle_ids": ["SWU-ACV-003"],
  "task_fail_vehicle_ids": ["SWU-ACV-004"],
  "vehicles": {
    "SWU-ACV-005": {
      "delay": true,
      "offline": false,
      "task_failure": true
    }
  }
}
```

Behavior:

- `delay_ms` + `delay_vehicle_ids`
  - slows command handling, telemetry publishing, and task/event reporting
- `offline_vehicle_ids`
  - forces the vehicle to stop reporting, disconnect from MQTT, and reject new work until the fault is removed
- `task_fail_vehicle_ids`
  - lets the vehicle accept a navigation task and then fail it partway through the mission

If `delay_vehicle_ids` is empty and `delay_ms > 0`, the delay applies to all simulated vehicles.

## Attack Demos

Plain MQTT eavesdropping baseline:

```bash
cd /home/pengr/StudioProjects/brainnode_v3/brainsec_demo_standalone
set -a
source ./.env.plain.demo
set +a
npm run attack:eavesdrop:plain
```

TLS eavesdropping comparison:

```bash
cd /home/pengr/StudioProjects/brainnode_v3/brainsec_demo_standalone
set -a
source ./.env.demo
set +a
npm run attack:eavesdrop:tls
```

Spoofing tests:

```bash
npm run attack:spoof:viewer
npm run attack:spoof:invalid
```

DoS demo:

```bash
npm run attack:dos
```

All attack scripts are intended for `127.0.0.1` local demo use only.

## Experiment Metrics

Collect metrics during a secure run:

```bash
cd /home/pengr/StudioProjects/brainnode_v3/brainsec_demo_standalone
set -a
source ./.env.demo
set +a
npm run metrics:collect
```

Outputs are written into:

- `experiments/results/command_attempts.jsonl`
- `experiments/results/metrics-*.json`

Current metrics include:

- authorized command success rate
- illegal command block rate
- average and max message delay
- per-vehicle telemetry update frequency
- broker CPU and memory samples when Mosquitto is running

## Isolation Notes

- This directory is independent from the original `brainnet_sim/brainsec_demo` runtime.
- Runtime files are written to `data_demo`, not `data`.
- Browser login state uses `brainsec_session`.
- MQTT topics are namespaced under `sunway/fleet`.
- The secure flow defaults to your own local TLS broker and generated credentials.

## Broker Details

More broker-specific notes are in [broker/README.md](/home/pengr/StudioProjects/brainnode_v3/brainsec_demo_standalone/broker/README.md:1).
