import mqtt from "mqtt";
import { readFileSync, statSync } from "node:fs";
import { resolve } from "node:path";
import { geoJsonToNavTaskPayload } from "./nav_task_geojson.js";
import { buildMqttClientConfig } from "./mqtt_client_config.js";

const topicPrefix = process.env.BRAINSEC_MQTT_TOPIC_PREFIX || "sunway/fleet";

function topicFor(vehicleId, suffix) {
  return `${topicPrefix}/${vehicleId}/${suffix}`;
}

class MqttVehicleService {
  constructor() {
    const { brokerUrl, options } = buildMqttClientConfig(process.env, {
      clientId: `${process.env.BRAINSEC_MQTT_CLIENT_PREFIX || "BrainSecDemo_Gateway"}_${Math.random().toString(16).slice(2, 10)}`
    });

    this.brokerUrl = brokerUrl;
    this.disabledReason = null;
    this.client = mqtt.connect(brokerUrl, options);

    this.client.on("connect", () => {
      this.disabledReason = null;
      console.log(`[MQTT] Connected to broker ${brokerUrl}`);
    });

    this.client.on("error", (error) => {
      if (isAuthorizationError(error)) {
        this.disableConnection(
          `broker rejected credentials for ${brokerUrl}; check BRAINSEC_MQTT_USERNAME/BRAINSEC_MQTT_PASSWORD or start the matching demo broker`
        );
        return;
      }
      console.error("[MQTT] Connection error:", error);
    });

    this.client.on("reconnect", () => {
      if (this.disabledReason) {
        return;
      }
      console.log("[MQTT] Reconnecting...");
    });
  }

  disableConnection(reason) {
    if (this.disabledReason) {
      return;
    }
    this.disabledReason = reason || "MQTT disabled";
    console.warn(`[MQTT] Disabled: ${this.disabledReason}`);
    if (this.client) {
      this.client.options.reconnectPeriod = 0;
      this.client.end(true);
    }
  }

  getUnavailableMessage(action, vin) {
    const target = vin ? ` vehicle ${vin}` : "";
    if (this.disabledReason) {
      return `MQTT is unavailable for${target}; ${this.disabledReason}`;
    }
    return `MQTT is not connected; cannot ${action}${target}`;
  }

  sendPowerCommand(vin, powerState, { commandId } = {}) {
    if (!this.client.connected) {
      console.warn(`[MQTT] ${this.getUnavailableMessage("send power command to", vin)}`);
      return false;
    }
    const topic = topicFor(vin, "cmd/power");
    const payloadBuffer = Buffer.from(JSON.stringify({
      vehicle_id: vin,
      command_id: commandId || `cmd_${Date.now()}`,
      type: "power",
      power: powerState,
      issued_at: new Date().toISOString()
    }));
    const payload = JSON.parse(payloadBuffer.toString("utf8"));

    this.client.publish(topic, payloadBuffer, { qos: 1 }, (error) => {
      if (error) {
        console.error(`[MQTT] Failed to send power command to ${topic}:`, error);
      } else {
        console.log(`[MQTT] Sent power command to ${topic}`, payloadBuffer.toString("utf8"));
      }
    });

    return {
      topic,
      payload_bytes: payloadBuffer.length,
      command: "power",
      power: powerState,
      command_id: payload.command_id
    };
  }

  async sendRemoteControlCommand(vin, control, { commandId } = {}) {
    if (!this.client.connected) {
      throw new Error(this.getUnavailableMessage("send remote control to", vin));
    }

    const topic = topicFor(vin, "cmd/control");
    const message = {
      vehicle_id: vin,
      type: "control",
      command_id: commandId || `cmd_${Date.now()}`,
      throttle: Number(control?.throttle || 0),
      steer: Number(control?.steer || 0),
      issued_at: new Date().toISOString()
    };
    const payloadBuffer = Buffer.from(JSON.stringify(message));

    await new Promise((resolvePublish, rejectPublish) => {
      this.client.publish(topic, payloadBuffer, { qos: 1 }, (publishError) => {
        if (publishError) rejectPublish(publishError);
        else resolvePublish();
      });
    });

    console.log(`[MQTT] Sent remote control ${message.command_id} to ${topic}`, {
      throttle: message.throttle,
      steer: message.steer,
      payload_bytes: payloadBuffer.length
    });

    return {
      topic,
      command_id: message.command_id,
      payload_bytes: payloadBuffer.length,
      throttle: message.throttle,
      steer: message.steer
    };
  }

