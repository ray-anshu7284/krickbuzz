import crypto from "node:crypto";
import bcrypt from "bcryptjs";
import User from "./auth.model.js";
import PasswordReset from "./passwordReset.model.js";
import { sendPasswordResetOtpEmail } from "./email.service.js";

const OTP_EXPIRY_MS = 5 * 60 * 1000; // 5 minutes
const RESEND_COOLDOWN_MS = 60 * 1000; // 60 seconds
const REQUEST_WINDOW_MS = 15 * 60 * 1000; // 15 minutes
const MAX_REQUESTS_PER_WINDOW = 5;
const MAX_OTP_ATTEMPTS = 5;
const RESET_TOKEN_EXPIRY_MS = 10 * 60 * 1000; // 10 minutes

const GENERIC_OTP_SENT_MESSAGE =
  "If an account with that email exists, a 6-digit OTP has been sent.";

function createHttpError(message, statusCode, extra = {}) {
  const error = new Error(message);
  error.statusCode = statusCode;
  Object.assign(error, extra);
  return error;
}

function hashSecret(value) {
  return crypto.createHash("sha256").update(String(value)).digest("hex");
}

function timingSafeHexEqual(hexA, hexB) {
  if (!hexA || !hexB || hexA.length !== hexB.length) {
    return false;
  }
  return crypto.timingSafeEqual(
    Buffer.from(hexA, "hex"),
    Buffer.from(hexB, "hex")
  );
}

function generateNumericOtp() {
  return String(crypto.randomInt(100000, 1000000));
}

function generateResetToken() {
  return crypto.randomBytes(32).toString("hex");
}

async function requestPasswordResetOtp({ email }, deps = {}) {
  const UserModel = deps.UserModel || User;
  const ResetModel = deps.ResetModel || PasswordReset;
  const sendEmailFn = deps.sendEmailFn || sendPasswordResetOtpEmail;
  const now = deps.now ? deps.now() : Date.now();

  const normalizedEmail = email.trim().toLowerCase();
  const user = await UserModel.findOne({ email: normalizedEmail });

  // Never reveal whether an email is registered.
  if (!user) {
    return {
      message: GENERIC_OTP_SENT_MESSAGE,
      expiresInSeconds: OTP_EXPIRY_MS / 1000,
      cooldownSeconds: RESEND_COOLDOWN_MS / 1000,
    };
  }

  let resetRecord = await ResetModel.findOne({ userId: user._id });

  if (resetRecord) {
    if (resetRecord.lastSentAt) {
      const elapsed = now - new Date(resetRecord.lastSentAt).getTime();
      if (elapsed < RESEND_COOLDOWN_MS) {
        const retryAfter = Math.ceil((RESEND_COOLDOWN_MS - elapsed) / 1000);
        throw createHttpError(
          `Please wait ${retryAfter} seconds before requesting another OTP.`,
          429,
          { retryAfter }
        );
      }
    }

    const windowStart = resetRecord.requestWindowStart
      ? new Date(resetRecord.requestWindowStart).getTime()
      : 0;
    const withinWindow = windowStart && now - windowStart < REQUEST_WINDOW_MS;
    const count = withinWindow ? resetRecord.requestCount || 0 : 0;

    if (withinWindow && count >= MAX_REQUESTS_PER_WINDOW) {
      throw createHttpError(
        "Too many password reset requests. Please try again later.",
        429
      );
    }
  }

  const otp = generateNumericOtp();
  const otpHash = hashSecret(otp);

  // Send email first; if sending fails, do not claim OTP was sent.
  await sendEmailFn({
    to: user.email,
    name: user.name,
    otp,
  });

  const prevWindowStart = resetRecord?.requestWindowStart
    ? new Date(resetRecord.requestWindowStart).getTime()
    : 0;
  const inWindow = prevWindowStart && now - prevWindowStart < REQUEST_WINDOW_MS;

  await ResetModel.findOneAndUpdate(
    { userId: user._id },
    {
      $set: {
        userId: user._id,
        email: user.email,
        otpHash,
        otpExpiresAt: new Date(now + OTP_EXPIRY_MS),
        otpAttempts: 0,
        otpUsed: false,
        lastSentAt: new Date(now),
        requestWindowStart: inWindow
          ? resetRecord.requestWindowStart
          : new Date(now),
        requestCount: inWindow ? (resetRecord.requestCount || 0) + 1 : 1,
        resetTokenHash: null,
        resetTokenExpiresAt: null,
        resetTokenUsed: false,
      },
    },
    { upsert: true, returnDocument: "after" }
  );

  return {
    message: GENERIC_OTP_SENT_MESSAGE,
    expiresInSeconds: OTP_EXPIRY_MS / 1000,
    cooldownSeconds: RESEND_COOLDOWN_MS / 1000,
  };
}

