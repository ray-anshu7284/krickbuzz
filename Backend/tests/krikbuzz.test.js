import test from "node:test";
import assert from "node:assert/strict";
import {
  calculateTotalRuns,
  calculateTotalWickets,
  calculateLegalBalls,
  calculateOvers,
  calculateRunRate,
} from "../src/modules/scoreboard/score.utils.js";
import {
  getBucketFromRuns,
  calculatePredictionPoints,
} from "../src/modules/prediction/prediction.service.js";
import {
  identifyQuestionType,
  buildFallbackPlan,
  buildFallbackAnswer,
} from "../src/modules/ai/askMatch.service.js";
import {
  ALLOWED_DATA_NEEDS,
  computeInningsAnalytics,
  getAllKnownPlayers,
} from "../src/modules/ai/matchAnalytics.service.js";
import AskConversation from "../src/modules/ai/askConversation.model.js";
import {
  MAX_OVERS,
  MAX_LEGAL_BALLS,
  TEAM_SQUADS,
  getBowlingLineup,
  createInningsState,
  getCurrentBatterInfo,
  getCurrentBowlerInfo,
  applyDeliveryToState,
  isInningsComplete,
  calculateMatchResult,
} from "../src/workers/innings.manager.js";
import { DELIVERY_SEQUENCE } from "../src/workers/delivery.generator.js";
import {
  generateFallbackCommentary,
  getCommentaryCacheKey,
  getReusableCommentaryKey,
  toDynamicTemplate,
  applyPlayerNames,
  shouldUseGemini,
} from "../src/modules/ai/commentary.service.js";
import {
  generateText,
  isGeminiAvailable,
  resetAiCooldown,
} from "../src/modules/ai/ai.service.js";
import {
  buildSummaryJobId,
  buildInningsStats,
  buildFallbackSummaryText,
  buildFallbackHighlights,
  saveSummaryIfCurrentCycle,
} from "../src/modules/ai/inningsSummary.service.js";
import InningsSummary from "../src/modules/ai/inningsSummary.model.js";
import { buildCycleId } from "../src/modules/match/match.service.js";
import {
  buildWicketEventKey,
  buildWicketNotificationPayload,
  sendWicketNotification,
} from "../src/modules/notification/notification.service.js";
import {
  getSimulatorStatus,
  enableAndStartSimulator,
  disableAndStopSimulator,
} from "../src/modules/admin/admin.service.js";
import { requireAdmin } from "../src/modules/auth/auth.middleware.js";
import bcrypt from "bcryptjs";
import {
  GENERIC_OTP_SENT_MESSAGE,
  requestPasswordResetOtp,
  verifyPasswordResetOtp,
  resetPasswordWithToken,
} from "../src/modules/auth/passwordReset.service.js";
import { sendPasswordResetOtpEmail } from "../src/modules/auth/email.service.js";

test("Score calculation: dot, single, double, four, six, wide, no-ball, wicket", () => {
  assert.equal(calculateTotalRuns(DELIVERY_SEQUENCE), 23);
  assert.equal(calculateTotalWickets(DELIVERY_SEQUENCE), 1);
  assert.equal(calculateLegalBalls(DELIVERY_SEQUENCE), 12);
  assert.equal(calculateOvers(12), "2.0");
  assert.equal(calculateRunRate(23, 12), 11.5);
});

test("Score calculation: overs formatting is base-6, not decimal", () => {
  assert.equal(calculateOvers(0), "0.0");
  assert.equal(calculateOvers(1), "0.1");
  assert.equal(calculateOvers(5), "0.5");
  assert.equal(calculateOvers(6), "1.0");
  assert.equal(calculateOvers(8), "1.2");
  assert.equal(calculateOvers(12), "2.0");
});

test("Score calculation: run rate handles zero legal balls", () => {
  assert.equal(calculateRunRate(0, 0), 0);
  assert.equal(calculateRunRate(1, 0), 0);
  assert.equal(calculateRunRate(24, 20), 7.2);
});

test("Score calculation: wide and no-ball do not count as legal balls", () => {
  const balls = [
    { totalRuns: 1, legal: false, wicket: false }, // wide
    { totalRuns: 1, legal: false, wicket: false }, // no-ball
    { totalRuns: 4, legal: true, wicket: false }, // four
  ];
  assert.equal(calculateTotalRuns(balls), 6);
  assert.equal(calculateLegalBalls(balls), 1);
  assert.equal(calculateOvers(1), "0.1");
});

test("Prediction scoring: bucket conversion", () => {
  assert.equal(getBucketFromRuns(0), "0-5");
  assert.equal(getBucketFromRuns(5), "0-5");
  assert.equal(getBucketFromRuns(6), "6-10");
  assert.equal(getBucketFromRuns(10), "6-10");
  assert.equal(getBucketFromRuns(11), "11+");
  assert.equal(getBucketFromRuns(24), "11+");
});

test("Prediction scoring: exact (10), adjacent (3), opposite (0)", () => {
  // actual = 8 (bucket 6-10)
  assert.equal(calculatePredictionPoints("0-5", 8), 3);
  assert.equal(calculatePredictionPoints("6-10", 8), 10);
  assert.equal(calculatePredictionPoints("11+", 8), 3);

  // actual = 14 (bucket 11+)
  assert.equal(calculatePredictionPoints("0-5", 14), 0);
  assert.equal(calculatePredictionPoints("6-10", 14), 3);
  assert.equal(calculatePredictionPoints("11+", 14), 10);

  // actual = 4 (bucket 0-5)
  assert.equal(calculatePredictionPoints("0-5", 4), 10);
  assert.equal(calculatePredictionPoints("6-10", 4), 3);
  assert.equal(calculatePredictionPoints("11+", 4), 0);
});

