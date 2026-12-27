import { useEffect, useState } from "react";
import {
  isPushSupported,
  getCurrentBrowserSubscription,
  fetchNotificationStatus,
  enableWicketNotifications,
  disableWicketNotifications,
} from "../services/notification.service.js";
import { getApiErrorMessage } from "../services/api.js";

function NotificationToggle() {
  const supported = isPushSupported();
  const [subscribed, setSubscribed] = useState(false);
  const [serverConfigured, setServerConfigured] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    if (!supported) return;

    let active = true;
    async function checkStatus() {
      try {
        const sub = await getCurrentBrowserSubscription();
        const endpoint = sub ? sub.endpoint : "";
        const status = await fetchNotificationStatus(endpoint);
        if (!active) return;
        setServerConfigured(Boolean(status.configured));
        setSubscribed(Boolean(sub && status.subscribed));
      } catch (_err) {
        // Ignore initial status check errors when offline.
      }
    }

    checkStatus();
    return () => {
      active = false;
    };
  }, [supported]);

  async function handleToggle() {
    setBusy(true);
    setMessage("");
    try {
      if (subscribed) {
        await disableWicketNotifications();
        setSubscribed(false);
        setMessage("Wicket alerts disabled.");
      } else {
        await enableWicketNotifications();
        setSubscribed(true);
        setMessage("Wicket alerts enabled!");
      }
    } catch (err) {
      setMessage(getApiErrorMessage(err, err.message || "Notification error."));
    } finally {
      setBusy(false);
    }
  }

  if (!supported) {
    return (
      <span
        className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-100 px-3 py-1 text-xs font-medium text-slate-500"
        title="Web Push is not supported in this browser"
      >
        Alerts Unsupported
      </span>
    );
  }

  return (
    <div className="flex flex-col items-end gap-1">
      <button
        type="button"
        disabled={busy || !serverConfigured}
        onClick={handleToggle}
        title={
          !serverConfigured
            ? "Server VAPID keys are not configured"
            : subscribed
              ? "Click to disable wicket push notifications"
              : "Click to enable wicket push notifications"
        }
        className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold transition disabled:cursor-not-allowed disabled:opacity-60 ${
          subscribed
            ? "border-[#0b318e]/30 bg-blue-50 text-[#0b318e] hover:bg-blue-100"
            : "border-slate-200 bg-white text-slate-700 hover:border-[#0b318e]/40 hover:text-[#0b318e]"
        }`}
      >
        <svg
          viewBox="0 0 24 24"
          className="h-3.5 w-3.5 fill-current"
          aria-hidden="true"
        >
          <path d="M12 22a2.01 2.01 0 0 0 2-2h-4a2.01 2.01 0 0 0 2 2zm6-6v-5c0-3.07-1.63-5.64-4.5-6.32V4a1.5 1.5 0 0 0-3 0v.68C7.64 5.36 6 7.92 6 11v5l-2 2v1h16v-1l-2-2z" />
        </svg>
        {busy
          ? "Updating..."
          : subscribed
            ? "Wicket Alerts: On"
            : "Enable Wicket Alerts"}
      </button>
      {message && (
        <span className="text-[11px] font-medium text-slate-600">
          {message}
        </span>
      )}
    </div>
  );
}

export default NotificationToggle;
