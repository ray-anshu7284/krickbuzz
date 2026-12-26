import { useEffect, useState } from "react";
import { checkAdminAccess } from "../services/auth.service.js";
import { fetchAllMatches } from "../services/match.service.js";
import { getApiErrorMessage } from "../services/api.js";
import Loader from "../components/Loader.jsx";

function AdminDashboard() {
  const [adminStatus, setAdminStatus] = useState(null);
  const [matches, setMatches] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    async function loadDashboard() {
      try {
        const [adminRes, matchList] = await Promise.all([
          checkAdminAccess(),
          fetchAllMatches(),
        ]);
        setAdminStatus(adminRes);
        setMatches(matchList);
      } catch (err) {
        setError(getApiErrorMessage(err, "Failed to verify admin dashboard."));
      } finally {
        setLoading(false);
      }
    }

    loadDashboard();
  }, []);

  if (loading) {
    return <Loader message="Loading admin dashboard..." />;
  }

  if (error) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-12 text-center text-red-600">
        {error}
      </div>
    );
  }

  const liveCount = matches.filter((m) => m.status === "live").length;
  const completedCount = matches.filter((m) => m.status === "completed").length;

  return (
    <div className="mx-auto w-full max-w-[1040px] px-4 py-6 sm:px-6">
      <div className="border-b border-slate-200 pb-5">
        <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
          Admin Dashboard
        </h1>
        <p className="mt-1 text-sm font-medium text-emerald-700">
          {adminStatus ? adminStatus.message : "Admin verified"}
        </p>
      </div>

      {/* Real backend stats */}
      <div className="mt-6 grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Total Matches
          </p>
          <p className="mt-1.5 text-3xl font-extrabold text-slate-900">
            {matches.length}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Live Matches
          </p>
          <p className="mt-1.5 text-3xl font-extrabold text-emerald-600">
            {liveCount}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Completed Matches
          </p>
          <p className="mt-1.5 text-3xl font-extrabold text-slate-700">
            {completedCount}
          </p>
        </div>
      </div>

      {/* Matches table */}
      <div className="mt-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="text-lg font-bold text-slate-900">Matches</h2>
        {matches.length === 0 ? (
          <p className="mt-3 text-sm text-slate-500">No matches found.</p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[420px] text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
                  <th className="py-2.5 pl-3 pr-4">Match ID</th>
                  <th className="py-2.5 pr-4">Teams</th>
                  <th className="py-2.5 pr-4">Status</th>
                  <th className="py-2.5 pr-3">Current Innings</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/70">
                {matches.map((m) => (
                  <tr key={m.matchId} className="text-slate-700 hover:bg-slate-50">
                    <td className="py-2.5 pl-3 pr-4 font-mono text-xs text-slate-600">
                      {m.matchId}
                    </td>
                    <td className="py-2.5 pr-4 font-semibold text-slate-900">
                      {m.teamA} vs {m.teamB}
                    </td>
                    <td className="py-2.5 pr-4">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-semibold uppercase ${
                          m.status === "live"
                            ? "bg-red-50 text-red-600"
                            : "bg-slate-100 text-slate-600"
                        }`}
                      >
                        {m.status}
                      </span>
                    </td>
                    <td className="py-2.5 pr-3">{m.currentInnings}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Honest report of backend-missing admin APIs */}
      <div className="mt-6 rounded-2xl border border-amber-200 bg-amber-50/60 p-6">
        <h2 className="text-base font-bold text-amber-800">
          Pending Backend Admin Endpoints
        </h2>
        <p className="mt-2 text-sm text-slate-700">
          The current backend only exposes <code>GET /api/auth/admin-test</code>{" "}
          for admin verification. Controls for listing all users, updating match
          status, and starting or stopping the simulator are intentionally not
          shown until those backend APIs are implemented.
        </p>
      </div>
    </div>
  );
}

export default AdminDashboard;
