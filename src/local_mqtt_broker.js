import net from "node:net";
import aedes from "aedes";

const broker = aedes();
const port = Number(process.env.BRAINSEC_MQTT_BROKER_PORT || 18830);
const host = process.env.BRAINSEC_MQTT_BROKER_HOST || "127.0.0.1";

const server = net.createServer(broker.handle);

broker.on("client", (client) => {
  console.log(`[Broker] client connected: ${client?.id || "unknown"}`);
});

broker.on("clientDisconnect", (client) => {
  console.log(`[Broker] client disconnected: ${client?.id || "unknown"}`);
});

broker.on("publish", (packet, client) => {
  if (!client || !packet?.topic) return;
  console.log(`[Broker] ${client.id} -> ${packet.topic}`);
});

server.listen(port, host, () => {
  console.log(`[Broker] listening on mqtt://${host}:${port}`);
});

function shutdown(signal) {
  console.log(`[Broker] shutting down on ${signal}`);
  server.close(() => {
    broker.close(() => {
      process.exit(0);
    });
  });
}

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));
