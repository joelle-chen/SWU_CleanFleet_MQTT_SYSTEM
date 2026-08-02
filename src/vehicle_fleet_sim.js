import http from "node:http";
import { existsSync, readFileSync, statSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import mqtt from "mqtt";
import { buildMqttClientConfig, vehiclePasswordForId } from "./mqtt_client_config.js";

const here = dirname(fileURLToPath(import.meta.url));
const appRoot = resolve(here, "..");
const dataDir = resolve(process.env.BRAINSEC_DATA_DIR || resolve(appRoot, "data_demo"));
const nodesPath = resolve(dataDir, "nodes.json");
const mapPath = resolve(appRoot, "map.osm");

const brokerUrl = process.env.BRAINSEC_MQTT_BROKER_URL || "mqtt://127.0.0.1:18830";
const topicPrefix = process.env.BRAINSEC_MQTT_TOPIC_PREFIX || "sunway/fleet";
const apiBaseUrl = process.env.BRAINSEC_API_BASE_URL || `http://${process.env.BRAINSEC_HOST || "127.0.0.1"}:${process.env.BRAINSEC_PORT || 18080}`;
const publishIntervalMs = Math.max(500, Number(process.env.BRAINSEC_SIM_INTERVAL_MS || 1500));
const statusIntervalTicks = Math.max(2, Number(process.env.BRAINSEC_SIM_STATUS_EVERY || 4));
const vehicleLimit = Math.max(1, Number(process.env.BRAINSEC_SIM_VEHICLE_COUNT || 5));
const vehicleIdFilter = String(process.env.BRAINSEC_SIM_VEHICLE_IDS || "")
  .split(",")
  .map((item) => item.trim())
  .filter(Boolean);
const defaultFaultDelayMs = Math.max(0, Number(process.env.BRAINSEC_SIM_FAULT_DELAY_MS || 0));
const defaultFaultDelayIds = csvSet(process.env.BRAINSEC_SIM_FAULT_DELAY_IDS);
const faultDropRate = clamp01(Number(process.env.BRAINSEC_SIM_FAULT_DROP_RATE || 0));
const defaultFaultOfflineIds = csvSet(process.env.BRAINSEC_SIM_FAULT_OFFLINE_IDS);
const faultGnssLossIds = csvSet(process.env.BRAINSEC_SIM_FAULT_GNSS_LOSS_IDS);
const defaultFaultTaskFailIds = csvSet(process.env.BRAINSEC_SIM_FAULT_TASK_FAIL_IDS);
const faultFilePath = resolve(process.env.BRAINSEC_SIM_FAULT_FILE || resolve(dataDir, "sim_faults.json"));

const faultState = {
  profile: {
    delayMs: defaultFaultDelayMs,
    delayIds: new Set(defaultFaultDelayIds),
    offlineIds: new Set(defaultFaultOfflineIds),
    taskFailIds: new Set(defaultFaultTaskFailIds)
  },
  lastMtimeMs: null,
  lastFingerprint: ""
};

const fallbackPatrolRoutes = [
  [
    { lat: 3.066250, lon: 101.602100 },
    { lat: 3.066780, lon: 101.602760 },
    { lat: 3.067220, lon: 101.603440 },
    { lat: 3.067650, lon: 101.604080 },
    { lat: 3.068050, lon: 101.604720 },
    { lat: 3.068260, lon: 101.605420 },
    { lat: 3.067880, lon: 101.606100 },
    { lat: 3.067180, lon: 101.606460 },
    { lat: 3.066420, lon: 101.606120 },
    { lat: 3.065980, lon: 101.605360 },
    { lat: 3.065880, lon: 101.604500 },
    { lat: 3.066020, lon: 101.603620 }
  ],
  [
    { lat: 3.066540, lon: 101.602620 },
    { lat: 3.067000, lon: 101.603180 },
    { lat: 3.067360, lon: 101.603760 },
    { lat: 3.067700, lon: 101.604380 },
    { lat: 3.067880, lon: 101.605060 },
    { lat: 3.067560, lon: 101.605560 },
    { lat: 3.067000, lon: 101.605720 },
    { lat: 3.066540, lon: 101.605260 },
    { lat: 3.066340, lon: 101.604520 },
    { lat: 3.066320, lon: 101.603700 }
  ],
  [
    { lat: 3.065920, lon: 101.603080 },
    { lat: 3.066120, lon: 101.603760 },
    { lat: 3.066220, lon: 101.604520 },
    { lat: 3.066260, lon: 101.605260 },
    { lat: 3.066120, lon: 101.605960 },
    { lat: 3.065860, lon: 101.606240 },
    { lat: 3.065620, lon: 101.605740 },
    { lat: 3.065560, lon: 101.604980 },
    { lat: 3.065620, lon: 101.604120 },
    { lat: 3.065760, lon: 101.603460 }
  ]
];

const roadNetwork = loadRoadNetwork();
const patrolRoutes = loadPatrolRoutes();
const vehicles = loadVehicleConfigs();
const fleet = vehicles.map((node, index) => createVehicleState(node, index));

reloadFaultProfile(true);

if (!fleet.length) {
  console.error(`[SIM] No vehicles found in ${nodesPath}`);
  process.exit(1);
}

let tickCount = 0;
let shuttingDown = false;

const timer = setInterval(() => {
  tickCount += 1;
  runTick().catch((error) => {
    console.error("[SIM] Tick failed:", error.message);
  });
}, publishIntervalMs);

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);

console.log(`[SIM] Fleet simulator started for ${fleet.length} vehicles`);
console.log(`[SIM] API bridge: ${apiBaseUrl}/api/telemetry`);
console.log(`[SIM] Topic prefix: ${topicPrefix}`);
console.log(`[SIM] Loaded road network with ${roadNetwork.nodes.size} nodes and ${roadNetwork.segmentCount} segments`);
console.log(`[SIM] Loaded ${patrolRoutes.length} patrol routes`);
console.log(`[SIM] Fault file: ${faultFilePath}`);
logFaultProfile("[SIM] Fault injection");

for (const vehicle of fleet) {
  if (!hasOfflineFault(vehicle)) attachVehicleMqttClient(vehicle);
}

async function runTick() {
  reloadFaultProfile();
  const publishStatuses = tickCount % statusIntervalTicks === 0;
  await Promise.all(fleet.map(async (vehicle) => {
    await applyStaticFaultStates(vehicle);
    if (vehicle.faultOfflineActive) return;
    await pollQueuedCommands(vehicle);
    advanceVehicle(vehicle);
    await updateActiveTask(vehicle);
    await publishTelemetry(vehicle);
    if (publishStatuses) await publishStatus(vehicle, "sim.status");
  }));
}

function loadVehicleConfigs() {
  if (!existsSync(nodesPath)) return [];
  const nodes = JSON.parse(readFileSync(nodesPath, "utf8"));
  return vehicleIdFilter.length
    ? nodes.filter((item) => vehicleIdFilter.includes(item.node_id))
    : nodes.slice(0, vehicleLimit);
}

