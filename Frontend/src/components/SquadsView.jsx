import PlayerAvatar from "./PlayerAvatar.jsx";
import { TeamFlag, getTeamShortCode } from "./TeamFlag.jsx";

function formatPlayerName(player) {
  const tags = [];
  if (player.isCaptain) tags.push("C");
  if (player.isWicketkeeper) tags.push("WK");
  return tags.length > 0 ? `${player.name} (${tags.join(" & ")})` : player.name;
}

function SquadsView({ match, squads }) {
  const teamAName = squads?.teamA?.name || match?.teamA || "Team A";
  const teamBName = squads?.teamB?.name || match?.teamB || "Team B";
  const teamAPlayers = squads?.teamA?.players || [];
  const teamBPlayers = squads?.teamB?.players || [];

  const hasPlayers = teamAPlayers.length > 0 || teamBPlayers.length > 0;

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-3 shadow-xs sm:p-6">
      {/* Team Header Bar with Flags */}
      <div className="flex items-center justify-between rounded-xl border border-blue-100 bg-blue-50 px-3 py-2.5 sm:px-4 sm:py-3">
        <div className="flex items-center gap-2.5">
          <TeamFlag teamName={teamAName} />
          <span className="text-sm font-bold tracking-wide text-slate-900 sm:text-base">
            {getTeamShortCode(teamAName)}
          </span>
        </div>

        <div className="flex items-center gap-2.5">
          <span className="text-sm font-bold tracking-wide text-slate-900 sm:text-base">
            {getTeamShortCode(teamBName)}
          </span>
          <TeamFlag teamName={teamBName} />
        </div>
      </div>

      {/* Section Title */}
      <h3 className="py-3.5 text-center text-sm font-bold text-slate-900 sm:py-4 sm:text-base">
        Playing XI
      </h3>

      {!hasPlayers ? (
        <p className="py-8 text-center text-sm text-slate-500">
          Squad details are not available for this match yet.
        </p>
      ) : (
        <div className="grid grid-cols-1 border-t border-slate-200 md:grid-cols-2">
          {/* Left Column: Team A */}
          <div className="divide-y divide-slate-200 md:border-r md:border-slate-200">
            <div className="flex items-center gap-2 bg-blue-50/60 px-3 py-2 text-xs font-bold text-[#0b318e] md:hidden">
              <TeamFlag teamName={teamAName} className="h-4 w-6" />
              <span>{teamAName}</span>
            </div>
            {teamAPlayers.map((player) => (
              <div
                key={player.id || player.name}
                className="flex items-center gap-3 px-3 py-3 sm:px-4"
              >
                <PlayerAvatar
                  src={player.imageUrl}
                  name={player.name}
                  className="h-10 w-10 sm:h-11 sm:w-11"
                />
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-slate-900">
                    {formatPlayerName(player)}
                  </p>
                  <p className="truncate text-xs text-slate-500">
                    {player.role}
                  </p>
                </div>
              </div>
            ))}
          </div>

          {/* Right Column: Team B */}
          <div className="divide-y divide-slate-200 border-t border-slate-200 md:border-t-0">
            <div className="flex items-center justify-end gap-2 bg-blue-50/60 px-3 py-2 text-xs font-bold text-[#0b318e] md:hidden">
              <span>{teamBName}</span>
              <TeamFlag teamName={teamBName} className="h-4 w-6" />
            </div>
            {teamBPlayers.map((player) => (
              <div
                key={player.id || player.name}
                className="flex items-center justify-end gap-3 px-3 py-3 text-right sm:px-4"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-slate-900">
                    {formatPlayerName(player)}
                  </p>
                  <p className="truncate text-xs text-slate-500">
                    {player.role}
                  </p>
                </div>
                <PlayerAvatar
                  src={player.imageUrl}
                  name={player.name}
                  className="h-10 w-10 sm:h-11 sm:w-11"
                />
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export default SquadsView;
