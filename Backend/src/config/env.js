import path from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.resolve(__dirname, "../../.env") });

const env = {
  port: Number(process.env.PORT) || 5000,
  nodeEnv: process.env.NODE_ENV || "development",
  clientUrl: process.env.CLIENT_URL || "",
  frontendUrl: process.env.FRONTEND_URL || "",
  mongoUri: process.env.MONGO_URI || "",
  redisUrl: process.env.REDIS_URL || "",
  jwtSecret: process.env.JWT_SECRET || "",
  geminiApiKey: process.env.GEMINI_API_KEY || "",
  vapidPublicKey: process.env.VAPID_PUBLIC_KEY || "",
  vapidPrivateKey: process.env.VAPID_PRIVATE_KEY || "",
  vapidSubject: process.env.VAPID_SUBJECT || "mailto:admin@krickbuzz.local",
};

// Return allowed frontend origins from FRONTEND_URL / CLIENT_URL (supports comma-separated list).
// Preserves http://localhost:5173 for local development.
function getAllowedOrigins() {
  const combined = [env.frontendUrl, env.clientUrl]
    .filter(Boolean)
    .join(",");

  const configured = combined
    .split(",")
    .map((origin) => origin.trim().replace(/\/+$/, ""))
    .filter(Boolean);

  const origins = new Set(configured);
  if (env.nodeEnv !== "production" || origins.size === 0) {
    origins.add("http://localhost:5173");
  } else {
    origins.add("http://localhost:5173");
  }

  return Array.from(origins);
}

export { getAllowedOrigins };
export default env;