test("Innings manager: 10-over format (60 legal balls), target chase, and match results", () => {
  assert.equal(MAX_OVERS, 10);
  assert.equal(MAX_LEGAL_BALLS, 60);

  const state = createInningsState(1, "India", "Sri Lanka");
  for (let i = 0; i < DELIVERY_SEQUENCE.length; i++) {
    applyDeliveryToState(state, DELIVERY_SEQUENCE[i]);
  }
  assert.equal(state.totalRuns, 23);
  assert.equal(state.totalWickets, 1);
  // 14 deliveries in DELIVERY_SEQUENCE include 1 wide and 1 no-ball => 12 legal balls
  assert.equal(state.legalBalls, 12);
  assert.equal(isInningsComplete(state), false);

  while (state.legalBalls < 59) {
    applyDeliveryToState(state, { batRuns: 0, totalRuns: 0, legal: true, wicket: false });
  }
  // Wide and no-ball at 59 legal balls must NOT end the 10-over innings
  applyDeliveryToState(state, { batRuns: 0, extras: 1, extraType: "wide", totalRuns: 1, legal: false, wicket: false });
  applyDeliveryToState(state, { batRuns: 0, extras: 1, extraType: "no-ball", totalRuns: 1, legal: false, wicket: false });
  assert.equal(state.legalBalls, 59);
  assert.equal(isInningsComplete(state), false);

  // 60th legal ball finishes the 10-over innings
  applyDeliveryToState(state, { batRuns: 0, totalRuns: 0, legal: true, wicket: false });
  assert.equal(state.legalBalls, 60);
  assert.equal(isInningsComplete(state), true);

  // Second innings ends at 10 overs if target is not reached
  const chase10 = createInningsState(2, "Sri Lanka", "India");
  while (chase10.legalBalls < 60) {
    applyDeliveryToState(chase10, { batRuns: 1, totalRuns: 1, legal: true, wicket: false });
  }
  assert.equal(isInningsComplete(chase10, 100), true);

  // Target chase ends innings 2 immediately before 10 overs
  const chase = createInningsState(2, "Sri Lanka", "India");
  applyDeliveryToState(chase, { batRuns: 6, totalRuns: 6, legal: true, wicket: false });
  assert.equal(isInningsComplete(chase, 10), false);
  applyDeliveryToState(chase, { batRuns: 4, totalRuns: 4, legal: true, wicket: false });
  assert.equal(isInningsComplete(chase, 10), true);

  // Winner / tie calculations
  assert.deepEqual(
    calculateMatchResult(
      { battingTeam: "India", totalRuns: 50, totalWickets: 3 },
      { battingTeam: "Sri Lanka", totalRuns: 42, totalWickets: 8 }
    ),
    { winner: "India", result: "India won by 8 runs" }
  );
  assert.deepEqual(
    calculateMatchResult(
      { battingTeam: "India", totalRuns: 40, totalWickets: 5 },
      { battingTeam: "Sri Lanka", totalRuns: 41, totalWickets: 2 }
    ),
    { winner: "Sri Lanka", result: "Sri Lanka won by 8 wickets" }
  );
  assert.deepEqual(
    calculateMatchResult(
      { battingTeam: "India", totalRuns: 40, totalWickets: 5 },
      { battingTeam: "Sri Lanka", totalRuns: 40, totalWickets: 7 }
    ),
    { winner: "tie", result: "Match tied" }
  );
});

test("Ask the Match: identifies all 8 supported intents and unsupported questions", () => {
  assert.equal(identifyQuestionType("Who scored the most runs?"), "TOP_SCORER");
  assert.equal(identifyQuestionType("How many runs have been scored?"), "TOTAL_RUNS");
  assert.equal(identifyQuestionType("How many wickets have fallen?"), "TOTAL_WICKETS");
  assert.equal(identifyQuestionType("What is the current run rate?"), "RUN_RATE");
  assert.equal(identifyQuestionType("How many runs were scored in the last over?"), "LAST_OVER_RUNS");
  assert.equal(identifyQuestionType("Who is batting right now?"), "CURRENT_BATTER");
  assert.equal(identifyQuestionType("How many overs have been completed?"), "COMPLETED_OVERS");
  assert.equal(identifyQuestionType("How many fours and sixes?"), "BOUNDARY_COUNT");
  assert.equal(identifyQuestionType("What is the weather tomorrow?"), "UNSUPPORTED");
});

