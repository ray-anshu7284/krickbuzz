import * as webpush from "web-push";
import {
  PushSubscription,
  WicketNotificationLog,
} from "./notification.model.js";

const recentWicketEvents = new Set();

function getVapidConfig() {
  const publicKey = (process.env.VAPID_PUBLIC_KEY || "").trim();
  const privateKey = (process.env.VAPID_PRIVATE_KEY || "").trim();
  const subject = (
    process.env.VAPID_SUBJECT || "mailto:admin@krickbuzz.local"
  ).trim();
  return { publicKey, privateKey, subject };
}

function isPushConfigured() {
  const { publicKey, privateKey } = getVapidConfig();
  return Boolean(publicKey && privateKey);
}

function getVapidPublicKey() {
  return getVapidConfig().publicKey;
}

function configureWebPush() {
  const { publicKey, privateKey, subject } = getVapidConfig();
  if (!publicKey || !privateKey) {
    return false;
  }
  webpush.setVapidDetails(subject, publicKey, privateKey);
  return true;
}

function buildWicketEventKey({ matchId, sessionId, inningsNumber, ballSeq }) {
  return `${matchId}:${sessionId || "live"}:${inningsNumber}:${ballSeq}`;
}

function buildWicketNotificationPayload(event) {
  const battingTeam = event.battingTeam || "Batting Team";
  const bowlingTeam = event.bowlingTeam || "Bowling Team";
  const batter = event.batter || "Batter";
  const runs = event.runs ?? 0;
  const wickets = event.wickets ?? 0;
  const overs = event.overs || "0.0";
  const matchId = event.matchId || "demo";

  return {
    title: `WICKET! ${battingTeam} lose another wicket`,
    body: `${batter} is dismissed!\n\n${battingTeam}: ${runs}/${wickets} (${overs} overs)\n\n${bowlingTeam} strike again!`,
    icon: "/favicon.png",
    badge: "/favicon.png",
    tag: `wicket-${matchId}-${event.inningsNumber}-${event.ballSeq}`,
    data: {
      url: `/matches/${matchId}`,
      matchId,
      inningsNumber: event.inningsNumber,
      ballSeq: event.ballSeq,
    },
  };
}

async function subscribeDevice({ subscription, userId = null, userAgent = "" }) {
  if (
    !subscription ||
    typeof subscription.endpoint !== "string" ||
    !subscription.endpoint.trim() ||
    !subscription.keys?.p256dh ||
    !subscription.keys?.auth
  ) {
    const error = new Error("Valid Web Push subscription object is required.");
    error.statusCode = 400;
    throw error;
  }

  const updateFields = {
    endpoint: subscription.endpoint.trim(),
    keys: {
      p256dh: String(subscription.keys.p256dh),
      auth: String(subscription.keys.auth),
    },
    userAgent: String(userAgent || "").slice(0, 300),
    active: true,
  };

  if (userId) {
    updateFields.userId = userId;
  }

  const saved = await PushSubscription.findOneAndUpdate(
    { endpoint: updateFields.endpoint },
    { $set: updateFields },
    { upsert: true, returnDocument: "after" }
  );

  return saved;
}

async function unsubscribeDevice({ endpoint, userId = null }) {
  if (endpoint && typeof endpoint === "string" && endpoint.trim()) {
    const result = await PushSubscription.deleteOne({
      endpoint: endpoint.trim(),
    });
    return { deletedCount: result.deletedCount || 0 };
  }

  if (userId) {
    const result = await PushSubscription.deleteMany({ userId });
    return { deletedCount: result.deletedCount || 0 };
  }

  const error = new Error("Subscription endpoint is required to unsubscribe.");
  error.statusCode = 400;
  throw error;
}

async function getSubscriptionStatus({ endpoint = "", userId = null }) {
  const configured = isPushConfigured();
  const publicKey = getVapidPublicKey();

  let subscribed = false;
  let deviceCount = 0;

  if (endpoint && typeof endpoint === "string" && endpoint.trim()) {
    const existing = await PushSubscription.findOne({
      endpoint: endpoint.trim(),
      active: true,
    }).lean();
    subscribed = Boolean(existing);
  }

  if (userId) {
    deviceCount = await PushSubscription.countDocuments({
      userId,
      active: true,
    });
    if (!endpoint && deviceCount > 0) {
      subscribed = true;
    }
  }

  return {
    configured,
    publicKey,
    subscribed,
    deviceCount,
  };
}

async function sendWicketNotification(event, deps = {}) {
  if (!event || event.wicket !== true) {
    return { sent: 0, skipped: "not_wicket" };
  }

  const eventKey = buildWicketEventKey(event);
  if (recentWicketEvents.has(eventKey)) {
    return { sent: 0, skipped: "duplicate_memory" };
  }

  const LogModel = deps.LogModel || WicketNotificationLog;
  const SubModel = deps.SubModel || PushSubscription;
  const pushClient = deps.pushClient || webpush;
  const configured =
    deps.isConfigured !== undefined ? deps.isConfigured : configureWebPush();

  try {
    await LogModel.create({
      eventKey,
      matchId: event.matchId,
      inningsNumber: event.inningsNumber,
      ballSeq: event.ballSeq,
      sentCount: 0,
    });
    recentWicketEvents.add(eventKey);
    if (recentWicketEvents.size > 500) {
      const oldest = recentWicketEvents.values().next().value;
      recentWicketEvents.delete(oldest);
    }
  } catch (error) {
    if (error.code === 11000) {
      recentWicketEvents.add(eventKey);
      return { sent: 0, skipped: "duplicate_db" };
    }
    throw error;
  }

  if (!configured) {
    return { sent: 0, skipped: "vapid_not_configured" };
  }

  const subscriptions = await SubModel.find({ active: true }).lean();
  if (!subscriptions || subscriptions.length === 0) {
    return { sent: 0, skipped: "no_subscribers" };
  }

  const payload = JSON.stringify(buildWicketNotificationPayload(event));
  let sentCount = 0;
  const staleEndpoints = [];

  const results = await Promise.allSettled(
    subscriptions.map((sub) =>
      pushClient.sendNotification(
        {
          endpoint: sub.endpoint,
          keys: sub.keys,
        },
        payload
      )
    )
  );

  for (let i = 0; i < results.length; i++) {
    const res = results[i];
    if (res.status === "fulfilled") {
      sentCount += 1;
    } else {
      const statusCode = res.reason?.statusCode;
      if (statusCode === 404 || statusCode === 410) {
        staleEndpoints.push(subscriptions[i].endpoint);
      }
    }
  }

  if (staleEndpoints.length > 0) {
    await SubModel.deleteMany({ endpoint: { $in: staleEndpoints } });
  }

  await LogModel.updateOne({ eventKey }, { $set: { sentCount } });

  return {
    sent: sentCount,
    removedStale: staleEndpoints.length,
    eventKey,
  };
}

export {
  isPushConfigured,
  getVapidPublicKey,
  buildWicketEventKey,
  buildWicketNotificationPayload,
  subscribeDevice,
  unsubscribeDevice,
  getSubscriptionStatus,
  sendWicketNotification,
};
