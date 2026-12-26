import { getAllMatches, getMatchById } from "./match.service.js";
import { getScoreboard } from "../scoreboard/score.service.js";
import { getInningsSummariesByCycle } from "../ai/inningsSummary.service.js";
import {
  computeInningsAnalytics,
  fetchInningsBalls,
} from "../ai/matchAnalytics.service.js";
import { TEAM_SQUADS } from "../../workers/innings.manager.js";

// GET /api/matches
async function getMatches(_req, res) {
  try {
    const matches = await getAllMatches();
    return res.status(200).json({ matches });
  } catch (_error) {
    return res.status(500).json({
      message: "Something went wrong while fetching matches.",
    });
  }
}

// GET /api/matches/:matchId
async function getMatchDetails(req, res) {
  try {
    const matchDoc = await getMatchById(req.params.matchId);
    const match = matchDoc.toObject();
    match.inningsSummaries = await getInningsSummariesByCycle(
      match.matchId,
      match.cycleId
    );
    return res.status(200).json({ match });
  } catch (error) {
    const statusCode = error.statusCode || 500;
    const message =
      statusCode === 500
        ? "Something went wrong while fetching match details."
        : error.message;

    return res.status(statusCode).json({ message });
  }
}

// GET /api/matches/:matchId/score?innings=1
async function getMatchScore(req, res) {
  try {
    const inningsQuery = req.query.innings;
    const scoreboard = await getScoreboard(req.params.matchId, inningsQuery);
    return res.status(200).json(scoreboard);
  } catch (error) {
    const statusCode = error.statusCode || 500;
    const message =
      statusCode === 500
        ? "Something went wrong while calculating the scoreboard."
        : error.message;

    return res.status(statusCode).json({ message });
  }
}

// GET /api/matches/:matchId/scorecard
async function getMatchScorecard(req, res) {
  try {
    const match = await getMatchById(req.params.matchId);
    const inningsList = [];
    const maxInnings = Math.max(match.currentInnings || 1, (match.innings || []).length);

    for (let num = 1; num <= maxInnings; num++) {
      const meta = (match.innings || []).find((i) => i.inningsNumber === num) || {
        inningsNumber: num,
        battingTeam: num === 1 ? match.teamA : match.teamB,
        bowlingTeam: num === 1 ? match.teamB : match.teamA,
      };
      const balls = await fetchInningsBalls(match.matchId, num);
      inningsList.push(computeInningsAnalytics(balls, meta, match));
    }

    return res.status(200).json({
      matchId: match.matchId,
      teamA: match.teamA,
      teamB: match.teamB,
      innings: inningsList,
    });
  } catch (error) {
    const statusCode = error.statusCode || 500;
    const message =
      statusCode === 500
        ? "Something went wrong while building the scorecard."
        : error.message;

    return res.status(statusCode).json({ message });
  }
}

// GET /api/matches/:matchId/squads
async function getMatchSquads(req, res) {
  try {
    const match = await getMatchById(req.params.matchId);
    const teamASquad = TEAM_SQUADS[match.teamA] || [];
    const teamBSquad = TEAM_SQUADS[match.teamB] || [];

    return res.status(200).json({
      matchId: match.matchId,
      teamA: {
        name: match.teamA,
        players: teamASquad,
      },
      teamB: {
        name: match.teamB,
        players: teamBSquad,
      },
    });
  } catch (error) {
    const statusCode = error.statusCode || 500;
    const message =
      statusCode === 500
        ? "Something went wrong while fetching squads."
        : error.message;

    return res.status(statusCode).json({ message });
  }
}

export {
  getMatches,
  getMatchDetails,
  getMatchScore,
  getMatchScorecard,
  getMatchSquads,
};