function createVehicleState(node, index) {
  const patrolRoute = patrolRoutes[index % patrolRoutes.length].map((point) => ({ ...point }));
  const waypointIndex = 0;
  const pose = {
    ...patrolRoute[waypointIndex],
    heading_deg: bearingDeg(patrolRoute[0], patrolRoute[1] || patrolRoute[0])
  };
  return {
    node_id: node.node_id,
    customer: node.customer,
    model: node.model,
    software_version: `sunway-demo-${1 + (index % 3)}.0.${2 + index}`,
    online: true,
    mode: "standby",
    patrolRoute,
    route: [{ ...pose }],
    routeMode: "idle",
    waypointIndex,
    routeDistanceMeters: 0,
    routeTotalMeters: 0,
    pose,
    batterySoc: Math.max(58, 96 - index * 3),
    batteryDirection: -1,
    speedKph: (1.2 + (index % 3) * 0.25) * 1.5,
    healthState: "nominal",
    positioningRtk: index % 3 !== 0,
    currentTask: null,
    manualRoadState: buildInitialManualRoadState(pose, index),
    pendingTurn: "straight",
    heartbeatSeq: 0,
    powerOn: true,
    faultOfflineActive: false
  };
}

function attachVehicleMqttClient(vehicle) {
  if (!vehicle || vehicle.mqttClient || hasOfflineFault(vehicle)) return;
  const { brokerUrl: vehicleBrokerUrl, options } = buildMqttClientConfig(process.env, {
    clientId: `${process.env.BRAINSEC_MQTT_CLIENT_PREFIX || "BrainSecDemo_Sim"}_${vehicle.node_id}_${Math.random().toString(16).slice(2, 8)}`,
    username: vehicle.node_id,
    password: vehiclePasswordForId(vehicle.node_id, process.env)
  });

  const client = mqtt.connect(vehicleBrokerUrl, options);
  vehicle.mqttClient = client;

  client.on("connect", () => {
    const topic = topicFor(vehicle.node_id, "cmd/#");
    console.log(`[SIM] ${vehicle.node_id} connected to MQTT broker ${vehicleBrokerUrl}`);
    client.subscribe(topic, { qos: 1 }, async (error) => {
      if (error) {
        console.error(`[SIM] Failed to subscribe ${topic} for ${vehicle.node_id}:`, error.message);
        return;
      }
      console.log(`[SIM] ${vehicle.node_id} subscribed ${topic}`);
      try {
        await publishStatus(vehicle, "sim.boot");
        await publishTelemetry(vehicle);
      } catch (publishError) {
        console.error(`[SIM] Bootstrap publish failed for ${vehicle.node_id}:`, publishError.message);
      }
    });
  });

  client.on("message", async (topic, payloadBuffer) => {
    const payloadText = payloadBuffer.toString("utf8");
    const match = topic.match(new RegExp(`^${escapeRegExp(topicPrefix)}/([^/]+)/cmd/(.+)$`));
    if (!match) return;
    const [, nodeId, commandSuffix] = match;
    if (nodeId !== vehicle.node_id) return;

    try {
      if (commandSuffix === "power") {
        await maybeFaultDelay(vehicle);
        handlePowerCommand(vehicle, safeJson(payloadText));
        return;
      }
      if (commandSuffix === "control") {
        await maybeFaultDelay(vehicle);
        await handleRemoteControlCommand(vehicle, safeJson(payloadText), "mqtt");
        return;
      }
      if (commandSuffix === "task/navigation") {
        await maybeFaultDelay(vehicle);
        handleNavigationTask(vehicle, payloadText);
        return;
      }
      console.log(`[SIM] Ignored unsupported command ${topic}`);
    } catch (error) {
      console.error(`[SIM] Failed to process ${topic} for ${vehicle.node_id}:`, error.message);
    }
  });

  client.on("error", (error) => {
    console.error(`[SIM] MQTT error for ${vehicle.node_id}:`, error.message);
  });

  client.on("reconnect", () => {
    console.log(`[SIM] Reconnecting ${vehicle.node_id} to MQTT broker...`);
  });

  client.on("close", () => {
    if (vehicle.mqttClient === client && !vehicle.faultOfflineActive) {
      console.log(`[SIM] ${vehicle.node_id} MQTT connection closed`);
    }
  });
}

function loadPatrolRoutes() {
  const routes = buildPatrolRoutesFromOsm();
  return routes.length ? routes : fallbackPatrolRoutes;
}

function loadRoadNetwork() {
  const fromOsm = buildRoadNetworkFromOsm();
  if (fromOsm.segmentCount > 0) return fromOsm;
  return buildRoadNetworkFromFallbackRoutes(fallbackPatrolRoutes);
}

function buildRoadNetworkFromOsm() {
  if (!existsSync(mapPath)) return createRoadNetwork();
  try {
    const osmText = readFileSync(mapPath, "utf8");
    const nodeMap = parseOsmNodes(osmText);
    const roadWays = parseOsmRoadWays(osmText, nodeMap).filter((road) => isManualDriveRoad(road.highway));
    const network = createRoadNetwork(nodeMap);
    for (const road of roadWays) {
      for (let index = 1; index < road.refs.length; index += 1) {
        addRoadSegment(network, road.refs[index - 1], road.refs[index]);
      }
    }
    return network;
  } catch (error) {
    console.warn(`[SIM] Failed to derive road network from ${mapPath}: ${error.message}`);
    return createRoadNetwork();
  }
}

function buildRoadNetworkFromFallbackRoutes(routes) {
  const nodes = new Map();
  routes.forEach((route, routeIndex) => {
    route.forEach((point, pointIndex) => {
      nodes.set(`fallback_${routeIndex}_${pointIndex}`, { lat: point.lat, lon: point.lon });
    });
  });
  const network = createRoadNetwork(nodes);
  routes.forEach((route, routeIndex) => {
    for (let pointIndex = 1; pointIndex < route.length; pointIndex += 1) {
      addRoadSegment(network, `fallback_${routeIndex}_${pointIndex - 1}`, `fallback_${routeIndex}_${pointIndex}`);
    }
  });
  return network;
}

function createRoadNetwork(nodes = new Map()) {
  return {
    nodes,
    adjacency: new Map(),
    segments: [],
    directedKeys: new Set(),
    segmentKeys: new Set(),
    segmentCount: 0
  };
}

async function applyStaticFaultStates(vehicle) {
  if (hasOfflineFault(vehicle)) {
    await enterOfflineFault(vehicle);
    return;
  }

  if (vehicle.faultOfflineActive) {
    await exitOfflineFault(vehicle);
  }

  vehicle.online = vehicle.powerOn;
  if (!vehicle.online) {
    vehicle.mode = "offline";
    vehicle.healthState = "powered_off";
    return;
  }

  if (faultGnssLossIds.has(vehicle.node_id)) {
    vehicle.positioningRtk = false;
    if (!vehicle.currentTask) vehicle.healthState = "gnss_lost";
  } else if (!vehicle.currentTask && vehicle.healthState !== "task_failure") {
    vehicle.positioningRtk = true;
    vehicle.healthState = "nominal";
  }
}