  async sendNavigationTaskPayload(vin, payload, { taskId } = {}) {
    if (!this.client.connected) {
      throw new Error(this.getUnavailableMessage("send navigation task to", vin));
    }

    const topic = topicFor(vin, "cmd/task/navigation");
    const message = {
      vehicle_id: vin,
      type: "navigation",
      task_id: taskId || payload.task_id || `task_${Date.now()}`,
      issued_at: new Date().toISOString(),
      ...payload
    };
    const payloadBuffer = Buffer.from(JSON.stringify(message));

    await new Promise((resolvePublish, rejectPublish) => {
      this.client.publish(topic, payloadBuffer, { qos: 1 }, (publishError) => {
        if (publishError) rejectPublish(publishError);
        else resolvePublish();
      });
    });

    console.log(`[MQTT] Sent JSON navigation task ${message.task_id} to ${topic}`, {
      route_points: Array.isArray(message.route_points) ? message.route_points.length : 0,
      payload_bytes: payloadBuffer.length
    });

    return {
      topic,
      task_id: message.task_id,
      route_point_count: Array.isArray(message.route_points) ? message.route_points.length : 0,
      payload_bytes: payloadBuffer.length
    };
  }

  async sendNavigationTaskFromGeoJsonFile(vin, filePath, { taskId, sequence = 1 } = {}) {
    if (!this.client.connected) {
      throw new Error(this.getUnavailableMessage("send navigation task to", vin));
    }

    const geoJsonPath = resolve(filePath);
    if (!statSync(geoJsonPath).isFile()) {
      throw new Error(`navigation GeoJSON path is not a file: ${geoJsonPath}`);
    }
    const geoJson = JSON.parse(readFileSync(geoJsonPath, "utf8"));
    const navTask = geoJsonToNavTaskPayload(geoJson, { taskId, vin, sequence });
    const routePoints = Array.isArray(navTask.referenceRoute_2d)
      ? navTask.referenceRoute_2d.flatMap((route) => Array.isArray(route.poses) ? route.poses : [])
      : [];
    const firstRoutePoint = routePoints[0] || null;
    const lastRoutePoint = routePoints[routePoints.length - 1] || firstRoutePoint;

    if (!lastRoutePoint) {
      throw new Error("navigation GeoJSON does not contain any usable route points");
    }

    return this.sendNavigationTaskPayload(vin, {
      task_id: taskId || navTask.taskId,
      route_points: routePoints,
      destination: {
        x: Number(lastRoutePoint.x || 0),
        y: Number(lastRoutePoint.y || 0),
        heading: Number(lastRoutePoint.theta || 0)
      },
      start_pose: firstRoutePoint ? {
        x: Number(firstRoutePoint.x || 0),
        y: Number(firstRoutePoint.y || 0),
        heading: Number(firstRoutePoint.theta || 0)
      } : undefined,
      route_source: {
        type: "geojson",
        source_path: geoJsonPath
      }
    }, { taskId: taskId || navTask.taskId }).then((result) => ({
      ...result,
      source_path: geoJsonPath,
      route_count: Array.isArray(navTask.referenceRoute_2d) ? navTask.referenceRoute_2d.length : 0,
      region_count: Array.isArray(navTask.referenceRegion_2d) ? navTask.referenceRegion_2d.length : 0
    }));
  }
}

const mqttService = new MqttVehicleService();
export default mqttService;
export { topicFor, topicPrefix };

function isAuthorizationError(error) {
  if (!error) {
    return false;
  }
  if (error.code === 4 || error.code === 5) {
    return true;
  }
  const text = `${error.name || ""} ${error.message || ""}`.toLowerCase();
  return text.includes("not authorized") || text.includes("bad username or password");
}