test("Fallback commentary: covers all 9 delivery types with real names", () => {
  const base = { batter: "Virat Kohli", bowler: "Jasprit Bumrah" };

  const dotText = generateFallbackCommentary({ ...base, batRuns: 0, totalRuns: 0, wicket: false, extraType: null });
  assert.match(dotText, /Virat Kohli/);
  assert.match(dotText, /Jasprit Bumrah/);
  assert.match(generateFallbackCommentary({ ...base, batRuns: 1, totalRuns: 1, wicket: false, extraType: null }), /single/i);
  assert.match(generateFallbackCommentary({ ...base, batRuns: 2, totalRuns: 2, wicket: false, extraType: null }), /two/i);
  assert.match(generateFallbackCommentary({ ...base, batRuns: 3, totalRuns: 3, wicket: false, extraType: null }), /three/i);
  assert.match(generateFallbackCommentary({ ...base, batRuns: 4, totalRuns: 4, wicket: false, extraType: null }), /boundary/i);
  assert.match(generateFallbackCommentary({ ...base, batRuns: 6, totalRuns: 6, wicket: false, extraType: null }), /six/i);
  const wicketText = generateFallbackCommentary({ ...base, batRuns: 0, totalRuns: 0, wicket: true, extraType: null });
  assert.match(wicketText, /wicket/i);
  assert.match(wicketText, /Virat Kohli/);
  assert.match(generateFallbackCommentary({ ...base, batRuns: 0, totalRuns: 1, wicket: false, extraType: "wide" }), /Wide ball/i);
  assert.match(generateFallbackCommentary({ ...base, batRuns: 0, totalRuns: 1, wicket: false, extraType: "no-ball" }), /No-ball/i);
  assert.match(generateFallbackCommentary({ ...base, batRuns: 0, totalRuns: 2, extras: 2, wicket: false, extraType: "bye" }), /extra/i);
});

test("Selective Gemini: ordinary balls skip AI, important moments use AI", () => {
  assert.equal(shouldUseGemini({ batRuns: 0, wicket: false }), false);
  assert.equal(shouldUseGemini({ batRuns: 1, wicket: false }), false);
  assert.equal(shouldUseGemini({ batRuns: 2, wicket: false }), false);
  assert.equal(shouldUseGemini({ batRuns: 3, wicket: false }), false);
  assert.equal(shouldUseGemini({ batRuns: 0, extras: 1, extraType: "wide", wicket: false }), false);

  assert.equal(shouldUseGemini({ batRuns: 4, wicket: false }), true);
  assert.equal(shouldUseGemini({ batRuns: 6, wicket: false }), true);
  assert.equal(shouldUseGemini({ batRuns: 0, wicket: true }), true);
  assert.equal(shouldUseGemini({ batRuns: 0, wicket: false, isMaidenOver: true }), true);
  assert.equal(shouldUseGemini({ batRuns: 1, wicket: false, isBigOver: true }), true);
  assert.equal(shouldUseGemini({ batRuns: 1, wicket: false, isInningsComplete: true }), true);
});

test("Commentary cache key: unique per match, session, innings, and ball seq", () => {
  assert.equal(getCommentaryCacheKey("demo", 1, 3), "commentary:demo:1:3");
  assert.equal(getCommentaryCacheKey("demo", 1, 3, "demo_1_123"), "commentary:demo:demo_1_123:1:3");
  assert.notEqual(
    getCommentaryCacheKey("demo", 1, 3, "demo_1_123"),
    getCommentaryCacheKey("demo", 1, 3, "demo_2_456")
  );
});

test("Fixed squads: 11 India + 11 Sri Lanka players with unique IDs and real names", () => {
  const india = TEAM_SQUADS.India;
  const sriLanka = TEAM_SQUADS["Sri Lanka"];

  assert.equal(india.length, 11);
  assert.equal(sriLanka.length, 11);

  const allPlayers = [...india, ...sriLanka];
  const uniqueIds = new Set(allPlayers.map((p) => p.id));
  assert.equal(uniqueIds.size, 22);

  for (const player of allPlayers) {
    assert.ok(player.id && player.name && player.team && player.role);
    assert.doesNotMatch(player.name, /Batter \d|Bowler \d/);
  }

  assert.equal(india[0].name, "Rohit Sharma");
  assert.equal(india[1].name, "Shubman Gill");
  assert.equal(india[2].name, "Virat Kohli");
  assert.equal(sriLanka[0].name, "Pathum Nissanka");
  assert.equal(sriLanka[1].name, "Kusal Mendis");

  // Bowlers come from opposing bowling lineup roles (fast, spin, all-rounders).
  const indBowlers = getBowlingLineup("India").map((p) => p.name);
  const slBowlers = getBowlingLineup("Sri Lanka").map((p) => p.name);
  assert.equal(indBowlers[0], "Jasprit Bumrah");
  assert.equal(indBowlers[1], "Mohammed Siraj");
  assert.ok(slBowlers.includes("Wanindu Hasaranga"));
  assert.ok(slBowlers.includes("Matheesha Pathirana"));
  assert.equal(indBowlers.includes("Rohit Sharma"), false);

  // Track striker, wicket replacement, and per-player stats.
  const state = createInningsState(1, "India", "Sri Lanka");
  assert.equal(getCurrentBatterInfo(state).name, "Rohit Sharma");
  assert.equal(getCurrentBowlerInfo(state).name, "Matheesha Pathirana");

  applyDeliveryToState(state, { batRuns: 1, totalRuns: 1, legal: true, wicket: false });
  assert.equal(getCurrentBatterInfo(state).name, "Shubman Gill");
  assert.equal(state.battingStats.ind_1.runs, 1);

  applyDeliveryToState(state, { batRuns: 0, totalRuns: 0, legal: true, wicket: true });
  assert.equal(state.battingStats.ind_2.isOut, true);
  assert.equal(state.bowlingStats.sl_10.wickets, 1);
  assert.equal(getCurrentBatterInfo(state).name, "Virat Kohli");
});