async function maybeFaultDelay(vehicle) {
  const delayMs = faultDelayForVehicle(vehicle);
  if (delayMs <= 0) return;
  if (!vehicle || vehicle.faultOfflineActive) return;
  await sleep(delayMs);
}

function shouldDropPublish() {
  return faultDropRate > 0 && Math.random() < faultDropRate;
}

function isManualDriveRoad(highway) {
  return !["steps", "corridor", "elevator", "proposed", "construction"].includes(String(highway || "").toLowerCase());
}

function addRoadSegment(network, fromId, toId) {
  if (!fromId || !toId || fromId === toId) return;
  const from = network.nodes.get(fromId);
  const to = network.nodes.get(toId);
  if (!from || !to) return;
  const segmentMeters = distanceMeters(from, to);
  if (!(segmentMeters > 0.3)) return;

  const directedForward = `${fromId}->${toId}`;
  const directedReverse = `${toId}->${fromId}`;
  if (!network.directedKeys.has(directedForward)) {
    if (!network.adjacency.has(fromId)) network.adjacency.set(fromId, []);
    network.adjacency.get(fromId).push({ toId, distance_m: segmentMeters });
    network.directedKeys.add(directedForward);
  }
  if (!network.directedKeys.has(directedReverse)) {
    if (!network.adjacency.has(toId)) network.adjacency.set(toId, []);
    network.adjacency.get(toId).push({ toId: fromId, distance_m: segmentMeters });
    network.directedKeys.add(directedReverse);
  }

  const undirectedKey = [fromId, toId].sort().join("<->");
  if (!network.segmentKeys.has(undirectedKey)) {
    network.segments.push({ fromId, toId, distance_m: segmentMeters });
    network.segmentKeys.add(undirectedKey);
    network.segmentCount += 1;
  }
}

function buildPatrolRoutesFromOsm() {
  if (!existsSync(mapPath)) return [];
  try {
    const osmText = readFileSync(mapPath, "utf8");
    const nodeMap = parseOsmNodes(osmText);
    const roadWays = parseOsmRoadWays(osmText, nodeMap)
      .filter((road) => road.points.length >= 4)
      .filter((road) => !["footway", "path", "steps", "cycleway"].includes(road.highway))
      .sort((a, b) => routeLengthMeters(b.points) - routeLengthMeters(a.points));

    return roadWays
      .slice(0, Math.max(3, Math.min(6, roadWays.length)))
      .map((road) => densifyRoute(makeLoopRoute(road.points), 2))
      .filter((points) => points.length >= 8);
  } catch (error) {
    console.warn(`[SIM] Failed to derive patrol routes from ${mapPath}: ${error.message}`);
    return [];
  }
}

function parseOsmNodes(osmText) {
  const nodes = new Map();
  const nodeRegex = /<node\b([^>]*?)\/>|<node\b([^>]*?)>([\s\S]*?)<\/node>/g;
  for (const match of osmText.matchAll(nodeRegex)) {
    const attrs = match[1] || match[2] || "";
    const id = attrValue(attrs, "id");
    const lat = Number(attrValue(attrs, "lat"));
    const lon = Number(attrValue(attrs, "lon"));
    if (!id || !Number.isFinite(lat) || !Number.isFinite(lon)) continue;
    nodes.set(id, { lat, lon });
  }
  return nodes;
}

function parseOsmRoadWays(osmText, nodeMap) {
  const roads = [];
  const wayRegex = /<way\b([^>]*?)>([\s\S]*?)<\/way>/g;
  for (const match of osmText.matchAll(wayRegex)) {
    const body = match[2] || "";
    const highwayMatch = body.match(/<tag\b[^>]*k="highway"[^>]*v="([^"]+)"/);
    if (!highwayMatch) continue;
    const refs = Array.from(body.matchAll(/<nd\b[^>]*ref="([^"]+)"/g)).map((item) => item[1]);
    const points = refs.map((ref) => nodeMap.get(ref)).filter(Boolean);
    if (points.length < 2) continue;
    roads.push({ highway: highwayMatch[1], refs, points });
  }
  return roads;
}

function attrValue(attrs, key) {
  const match = attrs.match(new RegExp(`${key}="([^"]+)"`));
  return match ? match[1] : "";
}

function routeLengthMeters(points) {
  let total = 0;
  for (let index = 1; index < points.length; index += 1) {
    total += distanceMeters(points[index - 1], points[index]);
  }
  return total;
}

function makeLoopRoute(points) {
  if (!points.length) return [];
  const reversed = points.slice(0, -1).reverse();
  return [...points, ...reversed];
}

function densifyRoute(points, stepMeters) {
  if (points.length < 2) return points.map((point) => ({ ...point }));
  const densified = [{ ...points[0] }];
  for (let index = 1; index < points.length; index += 1) {
    const start = points[index - 1];
    const end = points[index];
    const segmentDistance = distanceMeters(start, end);
    const segments = Math.max(1, Math.ceil(segmentDistance / stepMeters));
    for (let part = 1; part <= segments; part += 1) {
      const t = part / segments;
      densified.push({
        lat: roundCoord(start.lat + (end.lat - start.lat) * t),
        lon: roundCoord(start.lon + (end.lon - start.lon) * t)
      });
    }
  }
  return densified;
}

function roundCoord(value) {
  return Number(value.toFixed(7));
}

function buildInitialManualRoadState(pose, vehicleIndex = 0) {
  const snapped = snapPoseToRoadNetwork(pose, vehicleIndex);
  return snapped || null;
}

function ensureManualRoadState(vehicle) {
  if (!vehicle.manualRoadState) {
    vehicle.manualRoadState = snapPoseToRoadNetwork(vehicle.pose, 0);
  }
  return vehicle.manualRoadState;
}

function snapPoseToRoadNetwork(pose, vehicleIndex = 0) {
  if (!roadNetwork.segmentCount) return null;
  let best = null;
  for (const segment of roadNetwork.segments) {
    const from = roadNetwork.nodes.get(segment.fromId);
    const to = roadNetwork.nodes.get(segment.toId);
    if (!from || !to) continue;
    const projection = projectPointOnSegment(pose, from, to);
    if (!best || projection.distance_m < best.distance_m) {
      best = { ...projection, ...segment, from, to };
    }
  }
  if (!best) return null;
  const forwardHeading = bearingDeg(best.from, best.to);
  const reverseHeading = bearingDeg(best.to, best.from);
  const heading = Number.isFinite(pose?.heading_deg) ? pose.heading_deg : forwardHeading;
  const forwardDelta = angleDeltaAbsDeg(heading, forwardHeading);
  const reverseDelta = angleDeltaAbsDeg(heading, reverseHeading);
  const chooseForward = Math.abs(forwardDelta - reverseDelta) < 5
    ? vehicleIndex % 2 === 0
    : forwardDelta <= reverseDelta;
  return {
    fromId: chooseForward ? best.fromId : best.toId,
    toId: chooseForward ? best.toId : best.fromId,
    edgeMeters: best.distance_m_segment,
    progressMeters: chooseForward ? best.along_m : (best.distance_m_segment - best.along_m)
  };
}

