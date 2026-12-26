import { useEffect, useMemo, useState } from "react";
import { TeamFlag, getTeamShortCode } from "./TeamFlag.jsx";

function formatOvers(legalBalls) {
  const overs = Math.floor(legalBalls / 6);
  const rem = legalBalls % 6;
  return `${overs}.${rem}`;
}

function buildInningsScorecard(balls, inningsNumber, battingTeam, squadPlayers) {
  const inningsBalls = balls.filter((b) => b.innings === inningsNumber);

  const playerLookup = new Map();
  for (const p of squadPlayers || []) {
    playerLookup.set(p.name, p);
  }

  const battingMap = new Map();
  const battingOrder = [];
  const bowlingMap = new Map();
  const bowlingOrder = [];
  const fallOfWickets = [];

  let totalRuns = 0;
  let totalWickets = 0;
  let legalBalls = 0;
  let wides = 0;
  let noBalls = 0;

  for (const ball of inningsBalls) {
    const batRuns = ball.batRuns || 0;
    const extras = ball.extras || 0;
    const ballTotal = ball.totalRuns ?? batRuns + extras;
    const isLegal = Boolean(ball.legal);
    const isWicket = Boolean(ball.wicket);

    totalRuns += ballTotal;
    if (isLegal) legalBalls += 1;
    if (isWicket) totalWickets += 1;
    if (ball.extraType === "wide") wides += extras;
    if (ball.extraType === "no-ball") noBalls += extras;

    if (ball.batter) {
      if (!battingMap.has(ball.batter)) {
        battingMap.set(ball.batter, {
          name: ball.batter,
          runs: 0,
          balls: 0,
          fours: 0,
          sixes: 0,
          isOut: false,
          dismissalText: "not out",
        });
        battingOrder.push(ball.batter);
      }
      const batterRow = battingMap.get(ball.batter);
      batterRow.runs += batRuns;
      if (isLegal) batterRow.balls += 1;
      if (batRuns === 4) batterRow.fours += 1;
      if (batRuns === 6) batterRow.sixes += 1;
      if (isWicket) {
        batterRow.isOut = true;
        const wType = ball.wicketType || "out";
        batterRow.dismissalText =
          wType === "bowled"
            ? `b ${ball.bowler}`
            : `${wType} b ${ball.bowler}`;
      }
    }

    if (ball.bowler) {
      if (!bowlingMap.has(ball.bowler)) {
        bowlingMap.set(ball.bowler, {
          name: ball.bowler,
          legalBalls: 0,
          runsConceded: 0,
          wickets: 0,
          wides: 0,
          noBalls: 0,
        });
        bowlingOrder.push(ball.bowler);
      }
      const bowlerRow = bowlingMap.get(ball.bowler);
      bowlerRow.runsConceded += ballTotal;
      if (isLegal) bowlerRow.legalBalls += 1;
      if (isWicket) bowlerRow.wickets += 1;
      if (ball.extraType === "wide") bowlerRow.wides += extras;
      if (ball.extraType === "no-ball") bowlerRow.noBalls += extras;
    }

    if (isWicket) {
      fallOfWickets.push({
        wicketNumber: fallOfWickets.length + 1,
        score: totalRuns,
        batter: ball.batter,
        over: formatOvers(legalBalls),
      });
    }
  }

  const batters = battingOrder.map((name) => {
    const row = battingMap.get(name);
    const meta = playerLookup.get(name);
    const tags = [];
    if (meta?.isCaptain) tags.push("c");
    if (meta?.isWicketkeeper) tags.push("wk");
    const displayName =
      tags.length > 0 ? `${row.name} (${tags.join(" & ")})` : row.name;

    return {
      ...row,
      displayName,
      sr: row.balls > 0 ? ((row.runs / row.balls) * 100).toFixed(2) : "0.00",
    };
  });

  const didNotBat = (squadPlayers || [])
    .filter((p) => !battingMap.has(p.name))
    .map((p) => p.name);

  const bowlers = bowlingOrder.map((name) => {
    const row = bowlingMap.get(name);
    const oversDecimal = row.legalBalls / 6;
    return {
      ...row,
      overs: formatOvers(row.legalBalls),
      econ:
        oversDecimal > 0
          ? (row.runsConceded / oversDecimal).toFixed(2)
          : "0.00",
    };
  });

  const overs = formatOvers(legalBalls);
  const runRate =
    legalBalls > 0 ? (totalRuns / (legalBalls / 6)).toFixed(2) : "0.00";

  return {
    inningsNumber,
    battingTeam,
    totalRuns,
    totalWickets,
    overs,
    runRate,
    extrasTotal: wides + noBalls,
    wides,
    noBalls,
    batters,
    didNotBat,
    bowlers,
    fallOfWickets,
    hasStarted: inningsBalls.length > 0,
  };
}