test("Reusable template key: supports dynamic player name replacement", () => {
  const k1 = getReusableCommentaryKey({ batRuns: 4, wicket: false });
  const k2 = getReusableCommentaryKey({ batRuns: 4, wicket: false });
  assert.equal(k1, "commentary:template:runs_4");
  assert.equal(k1, k2);

  const template = toDynamicTemplate(
    "Rohit Sharma drives Matheesha Pathirana beautifully for four!",
    "Rohit Sharma",
    "Matheesha Pathirana"
  );
  assert.equal(template, "{{batter}} drives {{bowler}} beautifully for four!");

  const filled = applyPlayerNames(template, "Virat Kohli", "Wanindu Hasaranga");
  assert.equal(
    filled,
    "Virat Kohli drives Wanindu Hasaranga beautifully for four!"
  );

  const missingFilled = applyPlayerNames(template, "", null);
  assert.equal(
    missingFilled,
    "the batter drives the bowler beautifully for four!"
  );
});

test("Gemini quota 429 enters cooldown and skips subsequent calls", async () => {
  const originalFetch = globalThis.fetch;
  const originalKey = process.env.GEMINI_API_KEY;
  process.env.GEMINI_API_KEY = "test_dummy_key";
  resetAiCooldown();

  let fetchCalls = 0;
  globalThis.fetch = async () => {
    fetchCalls++;
    return new Response(JSON.stringify({ error: { message: "Quota exceeded" } }), {
      status: 429,
      headers: { "Content-Type": "application/json" },
    });
  };

  try {
    await assert.rejects(() => generateText("Test prompt 1"), (err) => err.code === "AI_QUOTA_EXCEEDED");
    assert.equal(fetchCalls, 1);
    assert.equal(isGeminiAvailable(), false);

    // Second call during cooldown must NOT hit fetch again!
    await assert.rejects(() => generateText("Test prompt 2"), (err) => err.code === "AI_COOLDOWN");
    assert.equal(fetchCalls, 1);
  } finally {
    globalThis.fetch = originalFetch;
    process.env.GEMINI_API_KEY = originalKey;
    resetAiCooldown();
  }
});

test("G2 Innings summary: computes stats and returns exactly 3 verified highlights", () => {
  const sampleBalls = [
    { batter: "Rohit Sharma", bowler: "Matheesha Pathirana", batRuns: 4, extras: 0, totalRuns: 4, legal: true, wicket: false },
    { batter: "Rohit Sharma", bowler: "Matheesha Pathirana", batRuns: 6, extras: 0, totalRuns: 6, legal: true, wicket: false },
    { batter: "Rohit Sharma", bowler: "Wanindu Hasaranga", batRuns: 0, extras: 0, totalRuns: 0, legal: true, wicket: true },
  ];
  const stats = buildInningsStats(sampleBalls, "India", "Sri Lanka", 1);
  assert.equal(stats.totalRuns, 10);
  assert.equal(stats.totalWickets, 1);
  assert.equal(stats.fours, 1);
  assert.equal(stats.sixes, 1);
  assert.deepEqual(stats.topBatter, { name: "Rohit Sharma", runs: 10 });
  assert.deepEqual(stats.topBowler, { name: "Wanindu Hasaranga", wickets: 1 });

  const highlights = buildFallbackHighlights(stats);
  assert.equal(highlights.length, 3);
  assert.match(highlights[0], /India/);
  assert.match(highlights[1], /Rohit Sharma/);
  assert.match(highlights[2], /Wanindu Hasaranga/);

  const summaryText1 = buildFallbackSummaryText(stats);
  assert.match(summaryText1, /India scored 10\/1/);
  assert.match(summaryText1, /Rohit Sharma/);

  // Innings 2 summary includes final match result and winning team
  const inn2Stats = buildInningsStats(sampleBalls, "Sri Lanka", "India", 2);
  const inn2Highlights = buildFallbackHighlights(inn2Stats, "India won by 10 runs");
  assert.equal(inn2Highlights.length, 3);
  assert.match(inn2Highlights[2], /India won by 10 runs/);
  const summaryText2 = buildFallbackSummaryText(inn2Stats, "India won by 10 runs");
  assert.match(summaryText2, /Final Result: India won by 10 runs/);
});