function projectPointOnSegment(point, from, to) {
  const latScale = 111320;
  const lonScale = Math.cos(((from.lat + to.lat + Number(point?.lat || from.lat)) / 3) * Math.PI / 180) * latScale;
  const ax = from.lon * lonScale;
  const ay = from.lat * latScale;
  const bx = to.lon * lonScale;
  const by = to.lat * latScale;
  const px = Number(point?.lon || from.lon) * lonScale;
  const py = Number(point?.lat || from.lat) * latScale;
  const abx = bx - ax;
  const aby = by - ay;
  const apx = px - ax;
  const apy = py - ay;
  const ab2 = abx * abx + aby * aby;
  const rawT = ab2 > 0 ? (apx * abx + apy * aby) / ab2 : 0;
  const t = Math.max(0, Math.min(1, rawT));
  const projX = ax + abx * t;
  const projY = ay + aby * t;
  return {
    along_m: Math.hypot(projX - ax, projY - ay),
    distance_m: Math.hypot(px - projX, py - projY),
    distance_m_segment: Math.hypot(abx, aby)
  };
}

function interpolatePose(from, to, t) {
  return {
    lat: roundCoord(from.lat + (to.lat - from.lat) * t),
    lon: roundCoord(from.lon + (to.lon - from.lon) * t),
    heading_deg: bearingDeg(from, to)
  };
}

function reverseManualRoadState(state) {
  if (!state) return null;
  return {
    fromId: state.toId,
    toId: state.fromId,
    edgeMeters: state.edgeMeters,
    progressMeters: Math.max(0, Number(state.edgeMeters || 0) - Number(state.progressMeters || 0))
  };
}

function updatePoseFromManualRoadState(vehicle) {
  const state = vehicle.manualRoadState;
  if (!state) return false;
  const from = roadNetwork.nodes.get(state.fromId);
  const to = roadNetwork.nodes.get(state.toId);
  if (!from || !to) return false;
  const edgeMeters = Math.max(0.001, Number(state.edgeMeters || distanceMeters(from, to)));
  const progress = Math.max(0, Math.min(edgeMeters, Number(state.progressMeters || 0)));
  const t = progress / edgeMeters;
  vehicle.pose = interpolatePose(from, to, t);
  return true;
}

function turnPreferenceFromSteer(steer) {
  if (steer <= -0.25) return "left";
  if (steer >= 0.25) return "right";
  return "straight";
}

function moveVehicleAlongRoadNetwork(vehicle, requestedTurn = "straight", stepMeters = 4.0) {
  let state = ensureManualRoadState(vehicle);
  if (!state) return { ok: false, reason: "no_drive_network_available" };

  let remaining = stepMeters;
  let turnConsumed = false;
  while (remaining > 1e-6) {
    const from = roadNetwork.nodes.get(state.fromId);
    const to = roadNetwork.nodes.get(state.toId);
    if (!from || !to) return { ok: false, reason: "no_drive_network_available" };
    const edgeMeters = Math.max(0.001, Number(state.edgeMeters || distanceMeters(from, to)));
    state.edgeMeters = edgeMeters;
    const available = edgeMeters - Number(state.progressMeters || 0);

    if (remaining < available) {
      state.progressMeters += remaining;
      remaining = 0;
      break;
    }

    state.progressMeters = edgeMeters;
    remaining -= available;
    const nextEdge = chooseNextRoadEdge(state.toId, state.fromId, requestedTurn);
    if (!nextEdge) {
      remaining = 0;
      break;
    }
    turnConsumed = turnConsumed || nextEdge.turnConsumed;
    state = nextEdge;
  }

  vehicle.manualRoadState = state;
  updatePoseFromManualRoadState(vehicle);
  return {
    ok: true,
    distance_m: round(stepMeters - remaining, 1),
    turnConsumed
  };
}

function chooseNextRoadEdge(nodeId, previousNodeId, turnPreference) {
  const options = (roadNetwork.adjacency.get(nodeId) || []).filter((edge) => edge.toId !== previousNodeId);
  if (!options.length) {
    if (!previousNodeId) return null;
    const from = roadNetwork.nodes.get(nodeId);
    const to = roadNetwork.nodes.get(previousNodeId);
    if (!from || !to) return null;
    return {
      fromId: nodeId,
      toId: previousNodeId,
      edgeMeters: distanceMeters(from, to),
      progressMeters: 0,
      turnConsumed: false
    };
  }

  const currentFrom = roadNetwork.nodes.get(previousNodeId);
  const currentNode = roadNetwork.nodes.get(nodeId);
  if (!currentFrom || !currentNode) return null;
  const currentHeading = bearingDeg(currentFrom, currentNode);
  const ranked = options.map((edge) => {
    const nextNode = roadNetwork.nodes.get(edge.toId);
    const nextHeading = nextNode ? bearingDeg(currentNode, nextNode) : currentHeading;
    const delta = signedAngleDeltaDeg(currentHeading, nextHeading);
    return { ...edge, delta };
  });

  let chosen = null;
  if (turnPreference === "left") {
    const leftOptions = ranked.filter((edge) => edge.delta > 10).sort((a, b) => b.delta - a.delta);
    chosen = leftOptions[0] || ranked.slice().sort((a, b) => Math.abs(a.delta) - Math.abs(b.delta))[0];
  } else if (turnPreference === "right") {
    const rightOptions = ranked.filter((edge) => edge.delta < -10).sort((a, b) => a.delta - b.delta);
    chosen = rightOptions[0] || ranked.slice().sort((a, b) => Math.abs(a.delta) - Math.abs(b.delta))[0];
  } else {
    chosen = ranked.slice().sort((a, b) => Math.abs(a.delta) - Math.abs(b.delta))[0];
  }

  if (!chosen) return null;
  return {
    fromId: nodeId,
    toId: chosen.toId,
    edgeMeters: chosen.distance_m,
    progressMeters: 0,
    turnConsumed: turnPreference !== "straight" && ranked.length > 1
  };
}