function ScorecardView({ match, balls, squads }) {
  const availableInnings = useMemo(() => {
    const list = [];
    const inn1Meta = (match.innings || []).find((i) => i.inningsNumber === 1);
    const inn1Team = inn1Meta?.battingTeam || match.teamA;
    list.push({
      inningsNumber: 1,
      battingTeam: inn1Team,
      label: `${getTeamShortCode(inn1Team)} (1st Inn)`,
    });

    const hasSecondInnings =
      match.currentInnings >= 2 ||
      balls.some((b) => b.innings === 2) ||
      (match.innings || []).some((i) => i.inningsNumber === 2 && i.legalBalls > 0);

    if (hasSecondInnings) {
      const inn2Meta = (match.innings || []).find((i) => i.inningsNumber === 2);
      const inn2Team = inn2Meta?.battingTeam || match.teamB;
      list.push({
        inningsNumber: 2,
        battingTeam: inn2Team,
        label: `${getTeamShortCode(inn2Team)} (2nd Inn)`,
      });
    }

    return list;
  }, [match, balls]);

  const [selectedInnings, setSelectedInnings] = useState(
    match.currentInnings || 1
  );

  useEffect(() => {
    setSelectedInnings(match.currentInnings || 1);
  }, [match.matchId, match.currentInnings]);

  const activeMeta =
    availableInnings.find((i) => i.inningsNumber === selectedInnings) ||
    availableInnings[0];

  const squadPlayers = useMemo(() => {
    if (!squads) return [];
    if (squads.teamA?.name === activeMeta.battingTeam) {
      return squads.teamA.players || [];
    }
    if (squads.teamB?.name === activeMeta.battingTeam) {
      return squads.teamB.players || [];
    }
    return [];
  }, [squads, activeMeta.battingTeam]);

  const scorecard = useMemo(
    () =>
      buildInningsScorecard(
        balls,
        activeMeta.inningsNumber,
        activeMeta.battingTeam,
        squadPlayers
      ),
    [balls, activeMeta.inningsNumber, activeMeta.battingTeam, squadPlayers]
  );

  return (
    <div className="space-y-4">
      {/* Innings Selector Pills */}
      <div className="flex flex-wrap items-center gap-2">
        {availableInnings.map((inn) => {
          const isActive = inn.inningsNumber === activeMeta.inningsNumber;
          return (
            <button
              key={inn.inningsNumber}
              type="button"
              onClick={() => setSelectedInnings(inn.inningsNumber)}
              className={`rounded-full px-4 py-1.5 text-xs font-bold transition ${
                isActive
                  ? "bg-[#0b318e] text-white shadow-xs"
                  : "bg-blue-50 text-[#0b318e] hover:bg-blue-100"
              }`}
            >
              {inn.label}
            </button>
          );
        })}
      </div>

      {/* Innings Scorecard Card */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
        {/* Royal Blue Team Header */}
        <div className="flex items-center justify-between bg-gradient-to-r from-[#0b2a7c] via-[#0b318e] to-[#0c389f] px-4 py-2.5 text-white">
          <h3 className="flex items-center gap-2 text-sm font-bold sm:text-base">
            <TeamFlag teamName={scorecard.battingTeam} className="h-4 w-6" />
            {scorecard.battingTeam}
          </h3>
          <p className="text-sm font-bold sm:text-base">
            {scorecard.totalRuns}-{scorecard.totalWickets} ({scorecard.overs} Ov)
          </p>
        </div>

        {!scorecard.hasStarted ? (
          <p className="px-4 py-8 text-center text-sm text-slate-500">
            Innings has not started yet.
          </p>
        ) : (
          <>
            {/* Batting Table */}
            <div className="overflow-x-auto">
              <table className="w-full min-w-[540px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-100 text-xs font-semibold text-slate-600">
                    <th className="px-4 py-2.5">Batter</th>
                    <th className="px-3 py-2.5">Dismissal</th>
                    <th className="px-3 py-2.5 text-right">R</th>
                    <th className="px-3 py-2.5 text-right">B</th>
                    <th className="px-3 py-2.5 text-right">4s</th>
                    <th className="px-3 py-2.5 text-right">6s</th>
                    <th className="px-4 py-2.5 text-right">SR</th>
                  </tr>
                </thead>
                <tbody>
                  {scorecard.batters.map((batter) => (
                    <tr
                      key={batter.name}
                      className="border-b border-slate-100 hover:bg-slate-50/70"
                    >
                      <td className="px-4 py-2.5 font-medium text-[#0b318e]">
                        {batter.displayName}
                      </td>
                      <td className="px-3 py-2.5 text-xs text-slate-500">
                        {batter.dismissalText}
                      </td>
                      <td className="px-3 py-2.5 text-right font-bold text-slate-900">
                        {batter.runs}
                      </td>
                      <td className="px-3 py-2.5 text-right text-slate-700">
                        {batter.balls}
                      </td>
                      <td className="px-3 py-2.5 text-right text-slate-700">
                        {batter.fours}
                      </td>
                      <td className="px-3 py-2.5 text-right text-slate-700">
                        {batter.sixes}
                      </td>
                      <td className="px-4 py-2.5 text-right text-slate-700">
                        {batter.sr}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Extras & Total */}
            <div className="divide-y divide-slate-100 border-t border-slate-200 bg-slate-50/60 text-sm">
              <div className="flex items-center justify-between px-4 py-2.5">
                <span className="font-medium text-slate-700">Extras</span>
                <span className="text-slate-700">
                  <strong className="text-slate-900">
                    {scorecard.extrasTotal}
                  </strong>{" "}
                  (wd {scorecard.wides}, nb {scorecard.noBalls})
                </span>
              </div>
              <div className="flex items-center justify-between px-4 py-2.5">
                <span className="font-bold text-slate-900">Total</span>
                <span className="text-slate-800">
                  <strong className="text-slate-900">
                    {scorecard.totalRuns}-{scorecard.totalWickets}
                  </strong>{" "}
                  ({scorecard.overs} Ov, RR: {scorecard.runRate})
                </span>
              </div>
              {scorecard.didNotBat.length > 0 && (
                <div className="px-4 py-2.5 text-xs text-slate-600">
                  <span className="font-semibold text-slate-800">
                    Did not bat:{" "}
                  </span>
                  {scorecard.didNotBat.join(", ")}
                </div>
              )}
            </div>

            {/* Bowling Table */}
            {scorecard.bowlers.length > 0 && (
              <div className="overflow-x-auto border-t border-slate-200">
                <table className="w-full min-w-[540px] border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-100 text-xs font-semibold text-slate-600">
                      <th className="px-4 py-2.5">Bowler</th>
                      <th className="px-3 py-2.5 text-right">O</th>
                      <th className="px-3 py-2.5 text-right">R</th>
                      <th className="px-3 py-2.5 text-right">W</th>
                      <th className="px-3 py-2.5 text-right">WD</th>
                      <th className="px-3 py-2.5 text-right">NB</th>
                      <th className="px-4 py-2.5 text-right">ECO</th>
                    </tr>
                  </thead>
                  <tbody>
                    {scorecard.bowlers.map((bowler) => (
                      <tr
                        key={bowler.name}
                        className="border-b border-slate-100 hover:bg-slate-50/70"
                      >
                        <td className="px-4 py-2.5 font-medium text-[#0b318e]">
                          {bowler.name}
                        </td>
                        <td className="px-3 py-2.5 text-right text-slate-700">
                          {bowler.overs}
                        </td>
                        <td className="px-3 py-2.5 text-right text-slate-700">
                          {bowler.runsConceded}
                        </td>
                        <td className="px-3 py-2.5 text-right font-bold text-slate-900">
                          {bowler.wickets}
                        </td>
                        <td className="px-3 py-2.5 text-right text-slate-700">
                          {bowler.wides}
                        </td>
                        <td className="px-3 py-2.5 text-right text-slate-700">
                          {bowler.noBalls}
                        </td>
                        <td className="px-4 py-2.5 text-right text-slate-700">
                          {bowler.econ}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {/* Fall of Wickets */}
            {scorecard.fallOfWickets.length > 0 && (
              <div className="border-t border-slate-200 px-4 py-3 text-xs text-slate-600">
                <p className="mb-1 font-semibold text-slate-800">
                  Fall of Wickets
                </p>
                <p className="leading-relaxed">
                  {scorecard.fallOfWickets
                    .map(
                      (fow) =>
                        `${fow.score}-${fow.wicketNumber} (${fow.batter}, ${fow.over} ov)`
                    )
                    .join(" • ")}
                </p>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}

export default ScorecardView;
