import { useMemo } from "react";
import { TeamFlag, getTeamShortCode } from "./TeamFlag.jsx";

function formatOvers(legalBalls) {
  const overs = Math.floor(legalBalls / 6);
  const rem = legalBalls % 6;
  return `${overs}.${rem}`;
}

function getEventLabel(ball) {
  if (ball.wicket) {
    return ball.wicketType ? `OUT (${ball.wicketType})` : "OUT";
  }
  if (ball.extraType === "wide") {
    return ball.totalRuns > 1 ? `wide (+${ball.totalRuns})` : "wide";
  }
  if (ball.extraType === "no-ball") {
    return ball.totalRuns > 1 ? `no ball (+${ball.totalRuns})` : "no ball";
  }
  if (ball.batRuns === 6) return "SIX";
  if (ball.batRuns === 4) return "FOUR";
  if (ball.totalRuns === 0) return "no run";
  return `${ball.totalRuns} run${ball.totalRuns === 1 ? "" : "s"}`;
}

function getFeedBadge(ball) {
  if (ball.wicket) {
    return { text: "W", className: "bg-red-600 text-white" };
  }
  if (ball.batRuns === 6) {
    return { text: "6", className: "bg-sky-600 text-white" };
  }
  if (ball.batRuns === 4) {
    return { text: "4", className: "bg-[#0b318e] text-white" };
  }
  if (ball.extraType === "wide") {
    return { text: "Wd", className: "bg-amber-500 text-white" };
  }
  if (ball.extraType === "no-ball") {
    return { text: "Nb", className: "bg-amber-500 text-white" };
  }
  return null;
}

function getRecentToken(ball) {
  if (ball.wicket) return { text: "W", tone: "text-red-600 font-bold" };
  if (ball.extraType === "wide") return { text: `Wd${ball.totalRuns > 1 ? ball.totalRuns : ""}`, tone: "text-amber-700 font-semibold" };
  if (ball.extraType === "no-ball") return { text: `Nb${ball.totalRuns > 1 ? ball.totalRuns : ""}`, tone: "text-amber-700 font-semibold" };
  if (ball.batRuns === 6) return { text: "6", tone: "text-sky-700 font-bold" };
  if (ball.batRuns === 4) return { text: "4", tone: "text-[#0b318e] font-bold" };
  return { text: String(ball.totalRuns || 0), tone: "text-slate-700" };
}

