function ChatMessage({ item, isOwn }) {
  const timeText = item.createdAt
    ? new Date(item.createdAt).toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
      })
    : "";

  return (
    <div className={`flex ${isOwn ? "justify-end" : "justify-start"}`}>
      <div
        className={`max-w-[85%] rounded-2xl px-4 py-2.5 ${
          isOwn
            ? "bg-[#0b318e] text-slate-900"
            : "border border-slate-200 bg-slate-50 text-slate-900"
        }`}
      >
        <div className="flex items-center gap-2 text-xs">
          <span
            className={`font-semibold ${
              isOwn ? "text-slate-900" : "text-emerald-700"
            }`}
          >
            {item.user ? item.user.name : "Fan"}
          </span>
          {timeText && (
            <span className={isOwn ? "text-slate-800" : "text-slate-500"}>
              {timeText}
            </span>
          )}
        </div>
        <p className="mt-1 break-words text-sm">{item.message}</p>
      </div>
    </div>
  );
}

export default ChatMessage;
