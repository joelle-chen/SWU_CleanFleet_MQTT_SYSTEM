# Mosquitto Security Demo Broker

This folder contains the secure local broker setup for the Sunway fleet demo.

## Listeners

- plain MQTT: `127.0.0.1:18830`
- TLS MQTT: `127.0.0.1:18883`

The secure application flow should use the TLS listener by default.

## Generated Security Files

Run from the project root:

```bash
npm run security:prepare
```

That prepares:

- `acl/sunway_demo.acl`
- `security/users.generated.json`
- `security/password_file`
- `certs/ca`
- `certs/server`
- `certs/clients`

## Start Broker

From the project root:

```bash
npm run broker
```

Or directly:

```bash
bash broker/scripts/run_mosquitto_demo.sh
```

## Accounts

Generated examples:

- `console_admin`
- `viewer_operator`
- `attacker_probe`
- one MQTT account per simulated vehicle, for example `SWU-ACV-001`

The generated manifest is:

- [users.generated.json](/home/pengr/StudioProjects/brainnode_v3/brainsec_demo_standalone/broker/security/users.generated.json:1)

## ACL Model

- console can publish `sunway/fleet/+/cmd/#`
- console and viewer can read fleet `telemetry`, `status`, `event`
- each vehicle can only subscribe to its own `cmd/#`
- each vehicle can only publish its own `telemetry`, `status`, `event`
- attacker account has no topic permission

See:

- [sunway_demo.acl](/home/pengr/StudioProjects/brainnode_v3/brainsec_demo_standalone/broker/acl/sunway_demo.acl:1)

## Requirement

Install Mosquitto tools on the host machine:

```bash
sudo apt update
sudo apt install -y mosquitto mosquitto-clients
```

You need both:

- `mosquitto`
- `mosquitto_passwd`
