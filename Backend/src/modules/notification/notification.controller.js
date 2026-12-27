import {
  subscribeDevice,
  unsubscribeDevice,
  getSubscriptionStatus,
} from "./notification.service.js";

// GET /api/notifications/status?endpoint=...
async function getStatus(req, res) {
  try {
    const endpoint =
      typeof req.query.endpoint === "string" ? req.query.endpoint : "";
    const userId = req.user ? req.user._id : null;
    const status = await getSubscriptionStatus({ endpoint, userId });
    return res.status(200).json(status);
  } catch (error) {
    const statusCode = error.statusCode || 500;
    return res.status(statusCode).json({
      message:
        statusCode === 500
          ? "Failed to fetch notification status."
          : error.message,
    });
  }
}

// POST /api/notifications/subscribe
async function subscribe(req, res) {
  try {
    const { subscription } = req.body || {};
    const userId = req.user ? req.user._id : null;
    const userAgent = req.headers["user-agent"] || "";

    const saved = await subscribeDevice({ subscription, userId, userAgent });
    return res.status(201).json({
      subscribed: true,
      endpoint: saved.endpoint,
    });
  } catch (error) {
    const statusCode = error.statusCode || 500;
    return res.status(statusCode).json({
      message:
        statusCode === 500
          ? "Failed to save push subscription."
          : error.message,
    });
  }
}

// DELETE /api/notifications/unsubscribe
async function unsubscribe(req, res) {
  try {
    const endpoint =
      req.body?.endpoint ||
      (typeof req.query.endpoint === "string" ? req.query.endpoint : "");
    const userId = req.user ? req.user._id : null;

    const result = await unsubscribeDevice({ endpoint, userId });
    return res.status(200).json({
      subscribed: false,
      deletedCount: result.deletedCount,
    });
  } catch (error) {
    const statusCode = error.statusCode || 500;
    return res.status(statusCode).json({
      message:
        statusCode === 500
          ? "Failed to unsubscribe from notifications."
          : error.message,
    });
  }
}

export { getStatus, subscribe, unsubscribe };