test("G2 cycleId, jobId deduplication, schema indexes, and stale-cycle guard", async () => {
  // 1. Unique cycleId per run
  const c1 = buildCycleId("demo", 1);
  const c2 = buildCycleId("demo", 1);
  assert.notEqual(c1, c2);
  assert.match(c1, /^demo_1_cycle|^demo_cycle_1_/);

  // 2. Deterministic BullMQ jobId per cycle + innings
  assert.equal(buildSummaryJobId("demo", c1, 1), buildSummaryJobId("demo", c1, 1));
  assert.notEqual(buildSummaryJobId("demo", c1, 1), buildSummaryJobId("demo", c2, 1));
  assert.notEqual(buildSummaryJobId("demo", c1, 1), buildSummaryJobId("demo", c1, 2));

  // 3. Dedicated collection & indexes on InningsSummary model
  assert.equal(InningsSummary.collection.collectionName, "inningssummaries");
  const indexes = InningsSummary.schema.indexes();
  const hasUniqueMatchInnings = indexes.some(
    ([fields, opts]) =>
      fields.matchId === 1 && fields.inningsNumber === 1 && opts?.unique === true
  );
  const hasMatchCycleIndex = indexes.some(
    ([fields]) => fields.matchId === 1 && fields.cycleId === 1
  );
  assert.equal(hasUniqueMatchInnings, true);
  assert.equal(hasMatchCycleIndex, true);

  // Highlights validator requires exactly 3 items
  const invalidDoc = new InningsSummary({
    matchId: "demo",
    inningsNumber: 1,
    cycleId: c1,
    battingTeam: "India",
    bowlingTeam: "Sri Lanka",
    highlights: ["Only one highlight"],
    source: "fallback",
  });
  await assert.rejects(() => invalidDoc.validate(), (err) => Boolean(err?.errors?.highlights));

  // 4. Stale cycle must NOT overwrite newer cycle
  let updateCalls = 0;
  let lastFilter = null;
  let lastOptions = null;

  const mockMatchModel = {
    async findOne() {
      return { matchId: "demo", sessionId: "demo_2_999", cycleId: c2 };
    },
  };
  const mockSummaryModel = {
    async updateOne(filter, _update, options) {
      updateCalls += 1;
      lastFilter = filter;
      lastOptions = options;
      return { upsertedCount: 0, modifiedCount: 1 };
    },
  };

  const staleRes = await saveSummaryIfCurrentCycle(
    {
      matchId: "demo",
      inningsNumber: 1,
      cycleId: c1,
      battingTeam: "India",
      bowlingTeam: "Sri Lanka",
      highlights: ["a", "b", "c"],
      source: "fallback",
      stats: {},
      generatedAt: new Date(),
    },
    { MatchModel: mockMatchModel, SummaryModel: mockSummaryModel }
  );
  assert.deepEqual(staleRes, { saved: false, reason: "stale_cycle" });
  assert.equal(updateCalls, 0);

  // 5. Current cycle uses updateOne with upsert + cycleId != guard
  const okRes = await saveSummaryIfCurrentCycle(
    {
      matchId: "demo",
      inningsNumber: 1,
      cycleId: c2,
      battingTeam: "India",
      bowlingTeam: "Sri Lanka",
      highlights: ["a", "b", "c"],
      source: "fallback",
      stats: {},
      generatedAt: new Date(),
    },
    { MatchModel: mockMatchModel, SummaryModel: mockSummaryModel }
  );
  assert.equal(okRes.saved, true);
  assert.equal(updateCalls, 1);
  assert.deepEqual(lastFilter, {
    matchId: "demo",
    inningsNumber: 1,
    cycleId: { $ne: c2 },
  });
  assert.deepEqual(lastOptions, { upsert: true });

  // 6. Duplicate same-cycle write hitting E11000 is caught cleanly
  const dupSummaryModel = {
    async updateOne() {
      const err = new Error("duplicate key");
      err.code = 11000;
      throw err;
    },
  };
  const dupRes = await saveSummaryIfCurrentCycle(
    {
      matchId: "demo",
      inningsNumber: 1,
      cycleId: c2,
      battingTeam: "India",
      bowlingTeam: "Sri Lanka",
      highlights: ["a", "b", "c"],
      source: "fallback",
      stats: {},
      generatedAt: new Date(),
    },
    { MatchModel: mockMatchModel, SummaryModel: dupSummaryModel }
  );
  assert.deepEqual(dupRes, { saved: false, reason: "already_generated" });
});

test("Ask the Match analytics: SR (wides excluded), economy, partnerships, RRR, and allowlist", () => {
  const balls = [
    { seq: 1, over: 0, delivery: 1, batter: "Shubman Gill", bowler: "Matheesha Pathirana", batRuns: 4, extras: 0, extraType: null, totalRuns: 4, legal: true, wicket: false },
    { seq: 2, over: 0, delivery: 1, batter: "Shubman Gill", bowler: "Matheesha Pathirana", batRuns: 0, extras: 1, extraType: "wide", totalRuns: 1, legal: false, wicket: false },
    { seq: 3, over: 0, delivery: 2, batter: "Shubman Gill", bowler: "Matheesha Pathirana", batRuns: 6, extras: 0, extraType: null, totalRuns: 6, legal: true, wicket: false },
    { seq: 4, over: 0, delivery: 3, batter: "Shubman Gill", bowler: "Matheesha Pathirana", batRuns: 0, extras: 0, extraType: null, totalRuns: 0, legal: true, wicket: true, wicketType: "bowled" },
  ];

  const stats = computeInningsAnalytics(
    balls,
    { inningsNumber: 2, battingTeam: "India", bowlingTeam: "Sri Lanka" },
    { maxOvers: 5, target: 25 }
  );

  assert.equal(stats.totalRuns, 11);
  assert.equal(stats.totalWickets, 1);
  assert.equal(stats.legalBalls, 3);
  assert.equal(stats.overs, "0.3");
  assert.equal(stats.runsNeeded, 14);
  assert.equal(stats.ballsRemaining, 27);
  assert.equal(stats.requiredRunRate, 3.11);

  const gill = stats.battingScorecard.find((b) => b.name === "Shubman Gill");
  assert.equal(gill.runs, 10);
  // Wide must NOT count as a ball faced.
  assert.equal(gill.ballsFaced, 3);
  assert.equal(gill.strikeRate, 333.33);
  assert.equal(gill.isOut, true);

  const bowler = stats.bowlingScorecard[0];
  assert.equal(bowler.wickets, 1);
  assert.equal(bowler.runsConceded, 11);
  assert.equal(bowler.wides, 1);
  assert.equal(bowler.economy, 22);

  assert.equal(stats.partnerships.length, 1);
  assert.equal(stats.partnerships[0].runs, 11);
  assert.equal(stats.fallOfWickets.length, 1);
  assert.equal(stats.fallOfWickets[0].batter, "Shubman Gill");

  // Allowlist must reject arbitrary / unsafe queries.
  assert.equal(ALLOWED_DATA_NEEDS.has("partnerships"), true);
  assert.equal(ALLOWED_DATA_NEEDS.has("$where"), false);
  assert.equal(ALLOWED_DATA_NEEDS.has("dropDatabase"), false);
});

