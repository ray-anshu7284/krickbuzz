import { useEffect, useState } from "react";
import { checkAdminAccess } from "../services/auth.service.js";
import { fetchAllMatches } from "../services/match.service.js";
import {
  fetchSimulatorStatus,
  startSimulatorControl,
  stopSimulatorControl,
} from "../services/admin.service.js";
import { getApiErrorMessage } from "../services/api.js";
import { useSocket } from "../context/SocketContext.jsx";
import Loader from "../components/Loader.jsx";

function AdminDashboard() {
  const { socket } = useSocket();
  const [adminStatus, setAdminStatus] = useState(null);
  const [matches, setMatches] = useState([]);
  const [simulator, setSimulator] = useState(null);
  const [simActionLoading, setSimActionLoading] = useState("");
  const [simNotice, setSimNotice] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    async function loadDashboard() {
      try {
        const [adminRes, matchList, simStatus] = await Promise.all([
          checkAdminAccess(),
          fetchAllMatches(),
          fetchSimulatorStatus(),
        ]);
        setAdminStatus(adminRes);
        setMatches(matchList);
        setSimulator(simStatus);
      } catch (err) {
        setError(getApiErrorMessage(err, "Failed to verify admin dashboard."));
      } finally {
        setLoading(false);
      }
    }

    loadDashboard();
  }, []);

  // Sync simulator status across open admin sessions via Socket.IO
  useEffect(() => {
    if (!socket) return;

    function handleSimulatorStatus(payload) {
      if (!payload) return;
      setSimulator((prev) => ({
        ...prev,
        ...payload,
      }));
    }

    socket.on("simulator:status", handleSimulatorStatus);
    return () => {
      socket.off("simulator:status", handleSimulatorStatus);
    };
  }, [socket]);

  async function handleStartSimulator() {
    setSimActionLoading("start");
    setSimNotice(null);
    try {
      const result = await startSimulatorControl();
      setSimulator(result);
      setSimNotice({
        type: "success",
        text: result.message || "Simulator started.",
      });
    } catch (err) {
      setSimNotice({
        type: "error",
        text: getApiErrorMessage(err, "Failed to start simulator."),
      });
    } finally {
      setSimActionLoading("");
    }
  }

  async function handleStopSimulator() {
    setSimActionLoading("stop");
    setSimNotice(null);
    try {
      const result = await stopSimulatorControl();
      setSimulator(result);
      setSimNotice({
        type: "success",
        text: result.message || "Simulator stopped.",
      });
    } catch (err) {
      setSimNotice({
        type: "error",
        text: getApiErrorMessage(err, "Failed to stop simulator."),
      });
    } finally {
      setSimActionLoading("");
    }
  }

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
  const isRunning = Boolean(simulator?.running);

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

      {/* Simulator Control Section */}
      <div className="mt-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-2.5">
              <h2 className="text-lg font-bold text-slate-900">
                Simulator Control
              </h2>
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-bold uppercase ${
                  isRunning
                    ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                    : "border-slate-200 bg-slate-100 text-slate-600"
                }`}
              >
                <span
                  className={`h-2 w-2 rounded-full ${
                    isRunning ? "animate-pulse bg-emerald-500" : "bg-slate-400"
                  }`}
                />
                {isRunning ? "Running" : "Stopped"}
              </span>
            </div>

            <div className="mt-2 flex flex-wrap items-center gap-x-5 gap-y-1 text-sm text-slate-600">
              <span>
                Match:{" "}
                <strong className="font-semibold text-slate-900">
                  {simulator?.matchName || "India vs Sri Lanka"}
                </strong>
              </span>
              <span>
                Match ID:{" "}
                <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-xs text-slate-700">
                  {simulator?.matchId || "demo"}
                </code>
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              disabled={isRunning || Boolean(simActionLoading)}
              onClick={handleStartSimulator}
              className="rounded-xl bg-[#0b318e] px-4 py-2 text-sm font-semibold text-white shadow-xs transition hover:bg-[#0b2a7c] disabled:cursor-not-allowed disabled:opacity-45"
            >
              {simActionLoading === "start" ? "Starting..." : "Start Simulator"}
            </button>

            <button
              type="button"
              disabled={!isRunning || Boolean(simActionLoading)}
              onClick={handleStopSimulator}
              className="rounded-xl border border-red-300 bg-red-50 px-4 py-2 text-sm font-semibold text-red-700 transition hover:bg-red-100 disabled:cursor-not-allowed disabled:opacity-45"
            >
              {simActionLoading === "stop" ? "Stopping..." : "Stop Simulator"}
            </button>
          </div>
        </div>

        {simNotice && (
          <div
            className={`mt-4 rounded-xl border px-3.5 py-2.5 text-sm font-medium ${
              simNotice.type === "error"
                ? "border-red-200 bg-red-50 text-red-700"
                : "border-emerald-200 bg-emerald-50 text-emerald-700"
            }`}
          >
            {simNotice.text}
          </div>
        )}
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
    </div>
  );
}

export default AdminDashboard;
