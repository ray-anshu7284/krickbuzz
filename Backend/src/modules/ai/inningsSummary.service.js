import Ball from "../ball/ball.model.js";
import Match from "../match/match.model.js";
import InningsSummary from "./inningsSummary.model.js";
import { generateText, isGeminiAvailable } from "./ai.service.js";
import {
  calculateTotalRuns,
  calculateTotalWickets,
  calculateLegalBalls,
  calculateOvers,
} from "../scoreboard/score.utils.js";
import { publishEvent } from "../../config/redis.js";

const INNINGS_SUMMARY_CHANNEL = "match:innings_summary";

// Deterministic BullMQ job ID so duplicate jobs for the same cycle + innings are blocked.
function buildSummaryJobId(matchId, cycleId, inningsNumber) {
  return `summary-${matchId}-${cycleId}-${inningsNumber}`;
}

// Gather verified innings stats directly from MongoDB ball records.
function buildInningsStats(balls, battingTeam, bowlingTeam, inningsNumber) {
  const batterStats = {};
  const bowlerStats = {};
  let fours = 0;
  let sixes = 0;
  let extras = 0;

  for (let i = 0; i < balls.length; i++) {
    const b = balls[i];
    if (b.batter) {
      if (!batterStats[b.batter]) {
        batterStats[b.batter] = {
          name: b.batter,
          runs: 0,
          balls: 0,
          fours: 0,
          sixes: 0,
        };
      }
      batterStats[b.batter].runs += b.batRuns || 0;
      if (b.legal === true) batterStats[b.batter].balls += 1;
      if (b.batRuns === 4) batterStats[b.batter].fours += 1;
      if (b.batRuns === 6) batterStats[b.batter].sixes += 1;
    }

    if (b.bowler) {
      if (!bowlerStats[b.bowler]) {
        bowlerStats[b.bowler] = {
          name: b.bowler,
          legalBalls: 0,
          runsConceded: 0,
          wickets: 0,
        };
      }
      bowlerStats[b.bowler].runsConceded += b.totalRuns || 0;
      if (b.legal === true) bowlerStats[b.bowler].legalBalls += 1;
      if (b.wicket === true) bowlerStats[b.bowler].wickets += 1;
    }

    if (b.batRuns === 4) fours += 1;
    if (b.batRuns === 6) sixes += 1;
    extras += b.extras || 0;
  }

  const topBatters = Object.values(batterStats)
    .sort((a, b) => b.runs - a.runs || a.balls - b.balls)
    .slice(0, 3);

  const topBowlers = Object.values(bowlerStats)
    .sort((a, b) => b.wickets - a.wickets || a.runsConceded - b.runsConceded)
    .slice(0, 3)
    .map((bw) => ({
      name: bw.name,
      overs: calculateOvers(bw.legalBalls),
      runsConceded: bw.runsConceded,
      wickets: bw.wickets,
    }));

  const topBatter = topBatters.length > 0 ? topBatters[0] : null;
  const topBowler =
    topBowlers.length > 0 && topBowlers[0].wickets > 0 ? topBowlers[0] : null;

  const totalRuns = calculateTotalRuns(balls);
  const totalWickets = calculateTotalWickets(balls);
  const legalBalls = calculateLegalBalls(balls);

  return {
    inningsNumber,
    battingTeam,
    bowlingTeam,
    totalRuns,
    totalWickets,
    overs: calculateOvers(legalBalls),
    fours,
    sixes,
    extras,
    topBatter: topBatter ? { name: topBatter.name, runs: topBatter.runs } : null,
    topBowler: topBowler ? { name: topBowler.name, wickets: topBowler.wickets } : null,
    topBatters,
    topBowlers,
  };
}

// Always returns a factual summary paragraph without calling Gemini.
function buildFallbackSummaryText(stats, matchResult = null) {
  const parts = [
    `${stats.battingTeam} scored ${stats.totalRuns}/${stats.totalWickets} in ${stats.overs} overs against ${stats.bowlingTeam}.`,
  ];
  if (stats.topBatters && stats.topBatters.length > 0) {
    const b = stats.topBatters[0];
    parts.push(
      `${b.name} top-scored with ${b.runs} runs off ${b.balls} balls.`
    );
  }
  if (stats.topBowler) {
    parts.push(
      `${stats.topBowler.name} led the ${stats.bowlingTeam} bowling with ${stats.topBowler.wickets} wicket(s).`
    );
  }
  if (stats.inningsNumber === 2 && matchResult) {
    parts.push(`Final Result: ${matchResult}.`);
  }
  return parts.join(" ");
}