test("Ask the Match fallback: follow-up pronoun resolution, out-of-scope, completed match, and schema index", () => {
  const match = {
    matchId: "demo",
    teamA: "India",
    teamB: "Sri Lanka",
    status: "live",
    currentInnings: 1,
    maxOvers: 5,
    target: null,
    result: null,
  };
  const players = getAllKnownPlayers(match);

  // Out-of-scope question rejected politely
  const oosPlan = buildFallbackPlan("What is the weather tomorrow?", match, players, {});
  assert.equal(oosPlan.inScope, false);

  // Follow-up pronoun resolution using lastContext
  const followUpPlan = buildFallbackPlan(
    "What is his strike rate?",
    match,
    players,
    { lastPlayers: ["Shubman Gill"] }
  );
  assert.equal(followUpPlan.inScope, true);
  assert.deepEqual(followUpPlan.players, ["Shubman Gill"]);
  assert.ok(followUpPlan.dataNeeds.includes("player_batting"));

  const statsResult = {
    activeInnings: {
      inningsNumber: 1,
      battingTeam: "India",
      ballsCount: 3,
      totalRuns: 10,
      totalWickets: 0,
      overs: "0.3",
      runRate: 20,
      target: null,
      requiredRunRate: null,
    },
    verifiedData: {
      playerBatting: [
        { innings: 1, name: "Shubman Gill", runs: 10, ballsFaced: 3, strikeRate: 333.33, fours: 1, sixes: 1, isOut: false },
      ],
      playerBowling: [],
    },
    unavailableNotes: [],
  };

  const ballsAnswer = buildFallbackAnswer(
    "How many balls did he face?",
    followUpPlan,
    statsResult,
    match
  );
  assert.match(ballsAnswer, /Shubman Gill.*3 ball/i);

  const srAnswer = buildFallbackAnswer(
    "What is his strike rate?",
    followUpPlan,
    statsResult,
    match
  );
  assert.match(srAnswer, /Shubman Gill.*333\.33/i);

  // Completed match answer
  const doneMatch = { ...match, status: "completed", result: "India won by 8 runs" };
  const resultPlan = buildFallbackPlan("Who won the match?", doneMatch, players, {});
  const resultAnswer = buildFallbackAnswer("Who won the match?", resultPlan, statsResult, doneMatch);
  assert.match(resultAnswer, /India won by 8 runs/);

  // AskConversation unique index on { userId, matchId }
  assert.equal(AskConversation.collection.collectionName, "askconversations");
  const hasUniqueUserMatch = AskConversation.schema
    .indexes()
    .some(([fields, opts]) => fields.userId === 1 && fields.matchId === 1 && opts?.unique === true);
  assert.equal(hasUniqueUserMatch, true);
});

test("Push notifications: wicket payload, normal delivery skip, deduplication, and stale cleanup", async () => {
  const payload = buildWicketNotificationPayload({
    matchId: "demo",
    inningsNumber: 1,
    ballSeq: 6,
    batter: "Virat Kohli",
    battingTeam: "India",
    bowlingTeam: "Sri Lanka",
    runs: 95,
    wickets: 3,
    overs: "12.4",
  });
  assert.equal(payload.title, "WICKET! India lose another wicket");
  assert.match(payload.body, /Virat Kohli is dismissed!/);
  assert.match(payload.body, /India: 95\/3 \(12\.4 overs\)/);
  assert.match(payload.body, /Sri Lanka strike again!/);
  assert.equal(payload.data.url, "/matches/demo");

  // Normal delivery (wicket: false) must not trigger a notification
  const normalResult = await sendWicketNotification({
    matchId: "demo",
    sessionId: "s1",
    inningsNumber: 1,
    ballSeq: 5,
    wicket: false,
  });
  assert.equal(normalResult.skipped, "not_wicket");

  // Unique event key uses matchId, sessionId, inningsNumber, ballSeq
  assert.equal(
    buildWicketEventKey({
      matchId: "demo",
      sessionId: "s1",
      inningsNumber: 1,
      ballSeq: 6,
    }),
    "demo:s1:1:6"
  );

  // Mocked delivery to 2 devices (1 succeeds, 1 returns 410 Gone) + duplicate guard
  const createdKeys = new Set();
  const removedEndpoints = [];
  const sentPayloads = [];

  const mockLogModel = {
    async create(doc) {
      if (createdKeys.has(doc.eventKey)) {
        const err = new Error("Duplicate key");
        err.code = 11000;
        throw err;
      }
      createdKeys.add(doc.eventKey);
      return doc;
    },
    async updateOne() {
      return { modifiedCount: 1 };
    },
  };

  const mockSubModel = {
    find() {
      return {
        lean: async () => [
          { endpoint: "https://push.example/device-1", keys: { p256dh: "a", auth: "b" } },
          { endpoint: "https://push.example/device-2", keys: { p256dh: "c", auth: "d" } },
        ],
      };
    },
    async deleteMany(filter) {
      removedEndpoints.push(...(filter.endpoint?.$in || []));
      return { deletedCount: removedEndpoints.length };
    },
  };

  const mockPushClient = {
    async sendNotification(sub, body) {
      if (sub.endpoint.endsWith("device-2")) {
        const err = new Error("Gone");
        err.statusCode = 410;
        throw err;
      }
      sentPayloads.push(JSON.parse(body));
      return { statusCode: 201 };
    },
  };

  const wicketEvent = {
    matchId: "demo",
    sessionId: "s_test_unique",
    inningsNumber: 1,
    ballSeq: 6,
    wicket: true,
    batter: "Virat Kohli",
    battingTeam: "India",
    bowlingTeam: "Sri Lanka",
    runs: 25,
    wickets: 1,
    overs: "1.0",
  };

  const firstSend = await sendWicketNotification(wicketEvent, {
    LogModel: mockLogModel,
    SubModel: mockSubModel,
    pushClient: mockPushClient,
    isConfigured: true,
  });
  assert.equal(firstSend.sent, 1);
  assert.equal(firstSend.removedStale, 1);
  assert.deepEqual(removedEndpoints, ["https://push.example/device-2"]);
  assert.equal(sentPayloads.length, 1);

  // Second call for the same wicket event must be skipped as duplicate
  const dupSend = await sendWicketNotification(wicketEvent, {
    LogModel: mockLogModel,
    SubModel: mockSubModel,
    pushClient: mockPushClient,
    isConfigured: true,
  });
  assert.equal(dupSend.sent, 0);
  assert.ok(dupSend.skipped.startsWith("duplicate"));
});

