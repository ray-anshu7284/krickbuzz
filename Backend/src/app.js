import env, { getAllowedOrigins } from "./config/env.js";
import express from "express";
import cors from "cors";
import mongoose from "mongoose";
import { redis } from "./config/redis.js";
import authRoutes from "./modules/auth/auth.routes.js";
import matchRoutes from "./modules/match/match.routes.js";
import matchCompatRoutes from "./modules/match/match.compat.routes.js";
import ballRoutes from "./modules/ball/ball.routes.js";
import predictionRoutes from "./modules/prediction/prediction.routes.js";
import leaderboardRoutes from "./modules/leaderboard/leaderboard.routes.js";
import chatRoutes from "./modules/chat/chat.routes.js";
import aiRoutes from "./modules/ai/ai.routes.js";
import notificationRoutes from "./modules/notification/notification.routes.js";
import adminRoutes from "./modules/admin/admin.routes.js";

const app = express();

// Core middleware
const allowedOrigins = getAllowedOrigins();
app.use(
  cors({
    origin(origin, callback) {
      // Allow requests without an Origin header (like curl, health checks, or Postman).
      if (!origin) {
        return callback(null, true);
      }
      const normalized = origin.replace(/\/+$/, "");
      if (allowedOrigins.includes(normalized)) {
        return callback(null, true);
      }
      return callback(new Error("Origin not allowed by CORS."));
    },
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
  })
);
app.use(express.json());

// Basic root route
app.get("/", (_req, res) => {
  res.status(200).json({
    name: "Krikbuzz Live API",
    status: "running",
  });
});

// Health-check endpoint (independent of external services)
app.get("/api/health", (_req, res) => {
  res.status(200).json({
    status: "ok",
  });
});

// Readiness check for MongoDB Atlas and Upstash Redis
app.get("/api/ready", (_req, res) => {
  const mongoReady = mongoose.connection.readyState === 1;
  const redisReady = Boolean(redis && redis.status === "ready");
  const ready = mongoReady && redisReady;

  res.status(ready ? 200 : 503).json({
    status: ready ? "ready" : "not_ready",
    mongodb: mongoReady ? "connected" : "disconnected",
    redis: redisReady ? "ready" : redis?.status || "disconnected",
  });
});

// Authentication routes
app.use("/api/auth", authRoutes);

// Match, scoreboard, ball, and company-contract alias routes
app.use("/api/matches", matchRoutes);
app.use("/api/matches", ballRoutes);
app.use("/api/matches", matchCompatRoutes);

// Prediction and leaderboard routes
app.use("/api/predictions", predictionRoutes);
app.use("/api/leaderboard", leaderboardRoutes);

// Chat routes
app.use("/api/chat", chatRoutes);

// AI commentary and Ask the Match routes
app.use("/api/ai", aiRoutes);

// Push notification routes
app.use("/api/notifications", notificationRoutes);

// Admin control routes
app.use("/api/admin", adminRoutes);

// 404 handler for unknown routes
app.use((_req, res) => {
  res.status(404).json({
    success: false,
    message: "Route not found.",
  });
});

// Global error handler (prevents leaking stack traces to clients)
app.use((error, _req, res, _next) => {
  if (error.type === "entity.parse.failed") {
    return res.status(400).json({
      success: false,
      message: "Invalid JSON in request body.",
    });
  }

  if (error.message === "Origin not allowed by CORS.") {
    return res.status(403).json({
      success: false,
      message: "Origin not allowed by CORS.",
    });
  }

  console.error("Unhandled Express error:", error.message);
  return res.status(error.statusCode || 500).json({
    success: false,
    message: "Internal server error.",
  });
});

export default app;
