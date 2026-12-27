import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  fetchMatchById,
  fetchMatchScore,
  fetchMatchBalls,
  fetchMatchSquads,
} from "../services/match.service.js";
import { fetchMatchCommentary } from "../services/ai.service.js";
import {
  getOfflineScorecard,
  saveOfflineScorecard,
} from "../services/offlineScorecard.service.js";
import { getApiErrorMessage } from "../services/api.js";
import { useSocket } from "../context/SocketContext.jsx";
import LiveFeedView from "../components/LiveFeedView.jsx";
import ScorecardView from "../components/ScorecardView.jsx";
import SquadsView from "../components/SquadsView.jsx";
import NotificationToggle from "../components/NotificationToggle.jsx";
import QuickAskBar from "../components/QuickAskBar.jsx";
import { TeamFlag } from "../components/TeamFlag.jsx";
import Loader from "../components/Loader.jsx";

function mergeUniqueBalls(existing, incomingList) {
  const map = new Map();
  for (let i = 0; i < existing.length; i++) {
    map.set(existing[i].seq, existing[i]);
  }
  for (let i = 0; i < incomingList.length; i++) {
    map.set(incomingList[i].seq, incomingList[i]);
  }
  return Array.from(map.values()).sort((a, b) => a.seq - b.seq);
}

function mergeUniqueCommentary(existing, incoming) {
  const key = `${incoming.matchId}-${incoming.inningsNumber}-${incoming.ballSeq}`;
  const exists = existing.some(
    (item) => `${item.matchId}-${item.inningsNumber}-${item.ballSeq}` === key
  );
  if (exists) {
    return existing;
  }
  return [...existing, incoming];
}

