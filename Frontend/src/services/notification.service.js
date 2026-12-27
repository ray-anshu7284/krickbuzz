import api from "./api.js";

function isPushSupported() {
  return (
    typeof window !== "undefined" &&
    "serviceWorker" in navigator &&
    "PushManager" in window &&
    "Notification" in window
  );
}

function urlBase64ToUint8Array(base64String) {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

async function registerServiceWorker() {
  if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) {
    return null;
  }
  try {
    const registration = await navigator.serviceWorker.register("/sw.js");
    return registration;
  } catch (_err) {
    return null;
  }
}

async function getCurrentBrowserSubscription() {
  if (!isPushSupported()) return null;
  const registration = await navigator.serviceWorker.ready;
  return await registration.pushManager.getSubscription();
}

async function fetchNotificationStatus(endpoint = "") {
  const params = endpoint ? { endpoint } : {};
  const response = await api.get("/notifications/status", { params });
  return response.data;
}

async function enableWicketNotifications() {
  if (!isPushSupported()) {
    throw new Error("Push notifications are not supported in this browser.");
  }

  const permission = await Notification.requestPermission();
  if (permission !== "granted") {
    throw new Error(
      permission === "denied"
        ? "Notification permission was denied in browser settings."
        : "Notification permission was dismissed."
    );
  }

  const status = await fetchNotificationStatus();
  if (!status.configured || !status.publicKey) {
    throw new Error(
      "Push notifications are not configured on the server yet (missing VAPID keys)."
    );
  }

  const registration = await navigator.serviceWorker.ready;
  let subscription = await registration.pushManager.getSubscription();

  if (!subscription) {
    subscription = await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(status.publicKey),
    });
  }

  const response = await api.post("/notifications/subscribe", {
    subscription: subscription.toJSON(),
  });

  return response.data;
}

async function disableWicketNotifications() {
  if (!isPushSupported()) {
    return { subscribed: false };
  }

  const subscription = await getCurrentBrowserSubscription();
  const endpoint = subscription ? subscription.endpoint : "";

  if (subscription) {
    await subscription.unsubscribe();
  }

  if (endpoint) {
    await api.delete("/notifications/unsubscribe", {
      data: { endpoint },
    });
  }

  return { subscribed: false };
}

export {
  isPushSupported,
  registerServiceWorker,
  getCurrentBrowserSubscription,
  fetchNotificationStatus,
  enableWicketNotifications,
  disableWicketNotifications,
};