test("Admin simulator control: start/stop persistence, idempotency, and 401/403 auth guard", async () => {
  // 1. Auth guard: unauthenticated -> 401, normal user -> 403, admin -> next()
  const res401 = { statusCode: 0, body: null, status(c) { this.statusCode = c; return this; }, json(b) { this.body = b; return this; } };
  requireAdmin({ user: null }, res401, () => assert.fail("Should not call next"));
  assert.equal(res401.statusCode, 401);

  const res403 = { statusCode: 0, body: null, status(c) { this.statusCode = c; return this; }, json(b) { this.body = b; return this; } };
  requireAdmin({ user: { role: "user" } }, res403, () => assert.fail("Should not call next"));
  assert.equal(res403.statusCode, 403);

  let adminAllowed = false;
  requireAdmin({ user: { role: "admin" } }, res403, () => { adminAllowed = true; });
  assert.equal(adminAllowed, true);

  // 2. State persistence & idempotent start/stop
  let running = false;
  let startCalls = 0;
  let stopCalls = 0;
  const matchDoc = {
    matchId: "demo",
    teamA: "India",
    teamB: "Sri Lanka",
    status: "live",
    currentInnings: 1,
    simulatorEnabled: false,
  };

  const mockMatchModel = {
    async findOne() {
      return matchDoc;
    },
    async findOneAndUpdate(_filter, update) {
      if (update?.$set && "simulatorEnabled" in update.$set) {
        matchDoc.simulatorEnabled = update.$set.simulatorEnabled;
      }
      return matchDoc;
    },
  };

  const published = [];
  const deps = {
    MatchModel: mockMatchModel,
    isSimulatorRunning: () => running,
    startSimulator: async () => {
      startCalls += 1;
      if (running) return { status: "already_running" };
      running = true;
      return { status: "started" };
    },
    stopSimulator: () => {
      stopCalls += 1;
      running = false;
    },
    publishEvent: async (ch, payload) => {
      published.push({ ch, payload });
      return true;
    },
  };

  const initial = await getSimulatorStatus(deps);
  assert.equal(initial.running, false);
  assert.equal(initial.simulatorEnabled, false);
  assert.equal(initial.matchName, "India vs Sri Lanka");

  // Start + duplicate start
  const s1 = await enableAndStartSimulator(deps);
  assert.equal(s1.running, true);
  assert.equal(s1.simulatorEnabled, true);
  assert.equal(s1.action, "started");

  const s2 = await enableAndStartSimulator(deps);
  assert.equal(s2.running, true);
  assert.equal(s2.action, "already_running");
  assert.equal(startCalls, 2);

  // Stop + duplicate stop
  const st1 = await disableAndStopSimulator(deps);
  assert.equal(st1.running, false);
  assert.equal(st1.simulatorEnabled, false);
  assert.equal(st1.action, "stopped");

  const st2 = await disableAndStopSimulator(deps);
  assert.equal(st2.running, false);
  assert.equal(st2.simulatorEnabled, false);
  assert.equal(stopCalls, 2);
  assert.equal(published.length, 4);
});

