function LeaderboardTable({ leaderboard, myEntry }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-xl font-bold text-slate-900">Leaderboard</h2>
        {myEntry && (
          <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-emerald-700">
            Your Rank: {myEntry.rank ? `#${myEntry.rank}` : "Unranked"} •{" "}
            {myEntry.totalPoints} pts
          </span>
        )}
      </div>

      {leaderboard.length === 0 ? (
        <p className="mt-4 text-sm text-slate-500">
          No evaluated predictions yet. Submit a prediction and wait for the over
          to finish!
        </p>
      ) : (
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[420px] text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                <th className="py-2.5 pr-4">Rank</th>
                <th className="py-2.5 pr-4">Player</th>
                <th className="py-2.5 pr-4 text-right">Exact Hits</th>
                <th className="py-2.5 text-right">Points</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/70">
              {leaderboard.map((row, idx) => (
                <tr key={`${row.userName}-${idx}`} className="text-slate-700">
                  <td className="py-3 pr-4 font-bold text-emerald-700">
                    #{row.rank}
                  </td>
                  <td className="py-3 pr-4 font-medium">{row.userName}</td>
                  <td className="py-3 pr-4 text-right text-slate-600">
                    {row.correctPredictions}
                  </td>
                  <td className="py-3 text-right font-bold text-slate-900">
                    {row.totalPoints}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export default LeaderboardTable;