// Always returns exactly 3 verified highlights without calling Gemini.
function buildFallbackHighlights(stats, matchResult = null) {
  const h1 = `${stats.battingTeam} finished on ${stats.totalRuns}/${stats.totalWickets} in ${stats.overs} overs.`;
  const h2 = stats.topBatter
    ? `${stats.topBatter.name} led the batting with ${stats.topBatter.runs} run(s) (${stats.fours} fours, ${stats.sixes} sixes overall).`
    : `Boundary count for the innings: ${stats.fours} fours and ${stats.sixes} sixes.`;
  const h3 =
    stats.inningsNumber === 2 && matchResult
      ? `${matchResult}.`
      : stats.topBowler
        ? `${stats.topBowler.name} stood out with the ball, taking ${stats.topBowler.wickets} wicket(s).`
        : `${stats.bowlingTeam} conceded ${stats.extras} extra run(s) during the innings.`;
  return [h1, h2, h3];
}

// Fetch summaries belonging to the currently active cycle from the dedicated collection.
async function getInningsSummariesByCycle(matchId, cycleId) {
  if (!cycleId) {
    return [];
  }
  const docs = await InningsSummary.find({ matchId, cycleId })
    .sort({ inningsNumber: 1 })
    .lean();
  return docs;
}

// Verify cycleId against the active Match document and persist ONLY via updateOne + upsert.
// The filter { matchId, inningsNumber, cycleId: { $ne: cycleId } } combined with the unique
// index on { matchId, inningsNumber } guarantees:
// - At most ONE document per (matchId, inningsNumber) forever.
// - No duplicate overwrite within the same cycle (E11000 caught cleanly).
// - Older delayed AI responses cannot overwrite a newer cycle's summary.
async function saveSummaryIfCurrentCycle(summaryPayload, deps = {}) {
  const MatchModel = deps.MatchModel || Match;
  const SummaryModel = deps.SummaryModel || InningsSummary;

  const { matchId, inningsNumber, cycleId } = summaryPayload;
  if (!matchId || !inningsNumber || !cycleId) {
    return { saved: false, reason: "invalid_payload" };
  }

  const activeMatch = await MatchModel.findOne({ matchId });
  if (!activeMatch || activeMatch.cycleId !== cycleId) {
    return { saved: false, reason: "stale_cycle" };
  }

  try {
    await SummaryModel.updateOne(
      {
        matchId,
        inningsNumber,
        cycleId: { $ne: cycleId },
      },
      {
        $set: {
          matchId,
          inningsNumber,
          cycleId,
          sessionId: summaryPayload.sessionId || activeMatch.sessionId || null,
          battingTeam: summaryPayload.battingTeam,
          bowlingTeam: summaryPayload.bowlingTeam,
          summaryText: summaryPayload.summaryText || "",
          matchResult: summaryPayload.matchResult || null,
          winner: summaryPayload.winner || null,
          highlights: summaryPayload.highlights,
          source: summaryPayload.source,
          stats: summaryPayload.stats,
          generatedAt: summaryPayload.generatedAt,
        },
      },
      { upsert: true }
    );

    return { saved: true, sessionId: activeMatch.sessionId || null };
  } catch (error) {
    if (error.code === 11000) {
      return { saved: false, reason: "already_generated" };
    }
    throw error;
  }
}