function advanceVehicle(vehicle) {
  if (!vehicle.online) return;
  if (vehicle.currentTask?.state === "paused") return;
  if (vehicle.routeMode === "idle" || vehicle.route.length < 2) return;

  const routeTotalMeters = routeLengthMeters(vehicle.route);
  vehicle.routeTotalMeters = routeTotalMeters;
  if (routeTotalMeters <= 0) return;

  const metersPerTick = Math.max(0.25, vehicle.speedKph * 1000 / 3600 * (publishIntervalMs / 1000));
  let nextDistance = vehicle.routeDistanceMeters + metersPerTick;

  if (vehicle.routeMode === "task") {
    nextDistance = Math.min(routeTotalMeters, nextDistance);
  } else {
    nextDistance = nextDistance % routeTotalMeters;
  }

  const located = locatePoseOnRoute(vehicle.route, nextDistance);
  vehicle.routeDistanceMeters = nextDistance;
  vehicle.waypointIndex = located.segmentIndex;
  vehicle.pose = located.pose;
  vehicle.heartbeatSeq += 1;

  vehicle.batterySoc += vehicle.batteryDirection * (vehicle.currentTask ? 0.5 : 0.2);
  if (vehicle.batterySoc <= 28) {
    vehicle.batteryDirection = 1;
    vehicle.healthState = "needs_charge";
    vehicle.mode = "return_to_base";
  } else if (vehicle.batterySoc >= 95) {
    vehicle.batteryDirection = -1;
    vehicle.healthState = "nominal";
    if (!vehicle.currentTask) vehicle.mode = "standby";
  } else if (vehicle.currentTask) {
    vehicle.mode = "mission";
    vehicle.healthState = "working";
  } else {
    vehicle.mode = vehicle.routeMode === "patrol" ? "patrol" : "standby";
    vehicle.healthState = "nominal";
  }
}

async function updateActiveTask(vehicle) {
  if (!vehicle.currentTask || !vehicle.online) return;

  vehicle.currentTask.progress = routeProgress(vehicle);
  vehicle.currentTask.status = vehicle.currentTask.progress >= 100 ? "Completed" : "Running";

  if (hasTaskFailFault(vehicle) && vehicle.currentTask.progress >= 35) {
    const taskId = vehicle.currentTask.task_id;
    vehicle.currentTask.status = "Failed";
    vehicle.healthState = "task_failure";
    vehicle.mode = "fault";
    await postJson(`/api/tasks/${taskId}/events`, {
      node_id: vehicle.node_id,
      type: "task.failed",
      status: "Failed",
      progress: vehicle.currentTask.progress,
      message: `Vehicle ${vehicle.node_id} injected a simulated mission failure`
    }).catch((error) => {
      console.error(`[SIM] Failed to report task failure for ${taskId}:`, error.message);
    });
    await publishEvent(vehicle, "task.failed", {
      task_id: taskId,
      progress: vehicle.currentTask.progress,
      result: "simulated_failure"
    });
    vehicle.currentTask = null;
    vehicle.routeMode = "idle";
    await publishStatus(vehicle, "task.failed");
    await publishTelemetry(vehicle);
    return;
  }

  if (vehicle.currentTask.progress >= 100 || vehicle.routeDistanceMeters >= vehicle.routeTotalMeters) {
    const taskId = vehicle.currentTask.task_id;
    await postJson(`/api/tasks/${taskId}/events`, {
      node_id: vehicle.node_id,
      type: "task.completed",
      status: "Completed",
      progress: 100,
      message: `Vehicle ${vehicle.node_id} reached the selected destination`
    }).catch((error) => {
      console.error(`[SIM] Failed to report task completion for ${taskId}:`, error.message);
    });
    await publishEvent(vehicle, "task.completed", {
      task_id: taskId,
      progress: 100,
      result: "success"
    });
    vehicle.currentTask = null;
    vehicle.routeMode = "idle";
    vehicle.waypointIndex = Math.max(0, Math.min(vehicle.waypointIndex, Math.max(0, vehicle.route.length - 2)));
    vehicle.mode = "standby";
    vehicle.healthState = "nominal";
    await publishStatus(vehicle, "task.completed");
    return;
  }

  await postJson(`/api/tasks/${vehicle.currentTask.task_id}/events`, {
    node_id: vehicle.node_id,
    type: "task.progress",
    status: "Running",
    progress: vehicle.currentTask.progress,
    message: `Vehicle ${vehicle.node_id} is moving along the planned road path`
  }).catch((error) => {
    console.error(`[SIM] Failed to report task progress for ${vehicle.currentTask.task_id}:`, error.message);
  });
}

async function pollQueuedCommands(vehicle) {
  const commands = await fetchJson(`/api/nodes/${encodeURIComponent(vehicle.node_id)}/commands`).catch((error) => {
    console.error(`[SIM] Failed to fetch queued commands for ${vehicle.node_id}:`, error.message);
    return [];
  });

  for (const command of commands) {
    if (command.type === "mode") {
      vehicle.mode = String(command.payload?.mode || "auto");
      await publishEvent(vehicle, "vehicle.mode.changed", { mode: vehicle.mode, source: "http_queue" });
      continue;
    }

    if (command.type === "ota") {
      vehicle.software_version = String(command.payload?.version || vehicle.software_version);
      await publishEvent(vehicle, "vehicle.ota.applied", { version: vehicle.software_version, source: "http_queue" });
      continue;
    }

    if (command.type === "rtk") {
      vehicle.positioningRtk = Boolean(command.payload?.enabled);
      await publishEvent(vehicle, "vehicle.rtk.changed", { enabled: vehicle.positioningRtk, source: "http_queue" });
      continue;
    }

    if (command.type === "control") {
      await handleRemoteControlCommand(vehicle, command.payload || {}, "http_queue");
    }
  }
}

async function handleRemoteControlCommand(vehicle, payload, source) {
  const commandId = payload?.command_id || null;
  const throttle = Number(payload?.throttle || 0);
  const steer = Number(payload?.steer || 0);
  if (!vehicle.online) {
    await publishEvent(vehicle, "vehicle.control.rejected", {
      command_id: commandId,
      throttle,
      steer,
      reason: "vehicle_offline",
      source
    });
    return;
  }
  if (vehicle.currentTask || vehicle.routeMode === "task") {
    vehicle.currentTask = null;
    vehicle.routeMode = "idle";
    vehicle.route = [{ lat: vehicle.pose.lat, lon: vehicle.pose.lon }];
    vehicle.routeDistanceMeters = 0;
    vehicle.routeTotalMeters = 0;
    vehicle.manualRoadState = snapPoseToRoadNetwork(vehicle.pose, 0);
  }
  const requestedTurn = turnPreferenceFromSteer(steer);
  if (Math.abs(throttle) < 0.01 && requestedTurn !== "straight") {
    vehicle.pendingTurn = requestedTurn;
    vehicle.mode = "manual-road";
    await publishEvent(vehicle, "vehicle.control.applied", {
      command_id: commandId,
      throttle,
      steer,
      result: "turn_intent_updated",
      turn: requestedTurn,
      source
    });
    return;
  }
  if (Math.abs(throttle) < 0.01) {
    vehicle.pendingTurn = "straight";
    vehicle.mode = "standby";
    await publishEvent(vehicle, "vehicle.control.applied", {
      command_id: commandId,
      throttle,
      steer,
      result: "hold_position",
      source
    });
    return;
  }

  if (throttle < 0) {
    vehicle.manualRoadState = reverseManualRoadState(ensureManualRoadState(vehicle));
    updatePoseFromManualRoadState(vehicle);
  }

  const turnToUse = requestedTurn !== "straight" ? requestedTurn : (vehicle.pendingTurn || "straight");
  const moved = moveVehicleAlongRoadNetwork(vehicle, turnToUse, 4.0);
  if (!moved.ok) {
    await publishEvent(vehicle, "vehicle.control.rejected", {
      command_id: commandId,
      throttle,
      steer,
      reason: moved.reason,
      source
    });
    return;
  }

  vehicle.pendingTurn = moved.turnConsumed ? "straight" : turnToUse;
  vehicle.mode = "manual-route";
  await publishEvent(vehicle, "vehicle.control.applied", {
    command_id: commandId,
    throttle,
    steer,
    distance_m: moved.distance_m,
    turn: turnToUse,
    turn_consumed: moved.turnConsumed,
    source
  });
}

