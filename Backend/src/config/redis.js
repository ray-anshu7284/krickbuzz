import "./env.js";
import Redis from "ioredis";

const redisUrl = (process.env.REDIS_URL || "").trim();

// Build consistent ioredis options (with Upstash TLS + IPv4 + keepAlive support).
function buildRedisOptions(overrides = {}) {
  const options = {
    connectTimeout: 20000,
    keepAlive: 10000,
    family: 4,
    maxRetriesPerRequest: 3,
    retryStrategy(times) {
      if (times > 5) {
        return null;
      }
      return Math.min(times * 500, 3000);
    },
    ...overrides,
  };

  if (redisUrl.startsWith("rediss://") && !options.tls) {
    try {
      const parsed = new URL(redisUrl);
      options.tls = {
        servername: parsed.hostname,
      };
    } catch (_error) {
      options.tls = {};
    }
  }

  return options;
}

// Helper to create a Redis client with consistent settings and lifecycle logging.
function createRedisClient(name, overrides = {}) {
  if (!redisUrl) {
    return null;
  }

  const client = new Redis(
    redisUrl,
    buildRedisOptions({
      lazyConnect: true,
      ...overrides,
    })
  );

  client.on("ready", () => {
    console.log(`Redis (${name}) connected successfully`);
  });

  client.on("error", (error) => {
    console.error(`Redis (${name}) error:`, error.message);
  });

  return client;
}

// Separate clients:
// - redis: general commands (PING, etc.)
// - redisPublisher: publishes real-time events
// - redisSubscriber: listens for events (cannot run normal commands in subscribe mode)
const redis = createRedisClient("main");
const redisPublisher = createRedisClient("publisher");
const redisSubscriber = createRedisClient("subscriber", {
  maxRetriesPerRequest: null,
});

// Wait for an ioredis client to reach "ready" state.
async function ensureClientReady(client, name) {
  if (!client) {
    throw new Error(`Redis (${name}) client is not initialized. Check REDIS_URL.`);
  }
  if (client.status === "ready") {
    return;
  }
  if (client.status === "end") {
    throw new Error(`Redis (${name}) connection is closed.`);
  }
  if (client.status === "wait") {
    await client.connect();
  }
  if (client.status !== "ready") {
    await new Promise((resolve, reject) => {
      function onReady() {
        cleanup();
        resolve();
      }
      function onError(err) {
        cleanup();
        reject(err);
      }
      function onEnd() {
        cleanup();
        reject(new Error(`Redis (${name}) connection closed before becoming ready.`));
      }
      function cleanup() {
        client.off("ready", onReady);
        client.off("error", onError);
        client.off("end", onEnd);
      }
      client.once("ready", onReady);
      client.once("error", onError);
      client.once("end", onEnd);
    });
  }
}

// Connect main Redis client and verify with PING.
async function connectRedis() {
  if (!redisUrl || !redis) {
    throw new Error("REDIS_URL is missing in your .env file.");
  }

  try {
    await ensureClientReady(redis, "main");
    const pong = await redis.ping();
    console.log(`Redis PING response: ${pong}`);
  } catch (error) {
    console.error("Redis connection failed:", error.message);
    throw error;
  }
}

// Connect publisher and subscriber clients for Redis Pub/Sub.
async function connectRedisPubSub() {
  if (!redisPublisher || !redisSubscriber) {
    throw new Error("REDIS_URL is missing in your .env file.");
  }

  await ensureClientReady(redisPublisher, "publisher");
  await ensureClientReady(redisSubscriber, "subscriber");
}

// Safely publish a JSON event to a Redis channel.
// Returns true if published, false if Redis is unavailable (never crashes caller).
async function publishEvent(channel, data) {
  if (!redisPublisher || redisPublisher.status !== "ready") {
    console.error(
      `Redis publisher is not ready. Could not publish to "${channel}".`
    );
    return false;
  }

  try {
    const message = JSON.stringify(data);
    await redisPublisher.publish(channel, message);
    return true;
  } catch (error) {
    console.error(`Failed to publish to "${channel}":`, error.message);
    return false;
  }
}

// Close all Redis clients cleanly during shutdown.
async function closeRedisConnections() {
  const clients = [redisSubscriber, redisPublisher, redis];

  for (let i = 0; i < clients.length; i++) {
    const client = clients[i];
    if (client && client.status !== "end") {
      try {
        await client.quit();
      } catch (_error) {
        client.disconnect();
      }
    }
  }
}

export {
  redis,
  redisPublisher,
  redisSubscriber,
  buildRedisOptions,
  connectRedis,
  connectRedisPubSub,
  publishEvent,
  closeRedisConnections,
};
export default redis;