// Generate, persist in the dedicated InningsSummary collection, and broadcast a 3-highlight summary.
// Always runs asynchronously so it never blocks the next innings or match restart.
async function generateInningsSummary(input) {
  const {
    matchId,
    sessionId,
    cycleId,
    inningsNumber,
    battingTeam,
    bowlingTeam,
  } = input;

  if (!cycleId) {
    console.warn(
      `Skipping innings ${inningsNumber} summary for "${matchId}": missing cycleId.`
    );
    return null;
  }

  // Verify cycle is still active and summary was not already generated BEFORE calling Gemini.
  const activeMatch = await Match.findOne({ matchId });
  if (!activeMatch || activeMatch.cycleId !== cycleId) {
    console.log(
      `Skipping stale innings ${inningsNumber} summary job for "${matchId}" (cycle ${cycleId}).`
    );
    return null;
  }

  const existing = await InningsSummary.findOne({
    matchId,
    inningsNumber,
    cycleId,
  });
  if (existing) {
    console.log(
      `Innings ${inningsNumber} summary already exists for "${matchId}" cycle ${cycleId}.`
    );
    return existing.toObject();
  }

  const ballFilter = { matchId, innings: inningsNumber };
  if (sessionId) {
    ballFilter.sessionId = sessionId;
  }

  const balls = await Ball.find(ballFilter).sort({ seq: 1 });
  const stats = buildInningsStats(
    balls,
    battingTeam,
    bowlingTeam,
    inningsNumber
  );

  const matchResult =
    inningsNumber === 2 ? input.matchResult || activeMatch.result || null : null;
  const winner =
    inningsNumber === 2 ? input.winner || activeMatch.winner || null : null;

  let summaryText = buildFallbackSummaryText(stats, matchResult);
  let highlights = buildFallbackHighlights(stats, matchResult);
  let source = "fallback";

  if (isGeminiAvailable()) {
    try {
      const prompt = [
        "You are a cricket analyst for Krikbuzz Live.",
        'Return ONLY valid JSON: {"summaryText":"<2-3 sentence summary>","highlights":["<highlight 1>","<highlight 2>","<highlight 3>"]}.',
        "Include total score, wickets, overs, key batting and bowling performances, and if matchResult is provided include the final match result and winner.",
        "Use ONLY the verified JSON data below. Never invent player names or numbers.",
        `Innings data: ${JSON.stringify({ ...stats, matchResult, winner })}`,
      ].join("\n");

      const raw = await generateText(prompt);
      const cleaned = raw.replace(/```json|```/gi, "").trim();
      const parsed = JSON.parse(cleaned);

      if (
        parsed &&
        !Array.isArray(parsed) &&
        Array.isArray(parsed.highlights) &&
        parsed.highlights.length === 3 &&
        parsed.highlights.every((line) => typeof line === "string" && line.trim().length > 0)
      ) {
        highlights = parsed.highlights.map((line) => line.trim());
        if (typeof parsed.summaryText === "string" && parsed.summaryText.trim()) {
          summaryText = parsed.summaryText.trim();
        }
        source = "gemini";
      } else if (
        Array.isArray(parsed) &&
        parsed.length === 3 &&
        parsed.every((line) => typeof line === "string" && line.trim().length > 0)
      ) {
        highlights = parsed.map((line) => line.trim());
        source = "gemini";
      }
    } catch (_error) {
      // Keep verified fallback summary and highlights.
    }
  }

  const summaryPayload = {
    matchId,
    sessionId: sessionId || activeMatch.sessionId || null,
    inningsNumber,
    cycleId,
    battingTeam,
    bowlingTeam,
    summaryText,
    matchResult,
    winner,
    highlights,
    source,
    stats: {
      totalRuns: stats.totalRuns,
      totalWickets: stats.totalWickets,
      overs: stats.overs,
      fours: stats.fours,
      sixes: stats.sixes,
      extras: stats.extras,
      topBatter: stats.topBatter || { name: null, runs: 0 },
      topBowler: stats.topBowler || { name: null, wickets: 0 },
    },
    generatedAt: new Date(),
  };

  // Re-verify cycleId right after the AI call so a delayed old response never overwrites a newer cycle.
  const saveResult = await saveSummaryIfCurrentCycle(summaryPayload);

  if (!saveResult.saved) {
    console.log(
      `Did not save innings ${inningsNumber} summary for "${matchId}" cycle ${cycleId} (${saveResult.reason}).`
    );
    return null;
  }

  await publishEvent(INNINGS_SUMMARY_CHANNEL, {
    ...summaryPayload,
    sessionId: saveResult.sessionId,
  });

  console.log(
    `Innings ${inningsNumber} summary (${source}) upserted for "${matchId}" (cycle ${cycleId}).`
  );
  return summaryPayload;
}

export {
  INNINGS_SUMMARY_CHANNEL,
  buildSummaryJobId,
  buildInningsStats,
  buildFallbackSummaryText,
  buildFallbackHighlights,
  getInningsSummariesByCycle,
  saveSummaryIfCurrentCycle,
  generateInningsSummary,
};
