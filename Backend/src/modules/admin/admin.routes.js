import express from "express";
import { authenticate, requireAdmin } from "../auth/auth.middleware.js";
import {
  getSimulatorStatusHandler,
  startSimulatorHandler,
  stopSimulatorHandler,
} from "./admin.controller.js";

const router = express.Router();

// Enforce admin authentication on all simulator control endpoints.
router.use(authenticate, requireAdmin);

router.get("/simulator/status", getSimulatorStatusHandler);
router.post("/simulator/start", startSimulatorHandler);
router.post("/simulator/stop", stopSimulatorHandler);

export default router;
