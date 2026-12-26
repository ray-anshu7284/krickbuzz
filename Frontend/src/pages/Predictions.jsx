import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { fetchMatchById, fetchMatchScore } from "../services/match.service.js";
import {
  submitPrediction,
  fetchMyPredictions,
} from "../services/prediction.service.js";
import {
  fetchLeaderboard,
  fetchMyLeaderboardEntry,
} from "../services/leaderboard.service.js";
import { getApiErrorMessage } from "../services/api.js";
import { useSocket } from "../context/SocketContext.jsx";
import PredictionCard from "../components/PredictionCard.jsx";
import LeaderboardTable from "../components/LeaderboardTable.jsx";
import Loader from "../components/Loader.jsx";

function Predictions() {
  const { matchId } = useParams();
  const { socket } = useSocket();

  const [match, setMatch] = useState(null);
  const [score, setScore] = useState(null);
  const [myPredictions, setMyPredictions] = useState([]);
  const [leaderboard, setLeaderboard] = useState([]);
  const [myEntry, setMyEntry] = useState(null);

  const [selectedBucket, setSelectedBucket] = useState("");
  const [lockedOvers, setLockedOvers] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  async function refreshPredictionsAndLeaderboard() {
    const [preds, board, entry] = await Promise.all([
      fetchMyPredictions(),
      fetchLeaderboard(matchId),
      fetchMyLeaderboardEntry(matchId),
    ]);
    setMyPredictions(preds);
    setLeaderboard(board);
    setMyEntry(entry);
  }

  useEffect(() => {
    let active = true;

    async function loadData() {
      setLoading(true);
      setError("");
      try {
        const [matchData, scoreData, preds, board, entry] = await Promise.all([
          fetchMatchById(matchId),
          fetchMatchScore(matchId),
          fetchMyPredictions(),
          fetchLeaderboard(matchId),
          fetchMyLeaderboardEntry(matchId),
        ]);

        if (!active) return;

        setMatch(matchData);
        setScore(scoreData);
        setMyPredictions(preds);
        setLeaderboard(board);
        setMyEntry(entry);
      } catch (err) {
        if (active) {
          setError(getApiErrorMessage(err, "Failed to load predictions."));
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    loadData();

    return () => {
      active = false;
    };
  }, [matchId]);

  useEffect(() => {
    if (!socket) {
      return;
    }

    socket.emit("join_match", { matchId });

    function handleScore(scorePayload) {
      if (scorePayload.matchId === matchId) {
        setScore(scorePayload);
      }
    }

    function handleLocked(event) {
      if (event.matchId !== matchId) return;
      const key = `${event.inningsNumber}-${event.overNumber}`;
      setLockedOvers((prev) => ({ ...prev, [key]: true }));
    }

    async function handleEvaluated(event) {
      if (event.matchId !== matchId) return;
      try {
        await refreshPredictionsAndLeaderboard();
      } catch (_err) {
        // Keep current UI if background refresh fails momentarily.
      }
    }

    function handleLeaderboardUpdated(event) {
      if (event.matchId === matchId) {
        setLeaderboard(event.leaderboard || []);
      }
    }

    socket.on("match:score", handleScore);
    socket.on("prediction:locked", handleLocked);
    socket.on("prediction:evaluated", handleEvaluated);
    socket.on("leaderboard:updated", handleLeaderboardUpdated);

    return () => {
      socket.emit("leave_match", { matchId });
      socket.off("match:score", handleScore);
      socket.off("prediction:locked", handleLocked);
      socket.off("prediction:evaluated", handleEvaluated);
      socket.off("leaderboard:updated", handleLeaderboardUpdated);
    };
  }, [socket, matchId]);

  if (loading) {
    return <Loader message="Loading predictions and leaderboard..." />;
  }

  if (error || !match) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-12 text-center text-red-600">
        {error || "Match not found."}
      </div>
    );
  }

  // Next upcoming over: legalBalls 0 -> Over 1, legalBalls 1..6 -> Over 2, etc.
  const currentInnings = score ? score.innings : match.currentInnings;
  const legalBalls = score ? score.legalBalls : 0;
  const targetOver = Math.floor(legalBalls / 6) + 1;

  const existingPrediction = myPredictions.find(
    (p) =>
      p.matchId === matchId &&
      p.inningsNumber === currentInnings &&
      p.overNumber === targetOver
  );

  const overKey = `${currentInnings}-${targetOver}`;
  const isLocked =
    match.status === "completed" ||
    Boolean(lockedOvers[overKey]) ||
    legalBalls % 6 !== 0;

  async function handleSubmit() {
    if (!selectedBucket) {
      return;
    }

    setSubmitting(true);
    setSubmitError("");
    setSuccessMessage("");

    try {
      await submitPrediction({
        matchId,
        inningsNumber: currentInnings,
        overNumber: targetOver,
        predictedBucket: selectedBucket,
      });
      setSuccessMessage("Prediction submitted! Wait for the over to finish.");
      setSelectedBucket("");
      await refreshPredictionsAndLeaderboard();
    } catch (err) {
      setSubmitError(
        getApiErrorMessage(err, "Could not submit your prediction.")
      );
    } finally {
      setSubmitting(false);
    }
  }

  const matchHistory = myPredictions.filter((p) => p.matchId === matchId);

  return (
    <div className="mx-auto w-full max-w-[1040px] px-4 py-6 sm:px-6">
      <div className="mb-6 border-b border-slate-200 pb-5">
        <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
          {match.teamA} vs {match.teamB} • {match.status.toUpperCase()}
        </p>
        <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
          Predictions &amp; Leaderboard
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Predict upcoming overs before they start and earn points on the live
          match leaderboard.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <PredictionCard
          inningsNumber={currentInnings}
          overNumber={targetOver}
          selectedBucket={selectedBucket}
          onSelectBucket={setSelectedBucket}
          onSubmit={handleSubmit}
          existingPrediction={existingPrediction}
          isLocked={isLocked}
          submitting={submitting}
          error={submitError}
          successMessage={successMessage}
        />

        <LeaderboardTable leaderboard={leaderboard} myEntry={myEntry} />
      </div>

      {/* User's prediction history for this match */}
      <div className="mt-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="text-lg font-bold text-slate-900">My Predictions</h2>

        {matchHistory.length === 0 ? (
          <p className="mt-3 text-sm text-slate-500">
            You haven&apos;t submitted any predictions for this match yet.
          </p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[460px] text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
                  <th className="py-2.5 pl-3 pr-4">Innings</th>
                  <th className="py-2.5 pr-4">Over</th>
                  <th className="py-2.5 pr-4">Prediction</th>
                  <th className="py-2.5 pr-4">Actual Runs</th>
                  <th className="py-2.5 pr-4">Status</th>
                  <th className="py-2.5 pr-3 text-right">Points</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/70">
                {matchHistory.map((p) => (
                  <tr key={p._id} className="text-slate-700 hover:bg-slate-50">
                    <td className="py-2.5 pl-3 pr-4">{p.inningsNumber}</td>
                    <td className="py-2.5 pr-4">{p.overNumber}</td>
                    <td className="py-2.5 pr-4 font-semibold text-slate-900">
                      {p.predictedBucket}
                    </td>
                    <td className="py-2.5 pr-4">
                      {p.isEvaluated ? p.actualRuns : "—"}
                    </td>
                    <td className="py-2.5 pr-4">
                      {p.isEvaluated ? (
                        <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
                          Evaluated
                        </span>
                      ) : (
                        <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-700">
                          Pending
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 pr-3 text-right font-bold text-slate-900">
                      {p.isEvaluated ? p.points : "—"}
                    </td>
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

export default Predictions;