function LiveFeedView({ match, score, balls, commentary }) {
  const activeInnings = score ? score.innings : match.currentInnings || 1;
  const inningsInfo =
    (match.innings || []).find((inn) => inn.inningsNumber === activeInnings) ||
    null;

  const battingTeam =
    inningsInfo?.battingTeam ||
    (activeInnings === 2 ? match.teamB : match.teamA);

  const inningsBalls = useMemo(
    () =>
      balls
        .filter((b) => b.innings === activeInnings)
        .sort((a, b) => a.seq - b.seq),
    [balls, activeInnings]
  );

  // Build commentary lookup by (inningsNumber, ballSeq)
  const commentaryMap = useMemo(() => {
    const map = new Map();
    for (const item of commentary || []) {
      map.set(`${item.inningsNumber}-${item.ballSeq}`, item.commentary);
    }
    return map;
  }, [commentary]);

  // Compute live batting, bowling, and completed over summaries
  const liveStats = useMemo(() => {
    const batterMap = new Map();
    const bowlerMap = new Map();
    const overStats = new Map(); // overNumber -> { balls, runs, wickets, bowler, endScore, endWickets, battersSnapshot, bowlerSnapshot }

    let totalRuns = 0;
    let totalWickets = 0;
    let legalBalls = 0;
    let lastBatter = null;
    let lastBowler = null;

    let partnershipRuns = 0;
    let partnershipBalls = 0;
    let lastWicket = null;

    // Track per-over runs & maidens
    for (const ball of inningsBalls) {
      const batRuns = ball.batRuns || 0;
      const ballTotal = ball.totalRuns ?? batRuns + (ball.extras || 0);
      const isLegal = Boolean(ball.legal);
      const isWicket = Boolean(ball.wicket);

      totalRuns += ballTotal;
      if (isLegal) legalBalls += 1;
      if (isWicket) totalWickets += 1;

      partnershipRuns += ballTotal;
      if (isLegal) partnershipBalls += 1;

      if (ball.batter) {
        lastBatter = ball.batter;
        if (!batterMap.has(ball.batter)) {
          batterMap.set(ball.batter, {
            name: ball.batter,
            runs: 0,
            balls: 0,
            fours: 0,
            sixes: 0,
            isOut: false,
            lastSeq: ball.seq,
          });
        }
        const b = batterMap.get(ball.batter);
        b.runs += batRuns;
        if (isLegal) b.balls += 1;
        if (batRuns === 4) b.fours += 1;
        if (batRuns === 6) b.sixes += 1;
        if (isWicket) {
          b.isOut = true;
          lastWicket = {
            batter: ball.batter,
            bowler: ball.bowler,
            wicketType: ball.wicketType || "out",
            runs: b.runs,
            balls: b.balls,
            score: totalRuns,
            wickets: totalWickets,
            over: formatOvers(legalBalls),
          };
          partnershipRuns = 0;
          partnershipBalls = 0;
        }
        b.lastSeq = ball.seq;
      }

      if (ball.bowler) {
        lastBowler = ball.bowler;
        if (!bowlerMap.has(ball.bowler)) {
          bowlerMap.set(ball.bowler, {
            name: ball.bowler,
            legalBalls: 0,
            runsConceded: 0,
            wickets: 0,
            maidens: 0,
            lastSeq: ball.seq,
          });
        }
        const bw = bowlerMap.get(ball.bowler);
        bw.runsConceded += ballTotal;
        if (isLegal) bw.legalBalls += 1;
        if (isWicket) bw.wickets += 1;
        bw.lastSeq = ball.seq;
      }

      const overNum = ball.over;
      if (!overStats.has(overNum)) {
        overStats.set(overNum, {
          overNumber: overNum,
          balls: [],
          legalCount: 0,
          runsInOver: 0,
          bowlerName: ball.bowler,
        });
      }
      const ov = overStats.get(overNum);
      ov.balls.push(ball);
      ov.runsInOver += ballTotal;
      if (isLegal) ov.legalCount += 1;
      ov.bowlerName = ball.bowler;

      // Snapshot at end of completed over (6 legal balls)
      if (isLegal && ov.legalCount === 6) {
        const bw = bowlerMap.get(ball.bowler);
        if (ov.runsInOver === 0 && bw) {
          bw.maidens += 1;
        }
        const activeBattersSnap = Array.from(batterMap.values())
          .filter((bt) => !bt.isOut)
          .sort((a, b) => b.lastSeq - a.lastSeq)
          .slice(0, 2)
          .map((bt) => ({ name: bt.name, runs: bt.runs, balls: bt.balls }));

        ov.completed = true;
        ov.endScore = totalRuns;
        ov.endWickets = totalWickets;
        ov.battersSnapshot = activeBattersSnap;
        ov.bowlerSnapshot = bw
          ? {
              name: bw.name,
              overs: formatOvers(bw.legalBalls),
              maidens: bw.maidens,
              runs: bw.runsConceded,
              wickets: bw.wickets,
            }
          : null;
        ov.endSeq = ball.seq;
      }
    }

    const activeBatters = Array.from(batterMap.values())
      .filter((b) => !b.isOut)
      .sort((a, b) => b.lastSeq - a.lastSeq)
      .slice(0, 2)
      .map((b) => ({
        ...b,
        isStriker: b.name === lastBatter,
        sr: b.balls > 0 ? ((b.runs / b.balls) * 100).toFixed(2) : "0.00",
      }));

    const recentBowlers = Array.from(bowlerMap.values())
      .sort((a, b) => b.lastSeq - a.lastSeq)
      .slice(0, 2)
      .map((bw) => {
        const oversDec = bw.legalBalls / 6;
        return {
          ...bw,
          isCurrent: bw.name === lastBowler,
          overs: formatOvers(bw.legalBalls),
          eco: oversDec > 0 ? (bw.runsConceded / oversDec).toFixed(2) : "0.00",
        };
      });

    // Last 2 overs (or up to last 12 legal balls) summary
    let recentLegalCount = 0;
    let recentRuns = 0;
    let recentWickets = 0;
    for (let i = inningsBalls.length - 1; i >= 0 && recentLegalCount < 12; i--) {
      const b = inningsBalls[i];
      recentRuns += b.totalRuns ?? (b.batRuns || 0) + (b.extras || 0);
      if (b.wicket) recentWickets += 1;
      if (b.legal) recentLegalCount += 1;
    }
    const recentOversLabel =
      recentLegalCount > 6 ? "Last 2 overs" : "Last over";

    return {
      totalRuns,
      totalWickets,
      legalBalls,
      overs: formatOvers(legalBalls),
      runRate:
        legalBalls > 0 ? (totalRuns / (legalBalls / 6)).toFixed(2) : "0.00",
      activeBatters,
      recentBowlers,
      overStats,
      currentBowler: recentBowlers[0] || null,
      partnership: { runs: partnershipRuns, balls: partnershipBalls },
      lastWicket,
      recentSpan: {
        label: recentOversLabel,
        runs: recentRuns,
        wickets: recentWickets,
        hasBalls: inningsBalls.length > 0,
      },
    };
  }, [inningsBalls]);

  const runs = score ? score.runs : liveStats.totalRuns;
  const wickets = score ? score.wickets : liveStats.totalWickets;
  const overs = score ? score.overs : liveStats.overs;
  const runRate = score ? score.runRate : liveStats.runRate;
  const target =
    score && score.target !== undefined && score.target !== null
      ? score.target
      : match.target;

  // Recent balls (last 12 deliveries)
  const recentBalls = inningsBalls.slice(-12);

  // Feed items in reverse chronological order, interleaving completed Over Summary cards
  const feedItems = useMemo(() => {
    const reversed = [...inningsBalls].sort((a, b) => b.seq - a.seq);
    const items = [];
    const shownOverCards = new Set();

    for (const ball of reversed) {
      const ov = liveStats.overStats.get(ball.over);
      if (
        ov &&
        ov.completed &&
        ov.endSeq === ball.seq &&
        !shownOverCards.has(ov.overNumber)
      ) {
        shownOverCards.add(ov.overNumber);
        items.push({ type: "over_summary", key: `ov-${ov.overNumber}`, over: ov });
      }
      items.push({ type: "ball", key: `ball-${ball.seq}`, ball });
    }
    return items;
  }, [inningsBalls, liveStats.overStats]);

  // First innings summary line when in 2nd innings
  const firstInningsInfo =
    activeInnings === 2
      ? (match.innings || []).find((inn) => inn.inningsNumber === 1)
      : null;

  return (
    <div className="space-y-4">
      {/* Main Live Score & Mini-Tables Card */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
        {/* Top Score Header */}
        <div className="border-b border-slate-200 px-4 py-4 sm:px-5">
          {firstInningsInfo && (
            <div className="mb-1.5 flex items-center gap-2 text-xs font-semibold text-slate-500">
              <TeamFlag
                teamName={firstInningsInfo.battingTeam}
                className="h-3.5 w-5"
              />
              <span>
                {getTeamShortCode(firstInningsInfo.battingTeam)}{" "}
                {firstInningsInfo.totalRuns}-{firstInningsInfo.totalWickets} (
                {formatOvers(firstInningsInfo.legalBalls || 0)})
              </span>
            </div>
          )}

          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2.5">
              <TeamFlag teamName={battingTeam} className="h-5 w-7" />
              <span className="text-xl font-extrabold tracking-tight text-slate-900 sm:text-2xl">
                {getTeamShortCode(battingTeam)} {runs}-{wickets} ({overs})
              </span>
              <span className="text-xs font-semibold text-slate-500 sm:text-sm">
                CRR: {runRate}
              </span>
            </div>

            <span className="text-xs font-medium text-slate-500">
              Innings {activeInnings} • {match.maxOvers || 10} Ov
            </span>
          </div>

          {target !== null && target !== undefined && activeInnings === 2 && (
            <p className="mt-1.5 text-xs font-semibold text-[#0b318e] sm:text-sm">
              Target: {target}
              {runs < target
                ? ` • ${battingTeam} need ${target - runs} more runs to win`
                : " • Target achieved!"}
            </p>
          )}
        </div>

        {/* Live Batter & Bowler Mini-Table + Right-side Key Stats */}
        <div className="grid grid-cols-1 gap-4 p-4 lg:grid-cols-12 lg:items-start">
          <div className="overflow-x-auto lg:col-span-8">
            <table className="w-full min-w-[420px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-100 text-xs font-semibold text-slate-600">
                  <th className="px-3 py-2">Batter</th>
                  <th className="px-2.5 py-2 text-right">R</th>
                  <th className="px-2.5 py-2 text-right">B</th>
                  <th className="px-2.5 py-2 text-right">4s</th>
                  <th className="px-2.5 py-2 text-right">6s</th>
                  <th className="px-3 py-2 text-right">SR</th>
                </tr>
              </thead>
              <tbody>
                {liveStats.activeBatters.length === 0 ? (
                  <tr className="border-b border-slate-100">
                    <td
                      colSpan={6}
                      className="px-3 py-3 text-xs text-slate-500"
                    >
                      Waiting for batters...
                    </td>
                  </tr>
                ) : (
                  liveStats.activeBatters.map((batter) => (
                    <tr key={batter.name} className="border-b border-slate-100">
                      <td className="px-3 py-2 font-medium text-[#0b318e]">
                        {batter.name}
                        {batter.isStriker ? " *" : ""}
                      </td>
                      <td className="px-2.5 py-2 text-right font-bold text-slate-900">
                        {batter.runs}
                      </td>
                      <td className="px-2.5 py-2 text-right text-slate-700">
                        {batter.balls}
                      </td>
                      <td className="px-2.5 py-2 text-right text-slate-700">
                        {batter.fours}
                      </td>
                      <td className="px-2.5 py-2 text-right text-slate-700">
                        {batter.sixes}
                      </td>
                      <td className="px-3 py-2 text-right text-slate-700">
                        {batter.sr}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>

              <thead>
                <tr className="border-y border-slate-200 bg-slate-100 text-xs font-semibold text-slate-600">
                  <th className="px-3 py-2">Bowler</th>
                  <th className="px-2.5 py-2 text-right">O</th>
                  <th className="px-2.5 py-2 text-right">M</th>
                  <th className="px-2.5 py-2 text-right">R</th>
                  <th className="px-2.5 py-2 text-right">W</th>
                  <th className="px-3 py-2 text-right">ECO</th>
                </tr>
              </thead>
              <tbody>
                {liveStats.recentBowlers.length === 0 ? (
                  <tr>
                    <td
                      colSpan={6}
                      className="px-3 py-3 text-xs text-slate-500"
                    >
                      Waiting for bowler...
                    </td>
                  </tr>
                ) : (
                  liveStats.recentBowlers.map((bowler) => (
                    <tr key={bowler.name} className="border-b border-slate-100">
                      <td className="px-3 py-2 font-medium text-[#0b318e]">
                        {bowler.name}
                        {bowler.isCurrent ? " *" : ""}
                      </td>
                      <td className="px-2.5 py-2 text-right text-slate-700">
                        {bowler.overs}
                      </td>
                      <td className="px-2.5 py-2 text-right text-slate-700">
                        {bowler.maidens}
                      </td>
                      <td className="px-2.5 py-2 text-right text-slate-700">
                        {bowler.runsConceded}
                      </td>
                      <td className="px-2.5 py-2 text-right font-bold text-slate-900">
                        {bowler.wickets}
                      </td>
                      <td className="px-3 py-2 text-right text-slate-700">
                        {bowler.eco}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {/* Key Stats Panel on Right Side */}
          <div className="overflow-hidden rounded-lg border border-slate-200 bg-white lg:col-span-4">
            <div className="border-b border-slate-200 bg-slate-100 px-3.5 py-2 text-xs font-semibold text-slate-600">
              Key Stats
            </div>
            <div className="space-y-2.5 p-3.5 text-xs leading-relaxed text-slate-600">
              <p>
                <strong className="font-semibold text-slate-800">
                  Partnership:{" "}
                </strong>
                {liveStats.partnership.runs}({liveStats.partnership.balls})
              </p>

              {liveStats.lastWicket && (
                <p>
                  <strong className="font-semibold text-slate-800">
                    Last Wkt:{" "}
                  </strong>
                  {liveStats.lastWicket.batter}{" "}
                  {liveStats.lastWicket.wicketType === "bowled"
                    ? `b ${liveStats.lastWicket.bowler}`
                    : `${liveStats.lastWicket.wicketType} b ${liveStats.lastWicket.bowler}`}{" "}
                  {liveStats.lastWicket.runs}({liveStats.lastWicket.balls}) -{" "}
                  {liveStats.lastWicket.score}/{liveStats.lastWicket.wickets} in{" "}
                  {liveStats.lastWicket.over} ov.
                </p>
              )}

              {liveStats.recentSpan.hasBalls && (
                <p>
                  <strong className="font-semibold text-slate-800">
                    {liveStats.recentSpan.label}:{" "}
                  </strong>
                  {liveStats.recentSpan.runs} runs,{" "}
                  {liveStats.recentSpan.wickets} wkt
                  {liveStats.recentSpan.wickets === 1 ? "" : "s"}
                </p>
              )}

              <p>
                <strong className="font-semibold text-slate-800">
                  Format:{" "}
                </strong>
                {match.maxOvers || 10}-over match • {liveStats.legalBalls}/
                {(match.maxOvers || 10) * 6} balls
              </p>
            </div>
          </div>
        </div>

        {/* Recent Balls Strip */}
        <div className="flex flex-wrap items-center gap-2 border-t border-slate-200 bg-slate-50/70 px-4 py-2.5 text-xs">
          <span className="font-semibold text-[#0b318e]">Recent :</span>
          {recentBalls.length === 0 ? (
            <span className="text-slate-500">No deliveries yet</span>
          ) : (
            <div className="flex flex-wrap items-center gap-1.5">
              {recentBalls.map((ball, idx) => {
                const token = getRecentToken(ball);
                const prevBall = idx > 0 ? recentBalls[idx - 1] : null;
                const isNewOver = prevBall && prevBall.over !== ball.over;
                return (
                  <span key={ball.seq} className="inline-flex items-center gap-1.5">
                    {isNewOver && (
                      <span className="text-slate-300">|</span>
                    )}
                    <span className={token.tone}>{token.text}</span>
                  </span>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Live Commentary & Over Summary Feed */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5">
        {liveStats.currentBowler && (
          <p className="mb-3 border-b border-slate-100 pb-2.5 text-xs font-bold text-slate-900 sm:text-sm">
            {liveStats.currentBowler.name} [{liveStats.currentBowler.overs}-
            {liveStats.currentBowler.maidens}-
            {liveStats.currentBowler.runsConceded}-
            {liveStats.currentBowler.wickets}] is into the attack
          </p>
        )}

        {feedItems.length === 0 ? (
          <p className="py-6 text-center text-sm text-slate-500">
            Waiting for the first delivery and live commentary...
          </p>
        ) : (
          <div className="space-y-4">
            {feedItems.map((item) => {
              if (item.type === "over_summary") {
                const ov = item.over;
                return (
                  <div
                    key={item.key}
                    className="rounded-xl border border-slate-200 bg-slate-50/80 p-3.5 sm:p-4"
                  >
                    <div className="flex items-center justify-between border-b border-slate-200 pb-2 text-sm font-bold text-slate-900">
                      <div className="flex items-center gap-3">
                        <span>Over {ov.overNumber + 1}</span>
                        <span className="text-slate-300">|</span>
                        <span className="text-[#0b318e]">
                          {ov.endScore}-{ov.endWickets}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-1 text-xs font-semibold">
                        {ov.balls.map((b) => {
                          const t = getRecentToken(b);
                          return (
                            <span
                              key={b.seq}
                              className={`rounded bg-white px-1.5 py-0.5 border border-slate-200 ${t.tone}`}
                            >
                              {t.text}
                            </span>
                          );
                        })}
                      </div>
                    </div>

                    <div className="mt-2.5 grid gap-2 text-xs text-slate-700 sm:grid-cols-2">
                      <div className="space-y-1">
                        {(ov.battersSnapshot || []).map((bt) => (
                          <div
                            key={bt.name}
                            className="flex items-center justify-between pr-2"
                          >
                            <span className="font-medium text-slate-800">
                              {bt.name}
                            </span>
                            <span className="font-semibold text-slate-900">
                              {bt.runs} ({bt.balls})
                            </span>
                          </div>
                        ))}
                      </div>

                      {ov.bowlerSnapshot && (
                        <div className="flex items-center justify-between border-t border-slate-200 pt-2 sm:border-l sm:border-t-0 sm:pl-4 sm:pt-0">
                          <span className="font-medium text-slate-800">
                            {ov.bowlerSnapshot.name}
                          </span>
                          <span className="font-semibold text-slate-900">
                            {ov.bowlerSnapshot.overs}-{ov.bowlerSnapshot.maidens}
                            -{ov.bowlerSnapshot.runs}-{ov.bowlerSnapshot.wickets}
                          </span>
                        </div>
                      )}
                    </div>
                  </div>
                );
              }

              const ball = item.ball;
              const badge = getFeedBadge(ball);
              const aiText = commentaryMap.get(
                `${ball.innings}-${ball.seq}`
              );
              const eventLabel = getEventLabel(ball);

              return (
                <div
                  key={item.key}
                  className="flex items-start gap-3 border-b border-slate-100 pb-3.5 last:border-b-0 last:pb-0"
                >
                  <div className="flex w-11 shrink-0 flex-col items-center pt-0.5">
                    <span className="text-xs font-bold text-slate-900 sm:text-sm">
                      {ball.over}.{ball.delivery}
                    </span>
                    {badge && (
                      <span
                        className={`mt-1 flex h-6 w-6 items-center justify-center rounded-full text-[11px] font-bold ${badge.className}`}
                      >
                        {badge.text}
                      </span>
                    )}
                  </div>

                  <div className="min-w-0 flex-1 text-sm leading-relaxed text-slate-700">
                    <span className="text-slate-900">
                      {ball.bowler} to {ball.batter},{" "}
                    </span>
                    <strong className="font-bold text-slate-900">
                      {eventLabel}
                    </strong>
                    {aiText ? (
                      <span>, {aiText}</span>
                    ) : (
                      <span>.</span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

export default LiveFeedView;
