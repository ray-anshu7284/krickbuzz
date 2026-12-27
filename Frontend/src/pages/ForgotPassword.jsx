import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  requestForgotPasswordOtp,
  verifyResetOtp,
  resetPasswordWithToken,
} from "../services/auth.service.js";
import { getApiErrorMessage } from "../services/api.js";

function formatCountdown(seconds) {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins}:${String(secs).padStart(2, "0")}`;
}

function ForgotPassword() {
  const [step, setStep] = useState(1); // 1: Email, 2: OTP, 3: Reset Password, 4: Done
  const [email, setEmail] = useState("");
  const [otpDigits, setOtpDigits] = useState(["", "", "", "", "", ""]);
  const [resendCooldown, setResendCooldown] = useState(0);
  const [expirySeconds, setExpirySeconds] = useState(300);
  const [resetToken, setResetToken] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [confirmation, setConfirmation] = useState("");
  const [error, setError] = useState("");

  const inputRefs = useRef([]);

  useEffect(() => {
    if (step !== 2) return;
    if (resendCooldown <= 0 && expirySeconds <= 0) return;

    const id = setInterval(() => {
      setResendCooldown((prev) => (prev > 0 ? prev - 1 : 0));
      setExpirySeconds((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(id);
  }, [step, resendCooldown, expirySeconds]);

  async function handleSendOtp(event) {
    event.preventDefault();
    setError("");
    setConfirmation("");
    const trimmed = email.trim();
    if (!trimmed || !trimmed.includes("@")) {
      setError("Please enter a valid email address.");
      return;
    }

    setSubmitting(true);
    try {
      const data = await requestForgotPasswordOtp(trimmed);
      setOtpDigits(["", "", "", "", "", ""]);
      setExpirySeconds(data.expiresInSeconds || 300);
      setResendCooldown(data.cooldownSeconds || 60);
      setConfirmation(
        data.message ||
          "If an account with that email exists, a 6-digit OTP has been sent."
      );
      setStep(2);
      setTimeout(() => {
        inputRefs.current[0]?.focus();
      }, 50);
    } catch (err) {
      setError(getApiErrorMessage(err, "Failed to send OTP. Please try again."));
    } finally {
      setSubmitting(false);
    }
  }

  function handleOtpChange(index, value) {
    const digit = value.replace(/\D/g, "").slice(-1);
    const next = [...otpDigits];
    next[index] = digit;
    setOtpDigits(next);
    setError("");
    if (digit && index < 5) {
      inputRefs.current[index + 1]?.focus();
    }
  }

  function handleOtpKeyDown(index, event) {
    if (event.key === "Backspace" && !otpDigits[index] && index > 0) {
      inputRefs.current[index - 1]?.focus();
    }
  }

  function handleOtpPaste(event) {
    event.preventDefault();
    const pasted = event.clipboardData
      .getData("text")
      .replace(/\D/g, "")
      .slice(0, 6);
    if (!pasted) return;
    const next = ["", "", "", "", "", ""];
    pasted.split("").forEach((ch, idx) => {
      next[idx] = ch;
    });
    setOtpDigits(next);
    setError("");
    const focusIdx = Math.min(pasted.length, 5);
    inputRefs.current[focusIdx]?.focus();
  }

  async function handleResendOtp() {
    if (resendCooldown > 0 || submitting) return;
    setError("");
    setSubmitting(true);
    try {
      const data = await requestForgotPasswordOtp(email.trim());
      setOtpDigits(["", "", "", "", "", ""]);
      setExpirySeconds(data.expiresInSeconds || 300);
      setResendCooldown(data.cooldownSeconds || 60);
      setConfirmation(
        data.message ||
          "If an account with that email exists, a 6-digit OTP has been sent."
      );
      inputRefs.current[0]?.focus();
    } catch (err) {
      const retryAfter = err?.response?.data?.retryAfter;
      if (retryAfter) {
        setResendCooldown(retryAfter);
      }
      setError(getApiErrorMessage(err, "Could not resend OTP."));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleVerifyOtp(event) {
    event.preventDefault();
    setError("");
    const entered = otpDigits.join("");
    if (entered.length < 6) {
      setError("Please enter all 6 digits of the OTP.");
      return;
    }
    if (expirySeconds <= 0) {
      setError("OTP has expired. Please request a new one.");
      return;
    }

    setSubmitting(true);
    try {
      const data = await verifyResetOtp({
        email: email.trim(),
        otp: entered,
      });
      setResetToken(data.resetToken);
      setStep(3);
    } catch (err) {
      setError(getApiErrorMessage(err, "Invalid or expired OTP."));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleResetPassword(event) {
    event.preventDefault();
    setError("");
    if (password.length < 8) {
      setError("Password must be at least 8 characters long.");
      return;
    }
    if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) {
      setError("Password must contain at least one letter and one number.");
      return;
    }
    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setSubmitting(true);
    try {
      await resetPasswordWithToken({
        resetToken,
        newPassword: password,
      });
      setStep(4);
    } catch (err) {
      setError(getApiErrorMessage(err, "Could not reset password."));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="relative flex min-h-[calc(100vh-61px)] w-full items-center justify-center overflow-hidden bg-white px-4 py-6 lg:h-[calc(100vh-61px)]">
      {/* Generated bright white stadium + helmet + ball + stumps background */}
      <img
        src="/forgot-password-bg.jpg"
        alt=""
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 h-full w-full object-cover object-bottom"
      />

      {/* Centered floating white card */}
      <div className="relative z-10 w-full max-w-[440px] rounded-3xl border border-slate-100 bg-white px-7 py-7 shadow-[0_20px_60px_rgba(11,49,142,0.14)] sm:px-9 sm:py-8">
        {/* Brand Logo */}
        <div className="flex justify-center">
          <img
            src="/krickbuzz-logo-dark.png"
            alt="Krickbuzz"
            className="h-9 w-auto object-contain"
          />
        </div>

        {/* Heading */}
        <h1 className="mt-3.5 text-center text-2xl font-extrabold tracking-tight text-slate-900">
          {step === 4 ? "Password Reset!" : "Forgot Password?"}
        </h1>
        <p className="mt-1 text-center text-xs text-slate-500 sm:text-sm">
          {step === 4
            ? "Your password has been updated successfully."
            : "Reset your password in a few simple steps."}
        </p>

        {/* 3-Step Progress Stepper */}
        {step < 4 && (
          <div className="mt-5 flex items-center justify-between px-2">
            {[
              { num: 1, label: "Email" },
              { num: 2, label: "Verify OTP" },
              { num: 3, label: "Reset Password" },
            ].map((item, idx) => {
              const isDone = step > item.num;
              const isActive = step === item.num;
              return (
                <div key={item.num} className="flex flex-1 items-center">
                  <div className="flex flex-col items-center">
                    <span
                      className={`flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold transition ${
                        isDone || isActive
                          ? "bg-[#0d52d6] text-white shadow-sm"
                          : "bg-slate-400/70 text-white"
                      }`}
                    >
                      {isDone ? (
                        <svg
                          className="h-3.5 w-3.5"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="3"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        >
                          <polyline points="20 6 9 17 4 12" />
                        </svg>
                      ) : (
                        item.num
                      )}
                    </span>
                    <span
                      className={`mt-1.5 whitespace-nowrap text-[11px] font-semibold ${
                        isActive || isDone
                          ? "text-[#0b44b8]"
                          : "text-slate-500"
                      }`}
                    >
                      {item.label}
                    </span>
                  </div>

                  {idx < 2 && (
                    <div
                      className={`mx-2 mb-5 h-[2px] flex-1 rounded-full transition ${
                        step > item.num ? "bg-[#0d52d6]" : "bg-slate-200"
                      }`}
                    />
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* Step 1: Email */}
        {step === 1 && (
          <form onSubmit={handleSendOtp} className="mt-5">
            {/* Envelope with @ icon */}
            <div className="mb-3 flex justify-center">
              <svg className="h-16 w-16" viewBox="0 0 64 64" fill="none">
                <path
                  d="M14 27L32 14L50 27V49C50 51.2 48.2 53 46 53H18C15.8 53 14 51.2 14 49V27Z"
                  fill="#E2EEFF"
                  stroke="#0F172A"
                  strokeWidth="2.2"
                  strokeLinejoin="round"
                />
                <rect
                  x="20"
                  y="11"
                  width="24"
                  height="25"
                  rx="3"
                  fill="#FFFFFF"
                  stroke="#0F172A"
                  strokeWidth="2.2"
                />
                <text
                  x="32"
                  y="28"
                  textAnchor="middle"
                  fill="#0D52D6"
                  fontSize="16"
                  fontWeight="800"
                  fontFamily="system-ui, sans-serif"
                >
                  @
                </text>
                <path
                  d="M14 27L32 40L50 27"
                  stroke="#0F172A"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <path
                  d="M52 13L55 10M55 18H59M52 24L55 27"
                  stroke="#0F172A"
                  strokeWidth="2"
                  strokeLinecap="round"
                />
              </svg>
            </div>

            <h2 className="text-center text-base font-extrabold text-slate-900">
              Enter your registered email
            </h2>
            <p className="mt-1 text-center text-xs text-slate-500">
              We&apos;ll send a 6-digit verification code to your email address.
            </p>

            {error && (
              <div className="mt-3 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-600">
                {error}
              </div>
            )}

            <div className="relative mt-4">
              <span className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3.5 text-slate-500">
                <svg
                  className="h-4 w-4"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <rect x="2" y="4" width="20" height="16" rx="2" />
                  <path d="m22 7-10 6L2 7" />
                </svg>
              </span>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                required
                className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-10 pr-3.5 text-sm text-slate-900 placeholder-slate-400 transition focus:border-[#0d52d6] focus:outline-none focus:ring-2 focus:ring-[#0d52d6]/15"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#0b2a7c] via-[#0b44b8] to-[#0b318e] py-3 text-sm font-semibold text-white shadow-md transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {submitting ? "Sending OTP..." : "Send OTP"}
              {!submitting && <span>→</span>}
            </button>

            <div className="mt-4 text-center">
              <Link
                to="/login"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0b44b8] hover:underline"
              >
                ← Back to Login
              </Link>
            </div>
          </form>
        )}

        {/* Step 2: Verify OTP */}
        {step === 2 && (
          <form onSubmit={handleVerifyOtp} className="mt-5">
            <div className="mb-3 flex justify-center">
              <svg className="h-16 w-16" viewBox="0 0 64 64" fill="none">
                <path
                  d="M32 8L50 15V30C50 42 42 50 32 55C22 50 14 42 14 30V15L32 8Z"
                  fill="#E2EEFF"
                  stroke="#0F172A"
                  strokeWidth="2.2"
                  strokeLinejoin="round"
                />
                <rect
                  x="25"
                  y="29"
                  width="14"
                  height="12"
                  rx="2.5"
                  fill="#0D52D6"
                  stroke="#0F172A"
                  strokeWidth="1.8"
                />
                <path
                  d="M28 29V25C28 22.8 29.8 21 32 21C34.2 21 36 22.8 36 25V29"
                  stroke="#0F172A"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                />
              </svg>
            </div>

            {confirmation && (
              <div className="mb-3 rounded-lg border border-blue-100 bg-blue-50 px-3 py-2 text-center text-[11px] font-medium text-[#0b318e]">
                {confirmation}
              </div>
            )}

            <p className="mb-3 text-center text-xs font-medium text-slate-600">
              {expirySeconds > 0 ? (
                <>
                  OTP expires in{" "}
                  <span className="font-bold text-[#0b318e]">
                    {formatCountdown(expirySeconds)}
                  </span>
                </>
              ) : (
                <span className="font-semibold text-red-600">
                  OTP expired. Please resend a new code.
                </span>
              )}
            </p>

            {error && (
              <div className="mb-3 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-600">
                {error}
              </div>
            )}

            <div
              className="grid grid-cols-6 gap-2"
              onPaste={handleOtpPaste}
            >
              {otpDigits.map((digit, idx) => (
                <input
                  key={idx}
                  ref={(el) => (inputRefs.current[idx] = el)}
                  type="text"
                  inputMode="numeric"
                  maxLength={1}
                  value={digit}
                  onChange={(e) => handleOtpChange(idx, e.target.value)}
                  onKeyDown={(e) => handleOtpKeyDown(idx, e)}
                  className="h-11 w-full rounded-xl border border-slate-300 bg-white text-center text-base font-bold text-slate-900 transition focus:border-[#0d52d6] focus:outline-none focus:ring-2 focus:ring-[#0d52d6]/15"
                />
              ))}
            </div>

            <p className="mt-3 text-center text-xs text-slate-500">
              Didn&apos;t receive the code?{" "}
              <button
                type="button"
                onClick={handleResendOtp}
                disabled={resendCooldown > 0 || submitting}
                className={`font-semibold ${
                  resendCooldown > 0 || submitting
                    ? "cursor-not-allowed text-[#0b44b8]/60"
                    : "text-[#0b44b8] hover:underline"
                }`}
              >
                Resend OTP{resendCooldown > 0 ? ` (${resendCooldown}s)` : ""}
              </button>
            </p>

            <button
              type="submit"
              disabled={submitting || expirySeconds <= 0}
              className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#0b2a7c] via-[#0b44b8] to-[#0b318e] py-3 text-sm font-semibold text-white shadow-md transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {submitting ? "Verifying..." : "Verify OTP"}
              {!submitting && <span>→</span>}
            </button>

            <div className="mt-4 text-center">
              <button
                type="button"
                onClick={() => {
                  setError("");
                  setStep(1);
                }}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0b44b8] hover:underline"
              >
                ← Back
              </button>
            </div>
          </form>
        )}

        {/* Step 3: Reset Password */}
        {step === 3 && (
          <form onSubmit={handleResetPassword} className="mt-5">
            <div className="mb-3 flex justify-center">
              <svg className="h-16 w-16" viewBox="0 0 64 64" fill="none">
                <path
                  d="M22 28V22C22 16.5 26.5 12 32 12C37.5 12 42 16.5 42 22V28"
                  stroke="#0F172A"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                />
                <rect
                  x="14"
                  y="28"
                  width="36"
                  height="20"
                  rx="5"
                  fill="#E2EEFF"
                  stroke="#0F172A"
                  strokeWidth="2.2"
                />
                {[22, 27, 32, 37, 42].map((cx) => (
                  <circle key={cx} cx={cx} cy="38" r="2.2" fill="#0D52D6" />
                ))}
              </svg>
            </div>

            {error && (
              <div className="mb-3 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-600">
                {error}
              </div>
            )}

            <div className="space-y-3">
              <div className="relative">
                <input
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter new password"
                  required
                  className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-3.5 pr-10 text-sm text-slate-900 placeholder-slate-400 transition focus:border-[#0d52d6] focus:outline-none focus:ring-2 focus:ring-[#0d52d6]/15"
                />
                <button
                  type="button"
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute inset-y-0 right-0 flex items-center px-3 text-slate-400 hover:text-slate-600"
                >
                  <svg
                    className="h-4 w-4"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                    <circle cx="12" cy="12" r="3" />
                  </svg>
                </button>
              </div>

              <div className="relative">
                <input
                  type={showConfirmPassword ? "text" : "password"}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Confirm new password"
                  required
                  className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-3.5 pr-10 text-sm text-slate-900 placeholder-slate-400 transition focus:border-[#0d52d6] focus:outline-none focus:ring-2 focus:ring-[#0d52d6]/15"
                />
                <button
                  type="button"
                  aria-label={
                    showConfirmPassword ? "Hide password" : "Show password"
                  }
                  onClick={() => setShowConfirmPassword((prev) => !prev)}
                  className="absolute inset-y-0 right-0 flex items-center px-3 text-slate-400 hover:text-slate-600"
                >
                  <svg
                    className="h-4 w-4"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                    <circle cx="12" cy="12" r="3" />
                  </svg>
                </button>
              </div>
            </div>

            <p className="mt-2 text-[11px] text-slate-500">
              Must be at least 8 characters and include a letter and a number.
            </p>

            <button
              type="submit"
              disabled={submitting}
              className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#0b2a7c] via-[#0b44b8] to-[#0b318e] py-3 text-sm font-semibold text-white shadow-md transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {submitting ? "Updating Password..." : "Reset Password"}
              {!submitting && <span>✓</span>}
            </button>

            <div className="mt-4 text-center">
              <button
                type="button"
                onClick={() => {
                  setError("");
                  setStep(2);
                }}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0b44b8] hover:underline"
              >
                ← Back
              </button>
            </div>
          </form>
        )}

        {/* Step 4: Success */}
        {step === 4 && (
          <div className="mt-6 text-center">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-50 text-emerald-600 ring-4 ring-emerald-100">
              <svg
                className="h-8 w-8"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <polyline points="20 6 9 17 4 12" />
              </svg>
            </div>
            <p className="mt-4 text-xs font-medium text-slate-600">
              Your password has been updated. Please log in with your new
              password.
            </p>
            <Link
              to="/login"
              className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#0b2a7c] via-[#0b44b8] to-[#0b318e] py-3 text-sm font-semibold text-white shadow-md transition hover:brightness-110"
            >
              Back to Login →
            </Link>
          </div>
        )}
      </div>
    </section>
  );
}

export default ForgotPassword;
