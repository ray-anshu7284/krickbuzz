import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";
import { getApiErrorMessage } from "../services/api.js";

function Signup() {
  const { signup } = useAuth();
  const navigate = useNavigate();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    setInfo("");

    if (!name.trim() || !email.trim() || !password) {
      setError("Please fill in all fields.");
      return;
    }

    if (password.length < 8) {
      setError("Password must be at least 8 characters long.");
      return;
    }

    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setLoading(true);
    try {
      await signup(name.trim(), email.trim(), password);
      navigate("/login");
    } catch (err) {
      setError(getApiErrorMessage(err, "Signup failed. Please try again."));
    } finally {
      setLoading(false);
    }
  }

  function handleSocialClick(provider) {
    setError("");
    setInfo(`${provider} sign-up is coming soon. Please use the form above.`);
  }

  return (
    <section className="relative min-h-[calc(100vh-61px)] w-full overflow-hidden bg-[#031642] lg:h-[calc(100vh-61px)]">
      {/* Generated stadium + helmet + bat + ball background */}
      <img
        src="/login-stadium-bg.jpg"
        alt="Night cricket stadium"
        className="pointer-events-none absolute inset-0 h-full w-full object-cover object-bottom brightness-115 contrast-105 saturate-115"
      />

      {/* Subtle top-edge scrim only so white headline pops without dimming the stadium */}
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#031642]/35 via-transparent to-transparent" />

      {/* Decorative bottom-right layered wave ribbons */}
      <svg
        viewBox="0 0 480 260"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="pointer-events-none absolute bottom-0 right-0 hidden h-56 w-auto lg:block"
      >
        <path
          d="M120 260C220 215 335 160 480 85V260H120Z"
          fill="#0b3db8"
          fillOpacity="0.65"
        />
        <path
          d="M210 260C300 220 390 175 480 120V260H210Z"
          fill="#1f9bff"
          fillOpacity="0.85"
        />
        <path
          d="M310 260C375 230 430 205 480 175V260H310Z"
          fill="#062266"
        />
      </svg>

      {/* Main two-column layout */}
      <div className="relative z-10 mx-auto grid h-full w-full max-w-[1040px] items-center gap-8 px-4 py-6 sm:px-6 lg:grid-cols-12 lg:gap-8 lg:py-0">
        {/* Left Hero Column */}
        <div className="text-center lg:col-span-7 lg:pb-36 lg:text-left">
          <h1 className="text-4xl font-extrabold italic leading-tight tracking-tight text-white drop-shadow-sm sm:text-5xl lg:text-[3.5rem]">
            Join the Krickbuzz
            <span className="mt-1 block text-[#2cd4ff]">Community</span>
          </h1>

          {/* Subtle cyan underline swoosh */}
          <svg
            viewBox="0 0 260 14"
            fill="none"
            className="mx-auto mt-1 h-3 w-52 sm:w-64 lg:mx-0"
          >
            <path
              d="M2 11C75 3 185 1 258 6"
              stroke="#2cd4ff"
              strokeWidth="3"
              strokeLinecap="round"
            />
          </svg>
        </div>

        {/* Right Floating White Sign Up Card */}
        <div className="mx-auto w-full max-w-md lg:col-span-5">
          <div className="rounded-3xl bg-white p-5 shadow-[0_0_50px_rgba(31,123,255,0.28)] sm:p-6">
            <div className="flex items-center justify-center gap-2">
              <img
                src="/krickbuzz-logo-dark.png"
                alt="Krickbuzz"
                className="h-8 w-auto object-contain"
              />
              <span className="rounded-md bg-[#1f6feb] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">
                Live
              </span>
            </div>

            <h2 className="mt-2.5 text-center text-xl font-extrabold tracking-tight text-slate-900 sm:text-2xl">
              Create an Account
            </h2>
            <p className="mt-0.5 text-center text-xs text-slate-500">
              Join Krikbuzz Live to predict overs and chat with cricket fans.
            </p>

            {error && (
              <div className="mt-4 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-600">
                {error}
              </div>
            )}

            {info && (
              <div className="mt-4 rounded-xl border border-blue-200 bg-blue-50 px-3.5 py-2.5 text-xs font-medium text-[#0b318e]">
                {info}
              </div>
            )}

            <form onSubmit={handleSubmit} className="mt-3.5 space-y-2.5">
              {/* Full Name */}
              <div>
                <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                  <svg
                    className="h-3.5 w-3.5 text-slate-500"
                    viewBox="0 0 24 24"
                    fill="currentColor"
                  >
                    <path d="M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z" />
                  </svg>
                  Full Name
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Enter your full name"
                  required
                  className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm text-slate-900 placeholder-slate-400 transition focus:border-[#0b318e] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0b318e]/15"
                />
              </div>

              {/* Email */}
              <div>
                <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                  <svg
                    className="h-3.5 w-3.5 text-slate-500"
                    viewBox="0 0 24 24"
                    fill="currentColor"
                  >
                    <path d="M20 4H4c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2zm0 4-8 5-8-5V6l8 5 8-5v2z" />
                  </svg>
                  Email
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  required
                  className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm text-slate-900 placeholder-slate-400 transition focus:border-[#0b318e] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0b318e]/15"
                />
              </div>

              {/* Password */}
              <div>
                <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                  <svg
                    className="h-3.5 w-3.5 text-slate-500"
                    viewBox="0 0 24 24"
                    fill="currentColor"
                  >
                    <path d="M18 8h-1V6c0-2.76-2.24-5-5-5S7 3.24 7 6v2H6c-1.1 0-2 .9-2 2v10c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V10c0-1.1-.9-2-2-2zm-6 9c-1.1 0-2-.9-2-2s.9-2 2-2 2 .9 2 2-.9 2-2 2zm3.1-9H8.9V6c0-1.71 1.39-3.1 3.1-3.1s3.1 1.39 3.1 3.1v2z" />
                  </svg>
                  Password
                </label>
                <div className="relative mt-1.5">
                  <input
                    type={showPassword ? "text" : "password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="At least 8 characters"
                    required
                    className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-2.5 pl-3.5 pr-10 text-sm text-slate-900 placeholder-slate-400 transition focus:border-[#0b318e] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0b318e]/15"
                  />
                  <button
                    type="button"
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute inset-y-0 right-0 flex items-center px-3 text-slate-400 transition hover:text-slate-600"
                  >
                    {showPassword ? (
                      <svg
                        className="h-4 w-4"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" />
                        <line x1="1" y1="1" x2="23" y2="23" />
                      </svg>
                    ) : (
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
                    )}
                  </button>
                </div>
              </div>

              {/* Confirm Password */}
              <div>
                <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                  <svg
                    className="h-3.5 w-3.5 text-slate-500"
                    viewBox="0 0 24 24"
                    fill="currentColor"
                  >
                    <path d="M18 8h-1V6c0-2.76-2.24-5-5-5S7 3.24 7 6v2H6c-1.1 0-2 .9-2 2v10c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V10c0-1.1-.9-2-2-2zm-6 9c-1.1 0-2-.9-2-2s.9-2 2-2 2 .9 2 2-.9 2-2 2zm3.1-9H8.9V6c0-1.71 1.39-3.1 3.1-3.1s3.1 1.39 3.1 3.1v2z" />
                  </svg>
                  Confirm Password
                </label>
                <div className="relative mt-1.5">
                  <input
                    type={showConfirmPassword ? "text" : "password"}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter your password"
                    required
                    className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-2.5 pl-3.5 pr-10 text-sm text-slate-900 placeholder-slate-400 transition focus:border-[#0b318e] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0b318e]/15"
                  />
                  <button
                    type="button"
                    aria-label={
                      showConfirmPassword ? "Hide password" : "Show password"
                    }
                    onClick={() => setShowConfirmPassword((prev) => !prev)}
                    className="absolute inset-y-0 right-0 flex items-center px-3 text-slate-400 transition hover:text-slate-600"
                  >
                    {showConfirmPassword ? (
                      <svg
                        className="h-4 w-4"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" />
                        <line x1="1" y1="1" x2="23" y2="23" />
                      </svg>
                    ) : (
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
                    )}
                  </button>
                </div>
              </div>

              {/* Sign Up button */}
              <button
                type="submit"
                disabled={loading}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#0b2a7c] via-[#0b44b8] to-[#0b318e] py-3 text-sm font-semibold text-white shadow-md transition hover:brightness-110 disabled:opacity-50"
              >
                <svg
                  className="h-4 w-4 fill-current"
                  viewBox="0 0 24 24"
                >
                  <path d="M15 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm-9-2V7H4v3H1v2h3v3h2v-3h3v-2H6zm9 4c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z" />
                </svg>
                {loading ? "Creating account..." : "Sign Up"}
              </button>
            </form>

            {/* Divider */}
            <div className="my-3.5 flex items-center gap-3">
              <div className="h-px flex-1 bg-slate-200" />
              <span className="text-xs font-medium text-slate-400">
                or sign up with
              </span>
              <div className="h-px flex-1 bg-slate-200" />
            </div>

            {/* Social sign up buttons */}
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => handleSocialClick("Google")}
                className="flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
              >
                <svg className="h-4 w-4" viewBox="0 0 24 24">
                  <path
                    fill="#EA4335"
                    d="M12 5.04c1.68 0 3.19.58 4.38 1.72l3.29-3.29C17.68 1.62 15.08.5 12 .5 7.36.5 3.35 3.16 1.4 7.04l3.83 2.97C6.13 7.1 8.83 5.04 12 5.04z"
                  />
                  <path
                    fill="#4285F4"
                    d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58l3.7 2.87c2.16-1.99 3.72-4.92 3.72-8.69z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.23 14.99c-.24-.71-.38-1.47-.38-2.25s.14-1.54.38-2.25L1.4 7.52C.51 9.29 0 11.29 0 13.4s.51 4.11 1.4 5.88l3.83-4.29z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 23.5c3.24 0 5.95-1.07 7.93-2.91l-3.7-2.87c-1.07.72-2.44 1.15-4.23 1.15-3.17 0-5.87-2.06-6.77-4.97L1.4 16.87C3.35 20.75 7.36 23.5 12 23.5z"
                  />
                </svg>
                Google
              </button>

              <button
                type="button"
                onClick={() => handleSocialClick("GitHub")}
                className="flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
              >
                <svg className="h-4 w-4 fill-slate-900" viewBox="0 0 24 24">
                  <path d="M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12" />
                </svg>
                GitHub
              </button>
            </div>

            <p className="mt-3.5 text-center text-xs text-slate-500">
              Already have an account?{" "}
              <Link
                to="/login"
                className="font-bold text-[#0b44b8] hover:underline"
              >
                Login
              </Link>
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}

export default Signup;