function handlePowerCommand(vehicle, payload) {
  const commandId = payload?.command_id || null;
  const power = String(payload?.power || payload?.state || "on").toLowerCase();
  vehicle.powerOn = power !== "off";
  vehicle.online = vehicle.powerOn && !vehicle.faultOfflineActive;
  vehicle.mode = vehicle.online ? (vehicle.currentTask ? "mission" : "standby") : "offline";
  if (!vehicle.powerOn) {
    vehicle.currentTask = null;
    vehicle.routeMode = "idle";
    vehicle.route = [{ lat: vehicle.pose.lat, lon: vehicle.pose.lon }];
    vehicle.routeDistanceMeters = 0;
    vehicle.routeTotalMeters = 0;
    vehicle.waypointIndex = 0;
    vehicle.healthState = "powered_off";
  } else if (!vehicle.currentTask && !vehicle.faultOfflineActive) {
    vehicle.healthState = "nominal";
  }
  publishStatus(vehicle, "cmd.power").catch((error) => {
    console.error(`[SIM] Failed to publish power status for ${vehicle.node_id}:`, error.message);
  });
  publishEvent(vehicle, "vehicle.power.changed", {
    command_id: commandId,
    power,
    source: "mqtt"
  }).catch((error) => {
    console.error(`[SIM] Failed to publish power event for ${vehicle.node_id}:`, error.message);
  });
  publishTelemetry(vehicle).catch((error) => {
    console.error(`[SIM] Failed to publish power telemetry for ${vehicle.node_id}:`, error.message);
  });
  console.log(`[SIM] ${vehicle.node_id} power -> ${power}`);
}

function handleNavigationTask(vehicle, payloadText) {
  if (!vehicle.online) {
    publishEvent(vehicle, "task.rejected", {
      reason: "vehicle_offline",
      source: "mqtt"
    }).catch(() => {});
    return;
  }
  const parsed = safeJson(payloadText);
  const taskIdMatch = payloadText.match(/task[_-]?id["'\s:]+([A-Za-z0-9._-]+)/i);
  const taskId = parsed.task_id || parsed.taskId || taskIdMatch?.[1] || `mqtt_nav_${Date.now()}`;
  const routePoints = normalizeRoutePoints(parsed.route_points);
  const destination = parsed.destination && Number.isFinite(Number(parsed.destination.lat)) && Number.isFinite(Number(parsed.destination.lon))
    ? { lat: Number(parsed.destination.lat), lon: Number(parsed.destination.lon) }
    : null;

  const taskRoute = routePoints.length >= 2
    ? routePoints
    : buildFallbackRoute(vehicle.pose, destination || vehicle.patrolRoute[(vehicle.waypointIndex + 2) % vehicle.patrolRoute.length]);

  vehicle.route = taskRoute.map((point) => ({ ...point }));
  vehicle.routeMode = "task";
  vehicle.waypointIndex = 0;
  vehicle.routeDistanceMeters = 0;
  vehicle.routeTotalMeters = routeLengthMeters(vehicle.route);
  vehicle.pose = {
    ...vehicle.route[0],
    heading_deg: bearingDeg(vehicle.route[0], vehicle.route[1] || vehicle.route[0])
  };
  vehicle.currentTask = {
    task_id: taskId,
    status: "Running",
    progress: 0,
    state: "running",
    destination: destination || vehicle.route[vehicle.route.length - 1]
  };
  vehicle.mode = "mission";
  vehicle.healthState = "working";

  postJson(`/api/tasks/${taskId}/events`, {
    node_id: vehicle.node_id,
    type: "task.accepted",
    status: "Accepted",
    progress: 0,
    message: `Vehicle ${vehicle.node_id} accepted navigation task`
  }).catch(() => {});

  publishStatus(vehicle, "cmd.navigation").catch((error) => {
    console.error(`[SIM] Failed to publish navigation status for ${vehicle.node_id}:`, error.message);
  });
  publishEvent(vehicle, "task.received", {
    task_id: taskId,
    mission_type: "navigation",
    route_point_count: vehicle.route.length,
    source: "mqtt"
  }).catch((error) => {
    console.error(`[SIM] Failed to publish navigation event for ${vehicle.node_id}:`, error.message);
  });
  console.log(`[SIM] ${vehicle.node_id} received navigation task ${taskId} with ${vehicle.route.length} route points`);
}

async function publishTelemetry(vehicle, options = {}) {
  if (vehicle.faultOfflineActive && !options.force) return;
  if (shouldDropPublish() && !options.force) return;
  const payload = {
    node_id: vehicle.node_id,
    vehicle_id: vehicle.node_id,
    source: "fleet_sim",
    mode: vehicle.mode,
    pose: {
      lat: vehicle.pose.lat,
      lon: vehicle.pose.lon,
      heading_deg: vehicle.pose.heading_deg || 0
    },
    battery: {
      soc: round(vehicle.batterySoc, 1),
      charging: vehicle.batteryDirection > 0
    },
    health: {
      state: vehicle.healthState
    },
    positioning: {
      rtk: vehicle.positioningRtk,
      gnss_lost: faultGnssLossIds.has(vehicle.node_id)
    },
    software_version: vehicle.software_version,
    task: vehicle.currentTask
      ? {
          task_id: vehicle.currentTask.task_id,
          status: vehicle.currentTask.status,
          progress: vehicle.currentTask.progress
        }
      : null,
    remote_manual: {
      road_ready: Boolean(vehicle.manualRoadState),
      pending_turn: vehicle.pendingTurn || "straight"
    },
    route: {
      available: vehicle.route.length >= 2 && vehicle.routeTotalMeters > 0,
      total_m: round(vehicle.routeTotalMeters, 1),
      distance_m: round(vehicle.routeDistanceMeters, 1),
      progress_pct: routeProgress(vehicle)
    },
    online: vehicle.online,
    speed_kph: vehicle.online ? round(vehicle.speedKph, 1) : 0,
    timestamp: new Date().toISOString()
  };

  await maybeFaultDelay(vehicle);
  await mqttPublish(vehicle, "telemetry", payload, { qos: 0 });
  await postJson("/api/telemetry", payload);
}

async function publishStatus(vehicle, reason, options = {}) {
  if (vehicle.faultOfflineActive && !options.force) return;
  if (shouldDropPublish() && !options.force) return;
  const payload = {
    node_id: vehicle.node_id,
    vehicle_id: vehicle.node_id,
    online: vehicle.online,
    mode: vehicle.mode,
    battery_soc: round(vehicle.batterySoc, 1),
    health_state: vehicle.healthState,
    current_task_id: vehicle.currentTask?.task_id || null,
    reason,
    timestamp: new Date().toISOString()
  };
  await maybeFaultDelay(vehicle);
  await mqttPublish(vehicle, "status", payload, { qos: 1 });
}

async function publishEvent(vehicle, eventType, extra = {}, options = {}) {
  if (vehicle.faultOfflineActive && !options.force) return;
  if (shouldDropPublish() && !options.force) return;
  const payload = {
    node_id: vehicle.node_id,
    vehicle_id: vehicle.node_id,
    event_type: eventType,
    timestamp: new Date().toISOString(),
    ...extra
  };
  await maybeFaultDelay(vehicle);
  await mqttPublish(vehicle, "event", payload, { qos: 1 });
}

async function enterOfflineFault(vehicle) {
  if (vehicle.faultOfflineActive) return;
  vehicle.faultOfflineActive = true;
  vehicle.online = false;
  vehicle.mode = "offline";
  vehicle.healthState = "offline_fault";
  vehicle.currentTask = null;
  vehicle.routeMode = "idle";
  vehicle.route = [{ lat: vehicle.pose.lat, lon: vehicle.pose.lon }];
  vehicle.routeDistanceMeters = 0;
  vehicle.routeTotalMeters = 0;
  vehicle.waypointIndex = 0;

  if (vehicle.mqttClient?.connected) {
    await publishStatus(vehicle, "fault.offline", { force: true }).catch(() => {});
    await publishEvent(vehicle, "vehicle.offline.injected", {
      reason: "simulated_offline"
    }, { force: true }).catch(() => {});
  }

  await disconnectVehicleMqttClient(vehicle);
}

async function exitOfflineFault(vehicle) {
  if (!vehicle.faultOfflineActive) return;
  vehicle.faultOfflineActive = false;
  vehicle.online = vehicle.powerOn;
  vehicle.mode = vehicle.online ? "standby" : "offline";
  vehicle.healthState = vehicle.online ? "nominal" : "powered_off";
  if (vehicle.powerOn && !vehicle.mqttClient) {
    attachVehicleMqttClient(vehicle);
  }
}

function disconnectVehicleMqttClient(vehicle) {
  return new Promise((resolveDisconnect) => {
    const client = vehicle.mqttClient;
    vehicle.mqttClient = null;
    if (!client) {
      resolveDisconnect();
      return;
    }
    client.end(true, resolveDisconnect);
  });
}

function mqttPublish(vehicle, suffix, payload, options = {}) {
  return new Promise((resolvePublish, rejectPublish) => {
    const client = vehicle?.mqttClient;
    const topic = topicFor(vehicle.node_id, suffix);
    if (!client?.connected) {
      rejectPublish(new Error("MQTT client is not connected"));
      return;
    }
    client.publish(topic, JSON.stringify(payload), options, (error) => {
      if (error) rejectPublish(error);
      else resolvePublish();
    });
  });
}

function postJson(path, payload) {
  const target = new URL(path, apiBaseUrl);
  const body = JSON.stringify(payload);
  return new Promise((resolveRequest, rejectRequest) => {
    const req = http.request(target, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "content-length": Buffer.byteLength(body)
      }
    }, (res) => {
      const chunks = [];
      res.on("data", (chunk) => chunks.push(chunk));
      res.on("end", () => {
        if (res.statusCode >= 200 && res.statusCode < 300) {
          resolveRequest({ status: res.statusCode });
          return;
        }
        rejectRequest(new Error(`HTTP ${res.statusCode}: ${Buffer.concat(chunks).toString("utf8")}`));
      });
    });
    req.on("error", rejectRequest);
    req.write(body);
    req.end();
  });
}

