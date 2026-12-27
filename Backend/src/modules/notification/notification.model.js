import mongoose from "mongoose";

const pushSubscriptionSchema = new mongoose.Schema(
  {
    endpoint: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    keys: {
      p256dh: {
        type: String,
        required: true,
      },
      auth: {
        type: String,
        required: true,
      },
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
      index: true,
    },
    userAgent: {
      type: String,
      default: "",
      trim: true,
    },
    active: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
  }
);

const wicketNotificationLogSchema = new mongoose.Schema({
  eventKey: {
    type: String,
    required: true,
    unique: true,
    trim: true,
  },
  matchId: {
    type: String,
    required: true,
    trim: true,
  },
  inningsNumber: {
    type: Number,
    required: true,
  },
  ballSeq: {
    type: Number,
    required: true,
  },
  sentCount: {
    type: Number,
    default: 0,
  },
  createdAt: {
    type: Date,
    default: Date.now,
    expires: 60 * 60 * 24,
  },
});

const PushSubscription = mongoose.model(
  "PushSubscription",
  pushSubscriptionSchema
);
const WicketNotificationLog = mongoose.model(
  "WicketNotificationLog",
  wicketNotificationLogSchema
);

export { PushSubscription, WicketNotificationLog };