async function verifyPasswordResetOtp({ email, otp }, deps = {}) {
  const ResetModel = deps.ResetModel || PasswordReset;
  const now = deps.now ? deps.now() : Date.now();

  const normalizedEmail = email.trim().toLowerCase();
  const resetRecord = await ResetModel.findOne({ email: normalizedEmail });

  if (!resetRecord || !resetRecord.otpHash || resetRecord.otpUsed) {
    throw createHttpError("Invalid or expired OTP.", 400);
  }

  if (
    !resetRecord.otpExpiresAt ||
    new Date(resetRecord.otpExpiresAt).getTime() < now
  ) {
    throw createHttpError("OTP has expired. Please request a new one.", 400);
  }

  if ((resetRecord.otpAttempts || 0) >= MAX_OTP_ATTEMPTS) {
    throw createHttpError(
      "Maximum OTP verification attempts exceeded. Please request a new OTP.",
      429
    );
  }

  const candidateHash = hashSecret(otp.trim());
  const matches = timingSafeHexEqual(candidateHash, resetRecord.otpHash);

  if (!matches) {
    const nextAttempts = (resetRecord.otpAttempts || 0) + 1;
    await ResetModel.updateOne(
      { _id: resetRecord._id },
      { $set: { otpAttempts: nextAttempts } }
    );

    if (nextAttempts >= MAX_OTP_ATTEMPTS) {
      throw createHttpError(
        "Maximum OTP verification attempts exceeded. Please request a new OTP.",
        429
      );
    }

    const remaining = MAX_OTP_ATTEMPTS - nextAttempts;
    throw createHttpError(
      `Invalid OTP. ${remaining} attempt${remaining === 1 ? "" : "s"} remaining.`,
      400
    );
  }

  const resetToken = generateResetToken();
  const resetTokenHash = hashSecret(resetToken);

  await ResetModel.updateOne(
    { _id: resetRecord._id },
    {
      $set: {
        otpUsed: true,
        otpHash: null,
        resetTokenHash,
        resetTokenExpiresAt: new Date(now + RESET_TOKEN_EXPIRY_MS),
        resetTokenUsed: false,
      },
    }
  );

  return {
    message: "OTP verified successfully.",
    resetToken,
  };
}

async function resetPasswordWithToken({ resetToken, newPassword }, deps = {}) {
  const UserModel = deps.UserModel || User;
  const ResetModel = deps.ResetModel || PasswordReset;
  const now = deps.now ? deps.now() : Date.now();

  const tokenHash = hashSecret(resetToken.trim());

  // Atomically claim the single-use reset token so it cannot be reused.
  const resetRecord = await ResetModel.findOneAndUpdate(
    {
      resetTokenHash: tokenHash,
      resetTokenUsed: false,
      resetTokenExpiresAt: { $gt: new Date(now) },
    },
    {
      $set: {
        resetTokenUsed: true,
        resetTokenHash: null,
        otpHash: null,
        otpUsed: true,
      },
    },
    { returnDocument: "after" }
  );

  if (!resetRecord) {
    throw createHttpError(
      "Invalid or expired reset token. Please verify OTP again.",
      400
    );
  }

  const hashedPassword = await bcrypt.hash(newPassword, 10);

  // Update password and increment tokenVersion (invalidates existing JWTs; preserves user role).
  const updatedUser = await UserModel.findOneAndUpdate(
    { _id: resetRecord.userId },
    {
      $set: { password: hashedPassword },
      $inc: { tokenVersion: 1 },
    },
    { returnDocument: "after" }
  );

  if (!updatedUser) {
    throw createHttpError("User account no longer exists.", 404);
  }

  return {
    message:
      "Password has been reset successfully. Please log in with your new password.",
  };
}

export {
  OTP_EXPIRY_MS,
  RESEND_COOLDOWN_MS,
  MAX_OTP_ATTEMPTS,
  GENERIC_OTP_SENT_MESSAGE,
  requestPasswordResetOtp,
  verifyPasswordResetOtp,
  resetPasswordWithToken,
};
