import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { askMatchQuestion } from "../services/ai.service.js";
import { getApiErrorMessage } from "../services/api.js";

const SUGGESTED_QUESTIONS = [
  "Who is playing best?",
  "Predict the winner.",
  "Summarize this innings.",
  "How many runs does India need?",
  "Who is the current top scorer?",
];

function getSpeechRecognitionConstructor() {
  if (typeof window === "undefined") return null;
  return window.SpeechRecognition || window.webkitSpeechRecognition || null;
}

function isSpeechSynthesisSupported() {
  return typeof window !== "undefined" && "speechSynthesis" in window;
}

function SparkleIcon({ className = "h-3.5 w-3.5" }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={className}
      fill="currentColor"
      aria-hidden="true"
    >
      <path d="M12 2l2.09 6.26L20 10l-5.91 1.74L12 18l-2.09-6.26L4 10l5.91-1.74L12 2zm7 13l.94 2.82L22.75 19l-2.81 1.18L19 23l-.94-2.82L15.25 19l2.81-1.18L19 15zM5 14l.7 2.1L7.8 17l-2.1.9L5 20l-.7-2.1L2.2 17l2.1-.9L5 14z" />
    </svg>
  );
}

function QuickAskBar({ matchId }) {
  const containerRef = useRef(null);
  const recognitionRef = useRef(null);
  const speechSupported = Boolean(getSpeechRecognitionConstructor());
  const ttsSupported = isSpeechSynthesisSupported();

  const [question, setQuestion] = useState("");
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [loading, setLoading] = useState(false);
  const [listening, setListening] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [error, setError] = useState("");
  const [answerData, setAnswerData] = useState(null);

  useEffect(() => {
    function handleClickOutside(event) {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target)
      ) {
        setShowSuggestions(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  useEffect(() => {
    setAnswerData(null);
    setError("");
    setQuestion("");
  }, [matchId]);

  useEffect(() => {
    return () => {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.abort();
        } catch (_err) {
          // Ignore abort errors on unmount.
        }
      }
      if (isSpeechSynthesisSupported()) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const filteredSuggestions = question.trim()
    ? SUGGESTED_QUESTIONS.filter((item) =>
        item.toLowerCase().includes(question.trim().toLowerCase())
      )
    : SUGGESTED_QUESTIONS;

  async function submitQuestion(rawText) {
    const trimmed = rawText.trim();
    if (!trimmed || loading) return;

    setShowSuggestions(false);
    setLoading(true);
    setError("");
    if (ttsSupported) {
      window.speechSynthesis.cancel();
      setSpeaking(false);
    }

    try {
      const result = await askMatchQuestion(matchId, trimmed, []);
      setAnswerData({
        question: trimmed,
        answer: result.answer,
        aiFormatted: result.aiFormatted,
        inScope: result.inScope,
      });
      setQuestion("");
    } catch (err) {
      setError(getApiErrorMessage(err, "Could not answer your question."));
    } finally {
      setLoading(false);
    }
  }

  function handleFormSubmit(event) {
    event.preventDefault();
    if (listening && recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch (_err) {
        // Ignore stop errors.
      }
    }
    submitQuestion(question);
  }

  function toggleListening() {
    const SpeechRecognition = getSpeechRecognitionConstructor();
    if (!SpeechRecognition) {
      setError("Voice input is not supported in this browser.");
      return;
    }

    if (listening && recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch (_err) {
        setListening(false);
      }
      return;
    }

    setError("");
    setShowSuggestions(false);

    try {
      const recognition = new SpeechRecognition();
      recognition.lang = "en-IN";
      recognition.interimResults = true;
      recognition.maxAlternatives = 1;

      recognition.onstart = () => setListening(true);

      recognition.onresult = (event) => {
        let transcript = "";
        for (let i = 0; i < event.results.length; i++) {
          transcript += event.results[i][0].transcript;
        }
        setQuestion(transcript.trim());
      };

      recognition.onerror = (event) => {
        setListening(false);
        if (event.error === "not-allowed") {
          setError("Microphone permission was denied.");
        } else if (event.error === "no-speech") {
          setError("No speech detected. Please try again.");
        } else if (event.error !== "aborted") {
          setError("Voice recognition failed. Please try again.");
        }
      };

      recognition.onend = () => {
        recognitionRef.current = null;
        setListening(false);
      };

      recognitionRef.current = recognition;
      recognition.start();
    } catch (_err) {
      setListening(false);
      setError("Could not start microphone.");
    }
  }

  function toggleSpeakAnswer() {
    if (!ttsSupported || !answerData?.answer) return;
    if (speaking) {
      window.speechSynthesis.cancel();
      setSpeaking(false);
      return;
    }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(answerData.answer);
    utterance.lang = "en-IN";
    utterance.onstart = () => setSpeaking(true);
    utterance.onend = () => setSpeaking(false);
    utterance.onerror = () => setSpeaking(false);
    window.speechSynthesis.speak(utterance);
  }

  return (
    <div ref={containerRef} className="relative w-full md:max-w-[520px]">
      <form
        onSubmit={handleFormSubmit}
        className="flex items-center gap-1.5"
      >
        <div className="relative min-w-0 flex-1">
          <input
            type="text"
            value={question}
            onFocus={() => setShowSuggestions(true)}
            onChange={(e) => {
              setQuestion(e.target.value);
              setShowSuggestions(true);
              if (error) setError("");
            }}
            placeholder={
              listening
                ? "Listening... speak your question"
                : "Ask anything about this match..."
            }
            maxLength={500}
            aria-label="Ask anything about this match"
            className="w-full rounded-full border border-slate-200 bg-white px-4 py-2 text-xs text-slate-900 placeholder-slate-400 shadow-xs transition focus:border-[#0b318e] focus:outline-none focus:ring-2 focus:ring-[#0b318e]/15 sm:text-sm"
          />

          {/* Clean dropdown suggestions only when input is focused */}
          {showSuggestions && filteredSuggestions.length > 0 && (
            <div className="absolute left-0 right-0 top-full z-40 mt-1.5 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-lg">
              <ul className="divide-y divide-slate-100">
                {filteredSuggestions.map((item) => (
                  <li key={item}>
                    <button
                      type="button"
                      onMouseDown={(e) => {
                        e.preventDefault();
                        submitQuestion(item);
                      }}
                      className="flex w-full items-center gap-2 px-3.5 py-2 text-left text-xs text-slate-700 transition hover:bg-blue-50 hover:text-[#0b318e]"
                    >
                      <SparkleIcon className="h-3 w-3 shrink-0 text-[#1f7bff]" />
                      <span className="truncate">{item}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        {speechSupported && (
          <button
            type="button"
            disabled={loading}
            onClick={toggleListening}
            title={listening ? "Stop voice input" : "Ask with voice"}
            aria-label={listening ? "Stop voice input" : "Ask with voice"}
            className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border shadow-xs transition duration-150 disabled:cursor-not-allowed disabled:opacity-50 ${
              listening
                ? "border-red-500 bg-red-600 text-white animate-pulse"
                : "border-slate-200 bg-white text-slate-600 hover:border-[#0b318e] hover:bg-blue-50 hover:text-[#0b318e]"
            }`}
          >
            <svg
              viewBox="0 0 24 24"
              className="h-4 w-4 fill-current"
              aria-hidden="true"
            >
              <path d="M12 14a3 3 0 0 0 3-3V5a3 3 0 0 0-6 0v6a3 3 0 0 0 3 3zm5-3a1 1 0 1 0-2 0 3 3 0 0 1-6 0 1 1 0 1 0-2 0 5 5 0 0 0 4 4.9V19H9a1 1 0 1 0 0 2h6a1 1 0 1 0 0-2h-2v-3.1A5 5 0 0 0 17 11z" />
            </svg>
          </button>
        )}

        <button
          type="submit"
          disabled={loading}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-gradient-to-r from-[#0b2a7c] via-[#0b318e] to-[#1f7bff] px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-60 sm:text-sm"
        >
          <SparkleIcon className="h-3.5 w-3.5" />
          <span>{loading ? "..." : "Ask AI"}</span>
        </button>
      </form>

      {error && (
        <p className="mt-1.5 text-xs font-medium text-red-600">{error}</p>
      )}

      {answerData && !loading && (
        <div className="mt-2.5 rounded-2xl border border-blue-200 bg-white p-3.5 text-xs shadow-md sm:text-sm">
          <div className="flex items-start justify-between gap-2">
            <p className="font-semibold text-[#0b318e]">
              Q: {answerData.question}
            </p>
            <button
              type="button"
              onClick={() => {
                if (ttsSupported) window.speechSynthesis.cancel();
                setSpeaking(false);
                setAnswerData(null);
              }}
              className="shrink-0 text-xs font-semibold text-slate-400 hover:text-slate-700"
              aria-label="Close answer"
            >
              ✕
            </button>
          </div>
          <p className="mt-1.5 whitespace-pre-wrap leading-relaxed text-slate-800">
            {answerData.answer}
          </p>
          <div className="mt-2 flex items-center justify-between gap-2 text-[11px] text-slate-500">
            <span className="font-medium text-[#0b318e]">
              {answerData.aiFormatted ? "AI Analyst" : "Verified Match Data"}
            </span>
            <div className="flex items-center gap-2">
              {ttsSupported && (
                <button
                  type="button"
                  onClick={toggleSpeakAnswer}
                  className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 font-semibold text-slate-700 transition hover:border-[#0b318e] hover:text-[#0b318e]"
                >
                  {speaking ? "Stop" : "Listen"}
                </button>
              )}
              <Link
                to={`/ask-match/${matchId}`}
                className="font-semibold text-[#0b318e] hover:underline"
              >
                Full chat →
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default QuickAskBar;
