import { Link } from "react-router-dom";
import { TeamFlag } from "./TeamFlag.jsx";

function getInitials(teamName) {
  const words = teamName.trim().split(" ");
  if (words.length >= 2) {
    return (words[0][0] + words[1][0]).toUpperCase();
  }
  return teamName.slice(0, 2).toUpperCase();
}

function formatOvers(legalBalls) {
  const completed = Math.floor(legalBalls / 6);
  const remaining = legalBalls % 6;
  return `${completed}.${remaining}`;
}

function MatchCard({ match }) {
  const isLive = match.status === "live";
  const currentInningsInfo =
    match.innings && match.innings.length > 0
      ? match.innings.find((inn) => inn.inningsNumber === match.currentInnings) ||
        match.innings[0]
      : null;

  const isTeamABatting =
    currentInningsInfo && currentInningsInfo.battingTeam === match.teamA;
  const isTeamBBatting =
    currentInningsInfo && currentInningsInfo.battingTeam === match.teamB;

  const runRate =
    currentInningsInfo && currentInningsInfo.legalBalls > 0
      ? ((currentInningsInfo.totalRuns / currentInningsInfo.legalBalls) * 6).toFixed(2)
      : null;

  return (
    <Link
      to={`/matches/${match.matchId}`}
      className="group relative flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition duration-200 hover:-translate-y-0.5 hover:border-[#0b318e]/40 hover:shadow-lg"
    >
      {/* Top royal-blue accent strip */}
      <div
        className={`h-1 w-full ${
          isLive
            ? "bg-gradient-to-r from-[#0b2a7c] via-[#1f7bff] to-[#2cd4ff]"
            : "bg-slate-200"
        }`}
      />

      <div className="flex flex-1 flex-col p-5">
        {/* Header row: Match ID & Live/Status badge */}
        <div className="flex items-center justify-between gap-2">
          <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-slate-600">
            Match ID: {match.matchId}
          </span>

          {isLive ? (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-red-200 bg-red-50 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wide text-red-600">
              <span className="h-2 w-2 animate-pulse rounded-full bg-red-500" />
              Live
            </span>
          ) : (
            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold uppercase text-slate-600">
              {match.status}
            </span>
          )}
        </div>

        {/* Teams matchup row */}
        <div className="mt-5 flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <TeamFlag teamName={match.teamA} className="h-7 w-10" />
            <div className="min-w-0">
              <p className="truncate text-base font-bold text-slate-900">
                {match.teamA}
              </p>
              <p className="text-xs font-medium text-slate-500">
                {isTeamABatting ? "Batting" : "Bowling"}
              </p>
            </div>
          </div>

          <span className="shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold uppercase text-slate-500">
            vs
          </span>

          <div className="flex min-w-0 items-center gap-3 text-right">
            <div className="min-w-0">
              <p className="truncate text-base font-bold text-slate-900">
                {match.teamB}
              </p>
              <p className="text-xs font-medium text-slate-500">
                {isTeamBBatting ? "Batting" : "Bowling"}
              </p>
            </div>
            <TeamFlag teamName={match.teamB} className="h-7 w-10" />
          </div>
        </div>

        {/* Highlighted live score panel */}
        {currentInningsInfo && (
          <div className="mt-5 rounded-xl border border-blue-100 bg-gradient-to-br from-slate-50 to-blue-50/50 px-4 py-3">
            <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
              <span className="font-medium">
                Innings {currentInningsInfo.inningsNumber} •{" "}
                <span className="font-semibold text-slate-700">
                  {currentInningsInfo.battingTeam}
                </span>{" "}
                batting
              </span>
              {runRate && (
                <span className="rounded bg-white px-1.5 py-0.5 text-[11px] font-semibold text-[#0b318e] shadow-xs ring-1 ring-blue-100">
                  CRR {runRate}
                </span>
              )}
            </div>

            <div className="mt-1.5 flex items-baseline justify-between">
              <p className="text-2xl font-black tabular-nums tracking-tight text-[#0b318e]">
                {currentInningsInfo.totalRuns}
                <span className="text-slate-400">/</span>
                {currentInningsInfo.totalWickets}
              </p>
              <p className="text-sm font-semibold tabular-nums text-slate-600">
                {formatOvers(currentInningsInfo.legalBalls)} ov
              </p>
            </div>
          </div>
        )}

        {/* Footer CTA */}
        <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3">
          <span className="text-xs font-semibold text-[#0b318e] transition group-hover:text-[#1f7bff]">
            Open match centre
          </span>
          <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-blue-50 text-xs font-bold text-[#0b318e] transition group-hover:translate-x-0.5 group-hover:bg-[#0b318e] group-hover:text-white">
            →
          </span>
        </div>
      </div>
    </Link>
  );
}

export default MatchCard;