function LiveMatch() {
  const { matchId } = useParams();
  const { socket, isConnected } = useSocket();

  const [match, setMatch] = useState(null);
  const [score, setScore] = useState(null);
  const [balls, setBalls] = useState([]);
  const [commentary, setCommentary] = useState([]);
  const [summaries, setSummaries] = useState([]);
  const [pendingSummaryInnings, setPendingSummaryInnings] = useState([]);
  const [squads, setSquads] = useState(null);
  const [activeTab, setActiveTab] = useState("live");
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== "undefined" ? navigator.onLine : true
  );
  const [showingOfflineData, setShowingOfflineData] = useState(false);
  const [lastSavedAt, setLastSavedAt] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Track the highest sequence number seen so reconnection can call resume_match.
  const lastSeqRef = useRef(0);

  const loadSnapshotFromServer = useCallback(async () => {
    const [matchData, scoreData, ballsData, commentaryData, squadsData] =
      await Promise.all([
        fetchMatchById(matchId),
        fetchMatchScore(matchId),
        fetchMatchBalls(matchId),
        fetchMatchCommentary(matchId),
        fetchMatchSquads(matchId).catch(() => null),
      ]);

    const initialSummaries = matchData.inningsSummaries || [];
    const pending = [];
    if (
      matchData.currentInnings >= 2 &&
      !initialSummaries.some((s) => s.inningsNumber === 1)
    ) {
      pending.push(1);
    }
    if (
      matchData.status === "completed" &&
      !initialSummaries.some((s) => s.inningsNumber === 2)
    ) {
      pending.push(2);
    }

    const latestSeq =
      ballsData.length > 0 ? ballsData[ballsData.length - 1].seq : 0;
    lastSeqRef.current = latestSeq;

    setMatch(matchData);
    setScore(scoreData);
    setBalls(ballsData);
    setCommentary(commentaryData);
    setSummaries(initialSummaries);
    setPendingSummaryInnings(pending);
    setSquads(squadsData);
    setShowingOfflineData(false);

    const now = Date.now();
    setLastSavedAt(now);
    await saveOfflineScorecard({
      matchId,
      sessionId: matchData.sessionId || null,
      match: matchData,
      score: scoreData,
      balls: ballsData,
      squads: squadsData,
      lastSeq: latestSeq,
      lastUpdated: now,
    });
  }, [matchId]);

  // Load initial REST snapshot, falling back to IndexedDB when offline.
  useEffect(() => {
    let active = true;

    async function loadInitialData() {
      setLoading(true);
      setError("");
      try {
        await loadSnapshotFromServer();
      } catch (err) {
        const cached = await getOfflineScorecard(matchId);
        if (!active) return;

        if (cached && cached.match) {
          setMatch(cached.match);
          setScore(cached.score || null);
          setBalls(cached.balls || []);
          setSquads(cached.squads || null);
          setLastSavedAt(cached.lastUpdated || null);
          setShowingOfflineData(true);
          lastSeqRef.current = cached.lastSeq || 0;
        } else {
          setError(getApiErrorMessage(err, "Failed to load match."));
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    loadInitialData();

    return () => {
      active = false;
    };
  }, [matchId, loadSnapshotFromServer]);

  // Monitor browser online/offline state and sync when connectivity returns.
  useEffect(() => {
    function handleOffline() {
      setIsOnline(false);
      setShowingOfflineData(true);
    }

    function handleOnline() {
      setIsOnline(true);
      loadSnapshotFromServer().catch(() => undefined);
    }

    window.addEventListener("offline", handleOffline);
    window.addEventListener("online", handleOnline);

    return () => {
      window.removeEventListener("offline", handleOffline);
      window.removeEventListener("online", handleOnline);
    };
  }, [loadSnapshotFromServer]);

  // Keep IndexedDB scorecard up-to-date on live Socket.IO updates.
  useEffect(() => {
    if (!isOnline || !match || showingOfflineData) return;
    const now = Date.now();
    saveOfflineScorecard({
      matchId,
      sessionId: match.sessionId || null,
      match,
      score,
      balls,
      squads,
      lastSeq: lastSeqRef.current,
      lastUpdated: now,
    }).then((saved) => {
      if (saved?.lastUpdated) {
        setLastSavedAt(saved.lastUpdated);
      }
    });
  }, [isOnline, showingOfflineData, matchId, match, score, balls, squads]);

  // Subscribe to Socket.IO live updates and handle reconnection replay.
  useEffect(() => {
    if (!socket || !match) {
      return;
    }

    function joinOrResume() {
      if (lastSeqRef.current > 0) {
        socket.emit("resume_match", { matchId, since: lastSeqRef.current });
      } else {
        socket.emit("join_match", { matchId });
      }
    }

    function handleDelivery(delivery) {
      if (delivery.matchId !== matchId) return;
      if (delivery.seq > lastSeqRef.current) {
        lastSeqRef.current = delivery.seq;
      }
      setBalls((prev) => mergeUniqueBalls(prev, [delivery]));
    }

    function handleReplay(payload) {
      if (payload.matchId !== matchId) return;
      const list = payload.deliveries || [];
      if (list.length > 0) {
        const maxSeq = list[list.length - 1].seq;
        if (maxSeq > lastSeqRef.current) {
          lastSeqRef.current = maxSeq;
        }
      }
      setBalls((prev) => mergeUniqueBalls(prev, list));
    }

    function handleScore(scorePayload) {
      if (scorePayload.matchId !== matchId) return;
      setScore(scorePayload);
    }

    function handleCommentary(item) {
      if (item.matchId !== matchId) return;
      setCommentary((prev) => mergeUniqueCommentary(prev, item));
    }

    function handleInningsChanged(payload) {
      if (payload.matchId !== matchId) return;
      setMatch((prev) =>
        prev
          ? {
              ...prev,
              currentInnings: payload.currentInnings,
              target: payload.target,
            }
          : prev
      );
      if (payload.currentInnings === 2) {
        setPendingSummaryInnings((prev) =>
          prev.includes(1) ? prev : [...prev, 1]
        );
      }
    }

    function handleMatchCompleted(payload) {
      if (payload.matchId !== matchId) return;
      setMatch((prev) =>
        prev
          ? {
              ...prev,
              status: "completed",
              target: payload.target,
              winner: payload.winner,
              result: payload.result,
              innings: payload.innings || prev.innings,
            }
          : prev
      );
      setPendingSummaryInnings((prev) =>
        prev.includes(2) ? prev : [...prev, 2]
      );
    }

    function handleMatchStarted(payload) {
      if (payload.matchId !== matchId) return;
      lastSeqRef.current = 0;
      setBalls([]);
      setCommentary([]);
      setSummaries([]);
      setPendingSummaryInnings([]);
      setMatch(payload);
      setScore({
        matchId: payload.matchId,
        innings: 1,
        runs: 0,
        wickets: 0,
        overs: "0.0",
        legalBalls: 0,
        runRate: 0,
        target: null,
      });
    }

    function handleInningsSummary(payload) {
      if (payload.matchId !== matchId) return;
      setPendingSummaryInnings((prev) =>
        prev.filter((num) => num !== payload.inningsNumber)
      );
      setSummaries((prev) => {
        const filtered = prev.filter(
          (item) => item.inningsNumber !== payload.inningsNumber
        );
        return [...filtered, payload].sort(
          (a, b) => a.inningsNumber - b.inningsNumber
        );
      });
    }

    joinOrResume();

    socket.on("connect", joinOrResume);
    socket.on("match:delivery", handleDelivery);
    socket.on("match:replay", handleReplay);
    socket.on("match:score", handleScore);
    socket.on("match:commentary", handleCommentary);
    socket.on("match:innings_changed", handleInningsChanged);
    socket.on("match:innings_summary", handleInningsSummary);
    socket.on("match:completed", handleMatchCompleted);
    socket.on("match:started", handleMatchStarted);

    return () => {
      socket.emit("leave_match", { matchId });
      socket.off("connect", joinOrResume);
      socket.off("match:delivery", handleDelivery);
      socket.off("match:replay", handleReplay);
      socket.off("match:score", handleScore);
      socket.off("match:commentary", handleCommentary);
      socket.off("match:innings_changed", handleInningsChanged);
      socket.off("match:innings_summary", handleInningsSummary);
      socket.off("match:completed", handleMatchCompleted);
      socket.off("match:started", handleMatchStarted);
    };
  }, [socket, match, matchId]);

  if (loading) {
    return <Loader message="Loading live match centre..." />;
  }

  if (error || !match) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-12 text-center">
        <div className="rounded-2xl border border-red-200 bg-white p-8 shadow-sm">
          <p className="font-medium text-red-600">{error || "Match not found."}</p>
          <Link
            to="/"
            className="mt-4 inline-block rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-800 transition hover:bg-slate-50"
          >
            Back to Home
          </Link>
        </div>
      </div>
    );
  }

  const lastBall = balls.length > 0 ? balls[balls.length - 1] : null;

  return (
    <div className="mx-auto w-full max-w-[1040px] px-4 py-6 sm:px-6">
      {/* Match Header */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Match ID: {match.matchId}
          </p>
          <h1 className="mt-1.5 flex flex-wrap items-center gap-2 text-xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
            <span className="inline-flex items-center gap-2">
              <TeamFlag teamName={match.teamA} className="h-5 w-7 sm:h-6 sm:w-8" />
              {match.teamA}
            </span>
            <span className="font-semibold text-slate-400">vs</span>
            <span className="inline-flex items-center gap-2">
              <TeamFlag teamName={match.teamB} className="h-5 w-7 sm:h-6 sm:w-8" />
              {match.teamB}
            </span>
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <NotificationToggle />
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold uppercase ${
              match.status === "live"
                ? "border-red-200 bg-red-50 text-red-600"
                : "border-slate-200 bg-slate-100 text-slate-600"
            }`}
          >
            {match.status === "live" && (
              <span className="h-2 w-2 animate-pulse rounded-full bg-red-500" />
            )}
            {match.status}
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-medium text-slate-600 shadow-xs">
            <span
              className={`h-2 w-2 rounded-full ${
                !isOnline || showingOfflineData
                  ? "bg-amber-500"
                  : isConnected
                    ? "bg-emerald-500"
                    : "bg-amber-400"
              }`}
            />
            {!isOnline || showingOfflineData
              ? "Offline Mode"
              : isConnected
                ? "Live Sync"
                : "Reconnecting..."}
          </span>
        </div>
      </div>

      {/* Offline Scorecard Banner */}
      {(!isOnline || showingOfflineData) && (
        <div className="mb-5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          <p className="font-bold">You are offline.</p>
          <p className="text-xs text-amber-800">
            Showing the last saved scorecard.
            {lastSavedAt
              ? ` Last updated: ${new Date(lastSavedAt).toLocaleTimeString([], {
                  hour: "2-digit",
                  minute: "2-digit",
                })}`
              : ""}
          </p>
        </div>
      )}

      {/* Match Navigation Tabs + Right-side Ask Match AI */}
      <div className="mb-6 flex flex-col gap-3 border-b border-slate-200 pb-3 md:flex-row md:items-center md:justify-between">
        <div className="flex items-center gap-6">
          {[
            { key: "live", label: "Live" },
            { key: "scorecard", label: "Scorecard" },
            { key: "squads", label: "Squads" },
          ].map((tab) => {
            const isActive = activeTab === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setActiveTab(tab.key)}
                className={`border-b-[3px] pb-2 text-sm font-semibold transition sm:text-base ${
                  isActive
                    ? "border-[#0b318e] text-[#0b318e]"
                    : "border-transparent text-slate-700 hover:text-slate-900"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <QuickAskBar matchId={matchId} />
      </div>

      {activeTab === "live" && (
        <>
          <LiveFeedView
            match={match}
            score={score}
            balls={balls}
            commentary={commentary}
          />

          {/* Final result banner when match finishes */}
          {match.status === "completed" && match.result && (
            <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-center">
              <p className="text-base font-bold text-emerald-700">{match.result}</p>
              {match.matchId === "demo" && (
                <p className="mt-1 text-xs text-slate-600">
                  Next 10-over demo match starts automatically in 10 seconds...
                </p>
              )}
            </div>
          )}

          {/* G2: AI Innings Summaries (loading state + 3 highlights per completed innings) */}
          {(summaries.length > 0 || pendingSummaryInnings.length > 0) && (
            <div className="mt-6 space-y-4">
              {summaries.map((summary) => (
                <div
                  key={summary.inningsNumber}
                  className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-lg font-bold text-slate-900">
                      Innings {summary.inningsNumber} Summary — {summary.battingTeam}
                    </h3>
                    <span className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-xs font-semibold text-[#0b318e]">
                      {summary.source === "gemini" ? "AI Summary" : "Match Summary"}
                    </span>
                  </div>
                  {summary.summaryText && (
                    <p className="mt-2.5 text-sm leading-relaxed text-slate-700">
                      {summary.summaryText}
                    </p>
                  )}
                  <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm text-slate-700">
                    {(summary.highlights || []).map((line, idx) => (
                      <li key={idx}>{line}</li>
                    ))}
                  </ul>
                  {summary.inningsNumber === 2 && summary.matchResult && (
                    <p className="mt-3 inline-block rounded-lg bg-blue-50 px-3 py-1.5 text-xs font-bold text-[#0b318e]">
                      Final Result: {summary.matchResult}
                    </p>
                  )}
                </div>
              ))}

              {pendingSummaryInnings
                .filter(
                  (innNum) => !summaries.some((s) => s.inningsNumber === innNum)
                )
                .map((innNum) => (
                  <div
                    key={`pending-${innNum}`}
                    className="flex items-center gap-3 rounded-2xl border border-blue-100 bg-blue-50/60 p-4 text-sm font-medium text-[#0b318e]"
                  >
                    <span className="h-4 w-4 animate-spin rounded-full border-2 border-[#0b318e] border-t-transparent" />
                    <span>
                      Generating Innings {innNum} AI Summary...
                    </span>
                  </div>
                ))}
            </div>
          )}
        </>
      )}

      {activeTab === "scorecard" && (
        <ScorecardView match={match} balls={balls} squads={squads} />
      )}

      {activeTab === "squads" && <SquadsView match={match} squads={squads} />}
    </div>
  );
}

export default LiveMatch;
