import {
  getSimulatorStatus,
  enableAndStartSimulator,
  disableAndStopSimulator,
} from "./admin.service.js";

// GET /api/admin/simulator/status
async function getSimulatorStatusHandler(_req, res) {
  try {
    const status = await getSimulatorStatus();
    return res.status(200).json(status);
  } catch (error) {
    const statusCode = error.statusCode || 500;
    return res.status(statusCode).json({
      message:
        statusCode === 500
          ? "Failed to fetch simulator status."
          : error.message,
    });
  }
}

// POST /api/admin/simulator/start
async function startSimulatorHandler(_req, res) {
  try {
    const result = await enableAndStartSimulator();
    return res.status(200).json({
      message:
        result.action === "already_running"
          ? "Simulator is already running."
          : "Simulator started.",
      ...result,
    });
  } catch (error) {
    const statusCode = error.statusCode || 500;
    return res.status(statusCode).json({
      message:
        statusCode === 500
          ? "Failed to start simulator."
          : error.message,
    });
  }
}

// POST /api/admin/simulator/stop
async function stopSimulatorHandler(_req, res) {
  try {
    const result = await disableAndStopSimulator();
    return res.status(200).json({
      message: "Simulator stopped.",
      ...result,
    });
  } catch (error) {
    const statusCode = error.statusCode || 500;
    return res.status(statusCode).json({
      message:
        statusCode === 500
          ? "Failed to stop simulator."
          : error.message,
    });
  }
}

export {
  getSimulatorStatusHandler,
  startSimulatorHandler,
  stopSimulatorHandler,
};
