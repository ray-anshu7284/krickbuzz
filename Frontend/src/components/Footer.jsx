import { Link } from "react-router-dom";

function Footer() {
  return (
    <footer className="relative mt-16 overflow-hidden bg-[#031642] text-slate-300">
      {/* Layered curved wave transition from page background */}
      <div className="pointer-events-none relative -mt-px w-full overflow-hidden bg-[#f8fafc] leading-none">
        <svg
          viewBox="0 0 1440 110"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          preserveAspectRatio="none"
          className="block h-14 w-full sm:h-20"
        >
          {/* Bright sky-blue accent wave */}
          <path
            d="M0 0C170 46 375 76 620 76C885 76 1165 40 1440 4V110H0V0Z"
            fill="#1f7bff"
          />
          {/* Deep navy wave matching the footer body */}
          <path
            d="M0 30C210 74 470 92 760 80C1050 68 1265 42 1440 10V110H0V30Z"
            fill="#031642"
          />
        </svg>
      </div>

      {/* Main footer content */}
      <div className="relative z-10 mx-auto w-full max-w-[1040px] px-4 pb-8 pt-6 sm:px-6">
        <div className="grid gap-10 md:grid-cols-12 md:items-start">
          {/* Column 1: Brand & socials */}
          <div className="md:col-span-5 lg:col-span-4">
            <Link to="/" className="inline-flex items-center gap-2.5">
              <img
                src="/krickbuzz-logo.png"
                alt="Krickbuzz"
                className="h-9 w-auto object-contain"
              />
              <span className="rounded-md bg-[#1f6feb] px-2 py-0.5 text-[11px] font-bold uppercase tracking-wider text-white">
                Live
              </span>
            </Link>

            <p className="mt-4 max-w-xs text-sm leading-relaxed text-slate-300/90">
              Your real-time cricket companion for live scores, AI insights,
              match predictions, and a vibrant fan community.
            </p>

            {/* Social icons */}
            <div className="mt-5 flex items-center gap-2.5">
              <a
                href="#youtube"
                aria-label="YouTube"
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-white/10 text-white transition hover:bg-[#1f7bff]"
              >
                <svg className="h-4 w-4 fill-current" viewBox="0 0 24 24">
                  <path d="M23.5 6.2a3 3 0 0 0-2.1-2.1C19.5 3.5 12 3.5 12 3.5s-7.5 0-9.4.6A3 3 0 0 0 .5 6.2 31.3 31.3 0 0 0 0 12a31.3 31.3 0 0 0 .5 5.8 3 3 0 0 0 2.1 2.1c1.9.6 9.4.6 9.4.6s7.5 0 9.4-.6a3 3 0 0 0 2.1-2.1c.5-1.9.5-5.8.5-5.8s0-3.9-.5-5.8ZM9.6 15.6V8.4l6.3 3.6-6.3 3.6Z" />
                </svg>
              </a>

              <a
                href="#x"
                aria-label="X"
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-white/10 text-white transition hover:bg-[#1f7bff]"
              >
                <svg className="h-3.5 w-3.5 fill-current" viewBox="0 0 24 24">
                  <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231 5.45-6.231Zm-1.161 17.52h1.833L7.084 4.126H5.117L17.083 19.77Z" />
                </svg>
              </a>

              <a
                href="#instagram"
                aria-label="Instagram"
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-white/10 text-white transition hover:bg-[#1f7bff]"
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
                  <rect x="2" y="2" width="20" height="20" rx="5" ry="5" />
                  <circle cx="12" cy="12" r="4" />
                  <circle cx="17.5" cy="6.5" r="0.7" fill="currentColor" />
                </svg>
              </a>

              <a
                href="#discord"
                aria-label="Discord"
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-white/10 text-white transition hover:bg-[#1f7bff]"
              >
                <svg className="h-4 w-4 fill-current" viewBox="0 0 24 24">
                  <path d="M20.317 4.37a19.8 19.8 0 0 0-4.885-1.515.074.074 0 0 0-.079.037c-.21.375-.444.864-.608 1.25a18.27 18.27 0 0 0-5.487 0 12.64 12.64 0 0 0-.617-1.25.077.077 0 0 0-.079-.037A19.736 19.736 0 0 0 3.677 4.37a.07.07 0 0 0-.032.027C.533 9.046-.32 13.58.099 18.057a.082.082 0 0 0 .031.057 19.9 19.9 0 0 0 5.993 3.03.078.078 0 0 0 .084-.028c.462-.63.874-1.295 1.226-1.994a.076.076 0 0 0-.041-.106 13.107 13.107 0 0 1-1.872-.892.077.077 0 0 1-.008-.128 10.2 10.2 0 0 0 .372-.292.074.074 0 0 1 .077-.01c3.928 1.793 8.18 1.793 12.062 0a.074.074 0 0 1 .078.01c.12.098.246.198.373.292a.077.077 0 0 1-.006.127 12.299 12.299 0 0 1-1.873.892.077.077 0 0 0-.041.107c.36.698.772 1.362 1.225 1.993a.076.076 0 0 0 .084.028 19.839 19.839 0 0 0 6.002-3.03.077.077 0 0 0 .032-.054c.5-5.177-.838-9.674-3.549-13.66a.061.061 0 0 0-.031-.028ZM8.02 15.33c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.956-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.956 2.418-2.157 2.418Zm7.975 0c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.955-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.946 2.418-2.157 2.418Z" />
                </svg>
              </a>

              <a
                href="#github"
                aria-label="GitHub"
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-white/10 text-white transition hover:bg-[#1f7bff]"
              >
                <svg className="h-4 w-4 fill-current" viewBox="0 0 24 24">
                  <path d="M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12" />
                </svg>
              </a>
            </div>
          </div>

          {/* Column 2: Quick Links */}
          <div className="md:col-span-3 lg:col-span-2 lg:col-start-6">
            <h3 className="text-sm font-bold text-white">Quick Links</h3>
            <ul className="mt-4 space-y-2.5 text-sm text-slate-300/90">
              <li>
                <Link to="/" className="transition hover:text-white">
                  Home
                </Link>
              </li>
              <li>
                <Link to="/matches/demo" className="transition hover:text-white">
                  Live Match
                </Link>
              </li>
              <li>
                <Link to="/predictions/demo" className="transition hover:text-white">
                  Predictions
                </Link>
              </li>
              <li>
                <Link to="/chat/demo" className="transition hover:text-white">
                  Fan Chat
                </Link>
              </li>
              <li>
                <Link to="/ask-match/demo" className="transition hover:text-white">
                  Ask Match
                </Link>
              </li>
            </ul>
          </div>

          {/* Column 3: Resources */}
          <div className="md:col-span-3 lg:col-span-2">
            <h3 className="text-sm font-bold text-white">Resources</h3>
            <ul className="mt-4 space-y-2.5 text-sm text-slate-300/90">
              <li>
                <Link to="/" className="transition hover:text-white">
                  About Us
                </Link>
              </li>
              <li>
                <Link to="/matches/demo" className="transition hover:text-white">
                  Match Highlights
                </Link>
              </li>
              <li>
                <Link to="/ask-match/demo" className="transition hover:text-white">
                  Help &amp; Support
                </Link>
              </li>
              <li>
                <a href="#privacy" className="transition hover:text-white">
                  Privacy Policy
                </a>
              </li>
              <li>
                <a href="#terms" className="transition hover:text-white">
                  Terms of Service
                </a>
              </li>
            </ul>
          </div>
        </div>

        {/* Bottom bar */}
        <div className="mt-10 flex flex-col items-center justify-between gap-3 pt-5 text-xs text-slate-300/80 sm:flex-row">
          <p>&copy; {new Date().getFullYear()} Krickbuzz. All rights reserved.</p>
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-emerald-400" />
              Live Cricket
            </span>
            <span className="text-white/30">|</span>
            <span>
              Made with <span className="text-rose-400">&#10084;</span> for Cricket Fans
            </span>
          </div>
        </div>
      </div>

      {/* Decorative cricket batsman silhouette on the bottom-left */}
      <img
        src="/footer-batsman.png"
        alt=""
        aria-hidden="true"
        className="pointer-events-none absolute bottom-12 left-4 z-0 hidden h-36 w-auto select-none opacity-45 md:block lg:left-8 lg:h-40 xl:left-14 xl:h-44"
      />

      {/* Decorative cricket stumps & ball illustration on the bottom-right */}
      <img
        src="/footer-stumps.png"
        alt="Cricket stumps and ball"
        className="pointer-events-none absolute bottom-12 right-4 z-0 hidden h-36 w-auto select-none opacity-85 md:block lg:right-10 lg:h-40 xl:right-16 xl:h-44"
      />
    </footer>
  );
}

export default Footer;
