import api from "./api.js";

async function fetchSimulatorStatus() {
  const response = await api.get("/admin/simulator/status");
  return response.data;
}

async function startSimulatorControl() {
  const response = await api.post("/admin/simulator/start");
  return response.data;
}

async function stopSimulatorControl() {
  const response = await api.post("/admin/simulator/stop");
  return response.data;
}

export {
  fetchSimulatorStatus,
  startSimulatorControl,
  stopSimulatorControl,
};
