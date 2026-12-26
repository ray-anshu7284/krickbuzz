import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { fetchMatchById } from "../services/match.service.js";
import {
  askMatchQuestion,
  fetchAskHistory,
  clearAskHistory,
} from "../services/ai.service.js";
import { getApiErrorMessage } from "../services/api.js";
import { useAuth } from "../context/AuthContext.jsx";
import AskMatchBox from "../components/AskMatchBox.jsx";
import Loader from "../components/Loader.jsx";

function AskMatch() {
  const { matchId } = useParams();
  const { isAuthenticated } = useAuth();
  const [match, setMatch] = useState(null);
  const [question, setQuestion] = useState("");
  const [messages, setMessages] = useState([]);
  const [loadingPage, setLoadingPage] = useState(true);
  const [asking, setAsking] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    async function loadPage() {
      try {
        const matchData = await fetchMatchById(matchId);
        if (!active) return;
        setMatch(matchData);

        if (isAuthenticated) {
          try {
            const savedMessages = await fetchAskHistory(matchId);
            if (active && Array.isArray(savedMessages)) {
              setMessages(savedMessages);
            }
          } catch (_err) {
            // Leave empty if history cannot be loaded.
          }
        }
      } catch (err) {
        if (active) {
          setError(getApiErrorMessage(err, "Match not found."));
        }
      } finally {
        if (active) {
          setLoadingPage(false);
        }
      }
    }

    loadPage();

    return () => {
      active = false;
    };
  }, [matchId, isAuthenticated]);

  async function handleAsk(questionText) {
    const trimmed = questionText.trim();
    if (!trimmed || asking) return;

    const priorHistory = messages.slice(-10).map((m) => ({
      role: m.role,
      content: m.content,
    }));

    setQuestion("");
    setAsking(true);
    setError("");
    setMessages((prev) => [...prev, { role: "user", content: trimmed }]);

    try {
      const result = await askMatchQuestion(
        matchId,
        trimmed,
        isAuthenticated ? [] : priorHistory
      );

      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content: result.answer,
          questionType: result.questionType,
          resolvedQuestion: result.resolvedQuestion,
          inScope: result.inScope,
          verifiedFacts: result.verifiedFacts || [],
          unavailableNotes: result.unavailableNotes || [],
          aiFormatted: result.aiFormatted,
        },
      ]);
    } catch (err) {
      setError(getApiErrorMessage(err, "Could not answer your question."));
    } finally {
      setAsking(false);
    }
  }

  async function handleClearHistory() {
    setError("");
    try {
      if (isAuthenticated) {
        await clearAskHistory(matchId);
      }
      setMessages([]);
    } catch (err) {
      setError(getApiErrorMessage(err, "Could not clear conversation history."));
    }
  }

  if (loadingPage) {
    return <Loader message="Loading Ask the Match..." />;
  }

  if (!match) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-12 text-center text-red-600">
        {error || "Match not found."}
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-[1040px] px-4 py-6 sm:px-6">
      <div className="mb-5 flex flex-wrap items-end justify-between gap-2 border-b border-slate-200 pb-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            {match.teamA} vs {match.teamB}
          </p>
          <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
            Ask the Match
          </h1>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-semibold text-slate-700 shadow-xs">
          {match.status !== "completed" && (
            <span className="h-2 w-2 animate-pulse rounded-full bg-red-500" />
          )}
          {match.status === "completed"
            ? "Match Completed"
            : `Live • Innings ${match.currentInnings}`}
        </span>
      </div>

      <AskMatchBox
        question={question}
        onChangeQuestion={setQuestion}
        onAsk={handleAsk}
        onClearHistory={handleClearHistory}
        messages={messages}
        loading={asking}
        error={error}
        isAuthenticated={isAuthenticated}
      />
    </div>
  );
}

export default AskMatch;
