import Match from "../match/match.model.js";
import { createDemoMatch } from "../match/match.service.js";
import {
  startSimulator,
  stopSimulator,
  isSimulatorRunning,
} from "../../workers/simulator.worker.js";
import { publishEvent } from "../../config/redis.js";

const DEMO_MATCH_ID = "demo";
const SIMULATOR_STATUS_CHANNEL = "simulator:status";

function formatSimulatorStatus(matchDoc, running) {
  const teamA = matchDoc?.teamA || "India";
  const teamB = matchDoc?.teamB || "Sri Lanka";
  return {
    matchId: matchDoc?.matchId || DEMO_MATCH_ID,
    matchName: `${teamA} vs ${teamB}`,
    running: Boolean(running),
    simulatorEnabled: Boolean(matchDoc?.simulatorEnabled),
    matchStatus: matchDoc?.status || "scheduled",
    currentInnings: matchDoc?.currentInnings || 1,
  };
}

async function getSimulatorStatus(deps = {}) {
  const MatchModel = deps.MatchModel || Match;
  const ensureDemo = deps.createDemoMatch || createDemoMatch;
  const checkRunning = deps.isSimulatorRunning || isSimulatorRunning;

  let match = await MatchModel.findOne({ matchId: DEMO_MATCH_ID });
  if (!match) {
    match = await ensureDemo();
  }

  return formatSimulatorStatus(match, checkRunning());
}

async function enableAndStartSimulator(deps = {}) {
  const MatchModel = deps.MatchModel || Match;
  const ensureDemo = deps.createDemoMatch || createDemoMatch;
  const startFn = deps.startSimulator || startSimulator;
  const checkRunning = deps.isSimulatorRunning || isSimulatorRunning;
  const publishFn = deps.publishEvent || publishEvent;

  let match = await MatchModel.findOneAndUpdate(
    { matchId: DEMO_MATCH_ID },
    { $set: { simulatorEnabled: true } },
    { returnDocument: "after" }
  );

  if (!match) {
    await ensureDemo();
    match = await MatchModel.findOneAndUpdate(
      { matchId: DEMO_MATCH_ID },
      { $set: { simulatorEnabled: true } },
      { returnDocument: "after" }
    );
  }

  const startResult = await startFn();
  const payload = formatSimulatorStatus(
    match,
    startResult?.status === "started" ||
      startResult?.status === "already_running" ||
      checkRunning()
  );

  await publishFn(SIMULATOR_STATUS_CHANNEL, payload);

  return {
    ...payload,
    action: startResult?.status || "started",
  };
}

async function disableAndStopSimulator(deps = {}) {
  const MatchModel = deps.MatchModel || Match;
  const ensureDemo = deps.createDemoMatch || createDemoMatch;
  const stopFn = deps.stopSimulator || stopSimulator;
  const publishFn = deps.publishEvent || publishEvent;

  let match = await MatchModel.findOneAndUpdate(
    { matchId: DEMO_MATCH_ID },
    { $set: { simulatorEnabled: false } },
    { returnDocument: "after" }
  );

  if (!match) {
    match = await ensureDemo();
  }

  stopFn();
  const payload = formatSimulatorStatus(match, false);

  await publishFn(SIMULATOR_STATUS_CHANNEL, payload);

  return {
    ...payload,
    action: "stopped",
  };
}

export {
  SIMULATOR_STATUS_CHANNEL,
  getSimulatorStatus,
  enableAndStartSimulator,
  disableAndStopSimulator,
};
