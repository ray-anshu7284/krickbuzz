import { useEffect, useRef, useState } from "react";

const SUGGESTIONS = [
  "Who is the top scorer and what is his strike rate?",
  "How many runs were scored in the previous over?",
  "What is the highest partnership so far?",
  "Compare both teams' performances so far",
  "How is the bowling attack performing?",
  "What does the batting team need from here?",
];

function getSpeechRecognitionConstructor() {
  if (typeof window === "undefined") return null;
  return window.SpeechRecognition || window.webkitSpeechRecognition || null;
}

function isSpeechSynthesisSupported() {
  return typeof window !== "undefined" && "speechSynthesis" in window;
}

function mapSpeechError(code) {
  switch (code) {
    case "not-allowed":
    case "service-not-allowed":
      return "Microphone permission was denied. Please allow microphone access in your browser.";
    case "no-speech":
      return "No speech was detected. Please try speaking again.";
    case "audio-capture":
      return "No microphone was found on this device.";
    case "network":
      return "Network error during speech recognition. Please check your connection.";
    case "aborted":
      return "Voice input was cancelled.";
    default:
      return "Speech recognition failed. You can retry or type your question.";
  }
}

function AskMatchBox({
  question,
  onChangeQuestion,
  onAsk,
  onClearHistory,
  messages,
  loading,
  error,
  isAuthenticated,
}) {
  const bottomRef = useRef(null);
  const recognitionRef = useRef(null);
  const cancelledRef = useRef(false);
  const lastSpokenIndexRef = useRef(-1);

  const speechSupported = Boolean(getSpeechRecognitionConstructor());
  const ttsSupported = isSpeechSynthesisSupported();

  // Voice states: "idle" | "listening" | "processing" | "answered" | "error"
  const [voiceState, setVoiceState] = useState("idle");
  const [voiceError, setVoiceError] = useState("");
  const [voiceEnabled, setVoiceEnabled] = useState(false);
  const [speakingIdx, setSpeakingIdx] = useState(null);

  useEffect(() => {
    if (bottomRef.current) {
      bottomRef.current.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages, loading]);

  // Sync voiceState with backend request lifecycle when triggered.
  useEffect(() => {
    if (loading) {
      setVoiceState("processing");
    } else if (voiceState === "processing") {
      setVoiceState("answered");
    }
  }, [loading, voiceState]);

  // Optional auto-TTS when a new assistant message arrives and voice responses are enabled.
  useEffect(() => {
    if (!ttsSupported || !voiceEnabled || messages.length === 0) {
      return;
    }
    const lastIdx = messages.length - 1;
    const lastMsg = messages[lastIdx];
    if (
      lastMsg &&
      lastMsg.role === "assistant" &&
      lastIdx > lastSpokenIndexRef.current
    ) {
      lastSpokenIndexRef.current = lastIdx;
      speakText(lastMsg.content, lastIdx);
    }
  }, [messages, voiceEnabled, ttsSupported]);

  // Cleanup recognition and speech synthesis on unmount.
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

  function speakText(text, idx = null) {
    if (!ttsSupported || !text) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = "en-IN";
    utterance.rate = 1;
    utterance.onstart = () => setSpeakingIdx(idx);
    utterance.onend = () => setSpeakingIdx(null);
    utterance.onerror = () => setSpeakingIdx(null);
    window.speechSynthesis.speak(utterance);
  }

  function stopSpeaking() {
    if (!ttsSupported) return;
    window.speechSynthesis.cancel();
    setSpeakingIdx(null);
  }

  function startListening() {
    const SpeechRecognition = getSpeechRecognitionConstructor();
    if (!SpeechRecognition) {
      setVoiceState("error");
      setVoiceError("Speech recognition is not supported in this browser.");
      return;
    }

    stopSpeaking();
    setVoiceError("");
    cancelledRef.current = false;

    try {
      const recognition = new SpeechRecognition();
      recognition.lang = "en-IN";
      recognition.interimResults = true;
      recognition.maxAlternatives = 1;

      recognition.onstart = () => {
        setVoiceState("listening");
      };

      recognition.onresult = (event) => {
        if (cancelledRef.current) return;
        let transcript = "";
        for (let i = 0; i < event.results.length; i++) {
          transcript += event.results[i][0].transcript;
        }
        onChangeQuestion(transcript.trim());
      };

      recognition.onerror = (event) => {
        if (cancelledRef.current) {
          setVoiceState("idle");
          return;
        }
        setVoiceState("error");
        setVoiceError(mapSpeechError(event.error));
      };

      recognition.onend = () => {
        recognitionRef.current = null;
        if (cancelledRef.current) {
          setVoiceState("idle");
          return;
        }
        setVoiceState((prev) => (prev === "listening" ? "idle" : prev));
      };

      recognitionRef.current = recognition;
      recognition.start();
    } catch (_err) {
      setVoiceState("error");
      setVoiceError("Could not start microphone. Please check permissions.");
    }
  }

  function stopListening() {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch (_err) {
        setVoiceState("idle");
      }
    }
  }

  function cancelListening() {
    cancelledRef.current = true;
    if (recognitionRef.current) {
      try {
        recognitionRef.current.abort();
      } catch (_err) {
        // Ignore abort errors.
      }
    }
    setVoiceError("");
    setVoiceState("idle");
  }

  function handleSubmit(event) {
    event.preventDefault();
    if (voiceState === "listening") {
      stopListening();
    }
    onAsk(question);
  }

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Ask the Match AI</h2>
          <p className="mt-1 text-sm text-slate-500">
            Type or speak your question about the live match — players, overs,
            partnerships, comparisons, or follow-ups.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {ttsSupported && (
            <button
              type="button"
              onClick={() => {
                if (voiceEnabled) {
                  stopSpeaking();
                }
                setVoiceEnabled((prev) => !prev);
              }}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                voiceEnabled
                  ? "border-[#0b318e]/30 bg-blue-50 text-[#0b318e]"
                  : "border-slate-300 bg-slate-50 text-slate-600 hover:border-slate-400"
              }`}
            >
              <span>{voiceEnabled ? "Voice Reply: On" : "Voice Reply: Off"}</span>
            </button>
          )}

          {messages.length > 0 && (
            <button
              type="button"
              disabled={loading}
              onClick={() => {
                stopSpeaking();
                onClearHistory();
              }}
              className="rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs text-slate-600 transition hover:border-red-400/60 hover:text-red-700 disabled:opacity-50"
            >
              Clear chat
            </button>
          )}
        </div>
      </div>

      {/* Optional example questions — users can type or speak any custom question */}
      <div className="mt-4 flex flex-wrap gap-2">
        {SUGGESTIONS.map((text) => (
          <button
            key={text}
            type="button"
            disabled={loading}
            onClick={() => onAsk(text)}
            className="rounded-full border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs text-slate-600 transition hover:border-[#0b318e] hover:text-[#0b318e] disabled:opacity-50"
          >
            {text}
          </button>
        ))}
      </div>

      {/* Conversation thread */}
      <div className="mt-5 max-h-[26rem] space-y-3 overflow-y-auto rounded-xl border border-slate-200 bg-slate-50/70 p-4">
        {messages.length === 0 && !loading ? (
          <div className="py-8 text-center">
            <p className="text-sm font-medium text-slate-600">
              Start a conversation about this match
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {isAuthenticated
                ? "Your conversation is saved to your account for follow-up questions."
                : "Sign in to save chat history across refreshes. Follow-ups still work in this session."}
            </p>
          </div>
        ) : (
          messages.map((entry, idx) => {
            const isUser = entry.role === "user";
            const isSpeakingThis = speakingIdx === idx;
            return (
              <div
                key={idx}
                className={`flex ${isUser ? "justify-end" : "justify-start"}`}
              >
                <div
                  className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                    isUser
                      ? "bg-[#0b318e] text-white"
                      : entry.inScope === false
                        ? "border border-amber-200 bg-amber-50 text-amber-900"
                        : "border border-slate-200 bg-white text-slate-900"
                  }`}
                >
                  <p className="whitespace-pre-wrap">{entry.content}</p>

                  {!isUser && (
                    <>
                      {Array.isArray(entry.unavailableNotes) &&
                        entry.unavailableNotes.length > 0 && (
                          <p className="mt-2 rounded-lg border border-amber-500/25 bg-amber-50 px-2.5 py-1.5 text-xs text-amber-700">
                            {entry.unavailableNotes.join(" ")}
                          </p>
                        )}

                      {Array.isArray(entry.verifiedFacts) &&
                        entry.verifiedFacts.length > 0 && (
                          <details className="mt-2">
                            <summary className="cursor-pointer text-[11px] font-medium text-[#0b318e]">
                              Verified match facts
                            </summary>
                            <ul className="mt-1.5 list-disc space-y-0.5 pl-4 text-[11px] text-slate-500">
                              {entry.verifiedFacts.map((fact, fIdx) => (
                                <li key={fIdx}>{fact}</li>
                              ))}
                            </ul>
                          </details>
                        )}

                      <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`rounded-full px-2 py-0.5 ${
                              entry.inScope === false
                                ? "bg-amber-50 text-amber-700"
                                : entry.aiFormatted
                                  ? "bg-blue-50 text-[#0b318e]"
                                  : "bg-slate-100 text-slate-600"
                            }`}
                          >
                            {entry.inScope === false
                              ? "Cricket Only"
                              : entry.aiFormatted
                                ? "AI Analyst"
                                : "Direct DB Fallback"}
                          </span>
                          {entry.questionType && (
                            <span>{entry.questionType}</span>
                          )}
                        </div>

                        {ttsSupported && (
                          <button
                            type="button"
                            onClick={() =>
                              isSpeakingThis
                                ? stopSpeaking()
                                : speakText(entry.content, idx)
                            }
                            className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-semibold text-slate-700 transition hover:border-[#0b318e]/40 hover:text-[#0b318e]"
                            aria-label={
                              isSpeakingThis ? "Stop speaking" : "Listen to answer"
                            }
                          >
                            {isSpeakingThis ? "Stop" : "Listen"}
                          </button>
                        )}
                      </div>
                    </>
                  )}
                </div>
              </div>
            );
          })
        )}

        {loading && (
          <div className="flex justify-start">
            <div className="inline-flex items-center gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-600">
              <span className="h-2 w-2 animate-bounce rounded-full bg-[#0b318e]" />
              <span
                className="h-2 w-2 animate-bounce rounded-full bg-[#0b318e]"
                style={{ animationDelay: "120ms" }}
              />
              <span
                className="h-2 w-2 animate-bounce rounded-full bg-[#0b318e]"
                style={{ animationDelay: "240ms" }}
              />
              <span className="ml-1 text-xs text-slate-500">
                Checking live match data...
              </span>
            </div>
          </div>
        )}

        <div ref={bottomRef} />
      </div>

      {/* Voice Status & Error Feedback */}
      {voiceState === "listening" && (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2 text-xs font-medium text-red-700">
          <span className="inline-flex items-center gap-2">
            <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-red-600" />
            Listening... Speak your cricket question now.
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={stopListening}
              className="rounded-md bg-red-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-red-700"
            >
              Stop
            </button>
            <button
              type="button"
              onClick={cancelListening}
              className="rounded-md border border-red-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-red-700 hover:bg-red-100"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {voiceState === "error" && voiceError && (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2 text-xs text-amber-800">
          <span>{voiceError}</span>
          {speechSupported && (
            <button
              type="button"
              onClick={startListening}
              className="rounded-md border border-amber-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-amber-900 hover:bg-amber-100"
            >
              Retry
            </button>
          )}
        </div>
      )}

      {error && (
        <p className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-600">
          {error}
        </p>
      )}

      <form onSubmit={handleSubmit} className="mt-4 flex flex-col gap-2 sm:flex-row">
        <div className="flex flex-1 items-center gap-2">
          <input
            type="text"
            aria-label="Ask any question about this match"
            value={question}
            onChange={(e) => onChangeQuestion(e.target.value)}
            placeholder="Ask anything about the live match or use the mic..."
            maxLength={500}
            className="flex-1 rounded-xl border border-slate-300 bg-slate-50 px-4 py-2.5 text-sm text-slate-900 placeholder-slate-400 focus:border-[#0b318e] focus:outline-none"
          />

          {speechSupported ? (
            <button
              type="button"
              disabled={loading}
              onClick={
                voiceState === "listening" ? stopListening : startListening
              }
              title={
                voiceState === "listening"
                  ? "Stop voice recording"
                  : "Ask with your voice"
              }
              aria-label={
                voiceState === "listening"
                  ? "Stop voice recording"
                  : "Start voice recording"
              }
              className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border transition disabled:cursor-not-allowed disabled:opacity-50 ${
                voiceState === "listening"
                  ? "border-red-500 bg-red-600 text-white"
                  : "border-slate-300 bg-white text-slate-700 hover:border-[#0b318e] hover:text-[#0b318e]"
              }`}
            >
              <svg
                viewBox="0 0 24 24"
                className="h-5 w-5 fill-current"
                aria-hidden="true"
              >
                <path d="M12 14a3 3 0 0 0 3-3V5a3 3 0 0 0-6 0v6a3 3 0 0 0 3 3zm5-3a1 1 0 1 0-2 0 3 3 0 0 1-6 0 1 1 0 1 0-2 0 5 5 0 0 0 4 4.9V19H9a1 1 0 1 0 0 2h6a1 1 0 1 0 0-2h-2v-3.1A5 5 0 0 0 17 11z" />
              </svg>
            </button>
          ) : (
            <span
              className="hidden rounded-xl border border-slate-200 bg-slate-100 px-3 py-2 text-[11px] font-medium text-slate-500 sm:inline-flex"
              title="Voice input is not supported in this browser"
            >
              Mic unsupported
            </span>
          )}
        </div>

        <button
          type="submit"
          disabled={loading || !question.trim()}
          className="rounded-xl bg-[#0b318e] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#0b2a7c] disabled:cursor-not-allowed disabled:opacity-50"
        >
          {loading ? "Thinking..." : "Ask"}
        </button>
      </form>
    </div>
  );
}

export default AskMatchBox;