test("Forgot password OTP flow: send, cooldown, verify, attempts, expiry, reset, role preservation & email failure", async () => {
  const users = new Map();
  const resets = new Map();
  let sentEmails = [];
  let currentTime = 1_700_000_000_000;

  const oldHash = await bcrypt.hash("OldPass123", 10);
  users.set("user@example.com", {
    _id: "u1",
    name: "Fan User",
    email: "user@example.com",
    password: oldHash,
    role: "user",
    tokenVersion: 0,
  });
  users.set("admin@example.com", {
    _id: "a1",
    name: "Admin User",
    email: "admin@example.com",
    password: oldHash,
    role: "admin",
    tokenVersion: 0,
  });

  const mockUserModel = {
    async findOne({ email }) {
      return users.get(email) || null;
    },
    async findOneAndUpdate({ _id }, update) {
      for (const u of users.values()) {
        if (u._id === _id) {
          if (update.$set?.password) u.password = update.$set.password;
          if (update.$inc?.tokenVersion) u.tokenVersion += update.$inc.tokenVersion;
          return u;
        }
      }
      return null;
    },
  };

  const mockResetModel = {
    async findOne(query) {
      for (const r of resets.values()) {
        if (query.userId && r.userId === query.userId) return r;
        if (query.email && r.email === query.email) return r;
      }
      return null;
    },
    async findOneAndUpdate(query, update) {
      if (query.resetTokenHash) {
        for (const r of resets.values()) {
          if (
            r.resetTokenHash === query.resetTokenHash &&
            r.resetTokenUsed === false &&
            new Date(r.resetTokenExpiresAt).getTime() > query.resetTokenExpiresAt.$gt.getTime()
          ) {
            Object.assign(r, update.$set);
            return r;
          }
        }
        return null;
      }
      const existing = resets.get(query.userId) || { _id: `r_${query.userId}` };
      Object.assign(existing, update.$set);
      resets.set(query.userId, existing);
      return existing;
    },
    async updateOne({ _id }, update) {
      for (const r of resets.values()) {
        if (r._id === _id) {
          Object.assign(r, update.$set);
        }
      }
    },
  };

  const deps = {
    UserModel: mockUserModel,
    ResetModel: mockResetModel,
    now: () => currentTime,
    sendEmailFn: async (mail) => {
      sentEmails.push(mail);
    },
  };

  // 1. Unregistered email returns generic message and sends NO email
  const unreg = await requestPasswordResetOtp({ email: "nobody@example.com" }, deps);
  assert.equal(unreg.message, GENERIC_OTP_SENT_MESSAGE);
  assert.equal(sentEmails.length, 0);

  // 2. Registered email receives 6-digit OTP; DB stores only hash
  const reg = await requestPasswordResetOtp({ email: "user@example.com" }, deps);
  assert.equal(reg.message, GENERIC_OTP_SENT_MESSAGE);
  assert.equal(sentEmails.length, 1);
  const otp1 = sentEmails[0].otp;
  assert.match(otp1, /^\d{6}$/);
  assert.notEqual(resets.get("u1").otpHash, otp1);

  // 3. Resend cooldown (60s) blocks immediate resend
  await assert.rejects(
    () => requestPasswordResetOtp({ email: "user@example.com" }, deps),
    (err) => err.statusCode === 429
  );

  // 4. More than 5 incorrect OTP attempts are blocked (429)
  for (let i = 1; i <= 4; i++) {
    await assert.rejects(
      () => verifyPasswordResetOtp({ email: "user@example.com", otp: "000000" }, deps),
      (err) => err.statusCode === 400
    );
  }
  await assert.rejects(
    () => verifyPasswordResetOtp({ email: "user@example.com", otp: "000000" }, deps),
    (err) => err.statusCode === 429
  );

  // 5. After cooldown, request a fresh OTP; verify expired OTP is rejected
  currentTime += 61_000;
  await requestPasswordResetOtp({ email: "user@example.com" }, deps);
  const otp2 = sentEmails[1].otp;
  currentTime += 5 * 60_000 + 1000; // > 5 minutes
  await assert.rejects(
    () => verifyPasswordResetOtp({ email: "user@example.com", otp: otp2 }, deps),
    (err) => err.statusCode === 400 && /expired/i.test(err.message)
  );

  // 6. Fresh OTP succeeds, cannot be reused, resets password, preserves user role, invalidates tokenVersion
  currentTime += 61_000;
  await requestPasswordResetOtp({ email: "user@example.com" }, deps);
  const otp3 = sentEmails[2].otp;
  const verified = await verifyPasswordResetOtp({ email: "user@example.com", otp: otp3 }, deps);
  assert.ok(verified.resetToken);

  // OTP cannot be reused
  await assert.rejects(
    () => verifyPasswordResetOtp({ email: "user@example.com", otp: otp3 }, deps),
    (err) => err.statusCode === 400
  );

  // Reset password
  const resetRes = await resetPasswordWithToken(
    { resetToken: verified.resetToken, newPassword: "NewSecurePassword123" },
    deps
  );
  assert.match(resetRes.message, /reset successfully/i);

  // Reset token cannot be reused
  await assert.rejects(
    () => resetPasswordWithToken({ resetToken: verified.resetToken, newPassword: "AnotherPass123" }, deps),
    (err) => err.statusCode === 400
  );

  const updatedUser = users.get("user@example.com");
  assert.equal(updatedUser.role, "user");
  assert.equal(updatedUser.tokenVersion, 1);
  assert.equal(await bcrypt.compare("OldPass123", updatedUser.password), false);
  assert.equal(await bcrypt.compare("NewSecurePassword123", updatedUser.password), true);

  // 7. Admin remains admin after resetting password
  await requestPasswordResetOtp({ email: "admin@example.com" }, deps);
  const adminOtp = sentEmails[3].otp;
  const adminVerified = await verifyPasswordResetOtp({ email: "admin@example.com", otp: adminOtp }, deps);
  await resetPasswordWithToken(
    { resetToken: adminVerified.resetToken, newPassword: "AdminNewPass123" },
    deps
  );
  assert.equal(users.get("admin@example.com").role, "admin");
  assert.equal(users.get("admin@example.com").tokenVersion, 1);

  // 8. Email service failure is handled gracefully and does not claim OTP was sent
  await assert.rejects(
    () =>
      sendPasswordResetOtpEmail(
        { to: "user@example.com", name: "Fan", otp: "123456" },
        {
          transporter: {
            async sendMail() {
              throw new Error("SMTP connection refused");
            },
          },
        }
      ),
    (err) => err.statusCode === 502 || err.statusCode === 503
  );
});
