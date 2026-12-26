import ChatMessage from "./ChatMessage.jsx";

function ChatBox({
  messages,
  currentUserId,
  messageText,
  onChangeText,
  onSend,
  sending,
  error,
  hasMore,
  onLoadMore,
  loadingMore,
  isConnected,
}) {
  function handleSubmit(event) {
    event.preventDefault();
    onSend();
  }

  return (
    <div className="flex flex-col rounded-2xl border border-slate-200 bg-white p-5">
      <div className="flex items-center justify-between border-b border-slate-200 pb-3">
        <div>
          <h2 className="text-lg font-bold text-slate-900">Live Fan Chat</h2>
          <p className="text-xs text-slate-500">
            AI-moderated • Max 5 messages per 10 seconds
          </p>
        </div>
        <span
          className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium ${
            isConnected
              ? "bg-[#0b318e]/15 text-emerald-700"
              : "bg-slate-100 text-slate-500"
          }`}
        >
          <span
            className={`h-2 w-2 rounded-full ${
              isConnected ? "bg-emerald-400" : "bg-slate-500"
            }`}
          />
          {isConnected ? "Connected" : "Offline"}
        </span>
      </div>

      {hasMore && (
        <div className="mt-3 text-center">
          <button
            type="button"
            onClick={onLoadMore}
            disabled={loadingMore}
            className="rounded-lg border border-slate-300 px-3 py-1 text-xs text-slate-600 transition hover:bg-slate-100 disabled:opacity-50"
          >
            {loadingMore ? "Loading..." : "Load older messages"}
          </button>
        </div>
      )}

      <div
        role="log"
        aria-live="polite"
        aria-label="Match chat messages"
        className="mt-4 h-96 space-y-3 overflow-y-auto pr-1"
      >
        {messages.length === 0 ? (
          <p className="py-12 text-center text-sm text-slate-500">
            No messages yet. Start the conversation!
          </p>
        ) : (
          messages.map((item) => (
            <ChatMessage
              key={item.id}
              item={item}
              isOwn={Boolean(
                currentUserId && item.user && item.user.id === currentUserId
              )}
            />
          ))
        )}
      </div>

      {error && (
        <div className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-600">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="mt-4 flex gap-2">
        <input
          type="text"
          aria-label="Chat message"
          value={messageText}
          onChange={(e) => onChangeText(e.target.value)}
          placeholder="Say something about the match..."
          maxLength={500}
          className="flex-1 rounded-xl border border-slate-300 bg-slate-50 px-4 py-2.5 text-sm text-slate-900 placeholder-slate-400 focus:border-[#0b318e] focus:outline-none"
        />
        <button
          type="submit"
          disabled={sending || !messageText.trim()}
          className="rounded-xl bg-[#0b318e] px-5 py-2.5 text-sm font-semibold text-slate-900 transition hover:bg-[#0b2a7c] disabled:cursor-not-allowed disabled:opacity-50"
        >
          {sending ? "Sending..." : "Send"}
        </button>
      </form>
    </div>
  );
}

export default ChatBox;