function fetchJson(path) {
  const target = new URL(path, apiBaseUrl);
  return new Promise((resolveRequest, rejectRequest) => {
    const req = http.request(target, { method: "GET" }, (res) => {
      const chunks = [];
      res.on("data", (chunk) => chunks.push(chunk));
      res.on("end", () => {
        const text = Buffer.concat(chunks).toString("utf8");
        if (res.statusCode >= 200 && res.statusCode < 300) {
          try {
            resolveRequest(text ? JSON.parse(text) : null);
          } catch (error) {
            rejectRequest(error);
          }
          return;
        }
        rejectRequest(new Error(`HTTP ${res.statusCode}: ${text}`));
      });
    });
    req.on("error", rejectRequest);
    req.end();
  });
}

function topicFor(vehicleId, suffix) {
  return `${topicPrefix}/${vehicleId}/${suffix}`;
}

function safeJson(text) {
  try {
    return JSON.parse(text);
  } catch {
    return {};
  }
}

function normalizeRoutePoints(routePoints) {
  if (!Array.isArray(routePoints)) return [];
  return routePoints
    .map((point) => ({
      lat: Number(point.lat),
      lon: Number(point.lon)
    }))
    .filter((point) => Number.isFinite(point.lat) && Number.isFinite(point.lon));
}

function buildFallbackRoute(from, to) {
  return [
    { lat: Number(from.lat), lon: Number(from.lon) },
    { lat: Number((from.lat + to.lat) / 2), lon: Number((from.lon + to.lon) / 2) },
    { lat: Number(to.lat), lon: Number(to.lon) }
  ];
}

function distanceMeters(a, b) {
  const latScale = 111320;
  const lonScale = Math.cos(((a.lat + b.lat) / 2) * Math.PI / 180) * latScale;
  const dx = (b.lon - a.lon) * lonScale;
  const dy = (b.lat - a.lat) * latScale;
  return Math.hypot(dx, dy);
}

function routeProgress(vehicle) {
  if (!vehicle.routeTotalMeters) return 100;
  return Math.max(0, Math.min(100, round((vehicle.routeDistanceMeters / vehicle.routeTotalMeters) * 100, 0)));
}

function locatePoseOnRoute(route, targetDistanceMeters) {
  if (route.length < 2) {
    return {
      segmentIndex: 0,
      pose: {
        ...route[0],
        heading_deg: 0
      }
    };
  }

  let accumulated = 0;
  for (let index = 1; index < route.length; index += 1) {
    const start = route[index - 1];
    const end = route[index];
    const segmentMeters = distanceMeters(start, end);
    if (segmentMeters <= 0) continue;
    const nextAccumulated = accumulated + segmentMeters;
    if (targetDistanceMeters <= nextAccumulated || index === route.length - 1) {
      const localMeters = Math.max(0, targetDistanceMeters - accumulated);
      const t = Math.max(0, Math.min(1, localMeters / segmentMeters));
      return {
        segmentIndex: index - 1,
        pose: {
          lat: roundCoord(start.lat + (end.lat - start.lat) * t),
          lon: roundCoord(start.lon + (end.lon - start.lon) * t),
          heading_deg: bearingDeg(start, end)
        }
      };
    }
    accumulated = nextAccumulated;
  }

  const last = route[route.length - 1];
  const prev = route[route.length - 2];
  return {
    segmentIndex: Math.max(0, route.length - 2),
    pose: {
      ...last,
      heading_deg: bearingDeg(prev, last)
    }
  };
}

function escapeRegExp(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function round(value, digits = 1) {
  return Number(value.toFixed(digits));
}

function clamp01(value) {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(1, value));
}

function csvSet(value) {
  return new Set(String(value || "").split(",").map((item) => item.trim()).filter(Boolean));
}

function arraySet(value) {
  if (!Array.isArray(value)) return new Set();
  return new Set(value.map((item) => String(item || "").trim()).filter(Boolean));
}

function hasOfflineFault(vehicle) {
  return faultState.profile.offlineIds.has(vehicle.node_id);
}

function hasTaskFailFault(vehicle) {
  return faultState.profile.taskFailIds.has(vehicle.node_id);
}

function faultDelayForVehicle(vehicle) {
  if (!vehicle) return 0;
  const { delayMs, delayIds } = faultState.profile;
  if (delayMs <= 0) return 0;
  if (!delayIds.size || delayIds.has(vehicle.node_id)) return delayMs;
  return 0;
}

function reloadFaultProfile(force = false) {
  let nextMtimeMs = null;
  if (existsSync(faultFilePath)) {
    try {
      nextMtimeMs = statSync(faultFilePath).mtimeMs;
    } catch {
      nextMtimeMs = null;
    }
  }

  if (!force && nextMtimeMs === faultState.lastMtimeMs) return;
  faultState.lastMtimeMs = nextMtimeMs;
  faultState.profile = loadFaultProfileFromSources();

  const fingerprint = faultFingerprint(faultState.profile);
  if (fingerprint !== faultState.lastFingerprint) {
    faultState.lastFingerprint = fingerprint;
    logFaultProfile("[SIM] Fault injection reloaded");
  }
}

function loadFaultProfileFromSources() {
  const profile = {
    delayMs: defaultFaultDelayMs,
    delayIds: new Set(defaultFaultDelayIds),
    offlineIds: new Set(defaultFaultOfflineIds),
    taskFailIds: new Set(defaultFaultTaskFailIds)
  };

  if (!existsSync(faultFilePath)) return profile;

  try {
    const raw = JSON.parse(readFileSync(faultFilePath, "utf8"));
    if (Number.isFinite(Number(raw.delay_ms ?? raw.delayMs))) {
      profile.delayMs = Math.max(0, Number(raw.delay_ms ?? raw.delayMs));
    }
    if ("delay_vehicle_ids" in raw || "delay_ids" in raw) {
      profile.delayIds = arraySet(raw.delay_vehicle_ids ?? raw.delay_ids);
    }
    if ("offline_vehicle_ids" in raw || "offline_ids" in raw) {
      profile.offlineIds = arraySet(raw.offline_vehicle_ids ?? raw.offline_ids);
    }
    if ("task_fail_vehicle_ids" in raw || "task_fail_ids" in raw || "task_failure_ids" in raw) {
      profile.taskFailIds = arraySet(raw.task_fail_vehicle_ids ?? raw.task_fail_ids ?? raw.task_failure_ids);
    }

    if (raw.vehicles && typeof raw.vehicles === "object") {
      for (const [vehicleId, flags] of Object.entries(raw.vehicles)) {
        if (!flags || typeof flags !== "object") continue;
        applyBooleanFaultOverride(profile.delayIds, vehicleId, flags.delay);
        applyBooleanFaultOverride(profile.offlineIds, vehicleId, flags.offline);
        applyBooleanFaultOverride(profile.taskFailIds, vehicleId, flags.task_failure ?? flags.taskFailure);
      }
    }
  } catch (error) {
    console.error(`[SIM] Failed to parse ${faultFilePath}:`, error.message);
  }

  return profile;
}

function applyBooleanFaultOverride(targetSet, vehicleId, enabled) {
  if (enabled === true) targetSet.add(vehicleId);
  if (enabled === false) targetSet.delete(vehicleId);
}

function faultFingerprint(profile) {
  return JSON.stringify({
    delayMs: profile.delayMs,
    delayIds: Array.from(profile.delayIds).sort(),
    offlineIds: Array.from(profile.offlineIds).sort(),
    taskFailIds: Array.from(profile.taskFailIds).sort()
  });
}

function logFaultProfile(prefix) {
  const delayTargets = Array.from(faultState.profile.delayIds).join(",") || (faultState.profile.delayMs > 0 ? "all vehicles" : "none");
  console.log(
    `${prefix}: delay=${faultState.profile.delayMs}ms on ${delayTargets}, ` +
    `offline=${Array.from(faultState.profile.offlineIds).join(",") || "none"}, ` +
    `gnss_loss=${Array.from(faultGnssLossIds).join(",") || "none"}, ` +
    `task_fail=${Array.from(faultState.profile.taskFailIds).join(",") || "none"}`
  );
}

function sleep(ms) {
  return new Promise((resolveSleep) => setTimeout(resolveSleep, ms));
}

function bearingDeg(from, to) {
  if (!from || !to) return 0;
  const lat1 = toRad(from.lat);
  const lat2 = toRad(to.lat);
  const dLon = toRad(to.lon - from.lon);
  const y = Math.sin(dLon) * Math.cos(lat2);
  const x = Math.cos(lat1) * Math.sin(lat2) - Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLon);
  return round((toDeg(Math.atan2(y, x)) + 360) % 360, 1);
}

function signedAngleDeltaDeg(fromDeg, toDegValue) {
  let delta = (toDegValue - fromDeg + 540) % 360 - 180;
  if (delta <= -180) delta += 360;
  return delta;
}

function angleDeltaAbsDeg(fromDeg, toDegValue) {
  return Math.abs(signedAngleDeltaDeg(fromDeg, toDegValue));
}

function toRad(value) {
  return value * Math.PI / 180;
}

function toDeg(value) {
  return value * 180 / Math.PI;
}

function shutdown() {
  if (shuttingDown) return;
  shuttingDown = true;
  clearInterval(timer);
  console.log("[SIM] Shutting down fleet simulator...");
  Promise.all(fleet.map((vehicle) => {
    vehicle.online = false;
    vehicle.mode = "offline";
    return publishStatus(vehicle, "sim.shutdown").catch(() => {});
  })).finally(() => {
    let remaining = fleet.length;
    if (!remaining) {
      process.exit(0);
      return;
    }
    fleet.forEach((vehicle) => {
      if (!vehicle.mqttClient) {
        remaining -= 1;
        if (remaining === 0) process.exit(0);
        return;
      }
      vehicle.mqttClient.end(true, () => {
        remaining -= 1;
        if (remaining === 0) process.exit(0);
      });
    });
  });
}
