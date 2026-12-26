import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { fetchAllMatches } from "../services/match.service.js";
import { getApiErrorMessage } from "../services/api.js";
import MatchCard from "../components/MatchCard.jsx";
import Loader from "../components/Loader.jsx";

function Home() {
  const [matches, setMatches] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    async function loadMatches() {
      try {
        const list = await fetchAllMatches();
        setMatches(list);
      } catch (err) {
        setError(getApiErrorMessage(err, "Failed to load matches."));
      } finally {
        setLoading(false);
      }
    }

    loadMatches();
  }, []);

  const liveMatches = matches.filter((m) => m.status === "live");
  const upcomingMatches = matches.filter((m) => m.status === "scheduled");
  const completedMatches = matches.filter((m) => m.status === "completed");

  return (
    <div className="bg-white">
      {/* Full-width Hero Banner (top half of page) */}
      <section className="relative overflow-hidden bg-[#031642]">
        {/* Generated batsman + night stadium banner */}
        <img
          src="/hero-batsman-bg.jpg"
          alt="Cricket batsman hitting a shot in a floodlit stadium"
          className="pointer-events-none absolute inset-0 h-full w-full object-cover object-right brightness-125 contrast-105 saturate-125 md:object-center"
        />

        {/* Light navy gradient only behind the left headline — keeps batsman & stadium vivid and bright */}
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#031642]/75 via-[#041f5c]/25 to-transparent" />

        <div className="relative z-10 mx-auto w-full max-w-[1040px] px-4 pb-6 pt-6 sm:px-6 lg:pb-7 lg:pt-8">
          <div className="max-w-md">
            {/* Live badge pill */}
            <span className="inline-flex items-center gap-2 rounded-full border border-[#1f7bff]/50 bg-[#07266e]/75 px-3 py-0.5 text-xs font-semibold text-white backdrop-blur-sm">
              <span className="h-2 w-2 animate-pulse rounded-full bg-red-500" />
              Real-Time Cricket Match Centre
            </span>

            {/* Live Match Card between badge and CTA buttons */}
            {liveMatches.length > 0 && (
              <div className="mt-4">
                <MatchCard match={liveMatches[0]} />
              </div>
            )}

            {/* CTA Buttons */}
            <div className="mt-4 flex flex-wrap gap-3">
              <Link
                to="/matches/demo"
                className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-[#0d6efd] to-[#1f9bff] px-5 py-2.5 text-sm font-semibold text-white shadow-[0_0_24px_rgba(31,155,255,0.45)] transition hover:brightness-110"
              >
                <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-white text-[#0d6efd]">
                  <svg className="ml-0.5 h-2.5 w-2.5 fill-current" viewBox="0 0 16 16">
                    <path d="M4 2.5l9 5.5-9 5.5V2.5z" />
                  </svg>
                </span>
                Explore Live Match
                <span>→</span>
              </Link>

              <Link
                to="/predictions/demo"
                className="inline-flex items-center gap-2 rounded-full border border-white/50 bg-[#041d58]/50 px-5 py-2.5 text-sm font-semibold text-white backdrop-blur-sm transition hover:border-white hover:bg-white/15"
              >
                <svg className="h-4 w-4 fill-current text-white" viewBox="0 0 24 24">
                  <path d="M4 20h3v-8H4v8zm6 0h3V4h-3v16zm6 0h3v-11h-3v11z" />
                </svg>
                Over Predictions
                <span>→</span>
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Bottom Half: Live & Upcoming Score Cards */}
      <div className="mx-auto w-full max-w-[1040px] px-4 py-6 sm:px-6">
        {loading && <Loader message="Loading matches..." />}

        {!loading && error && (
          <div className="rounded-2xl border border-red-200 bg-red-50 p-5 text-center text-sm text-red-600">
            {error}
          </div>
        )}

        {!loading && !error && matches.length === 0 && (
          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-8 text-center text-sm text-slate-600">
            No matches are available right now. Start the backend server to
            create the demo match.
          </div>
        )}

        {!loading && !error && matches.length > 0 && (
          <>
            <section>
              <div className="flex flex-wrap items-end justify-between gap-2 border-b border-slate-200 pb-3">
                <div>
                  <div className="inline-flex items-center gap-2">
                    <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-red-500" />
                    <h2 className="text-2xl font-extrabold tracking-tight text-slate-900">
                      Live Matches
                    </h2>
                  </div>
                  <p className="mt-0.5 text-sm text-slate-500">
                    Click any match card to open live ball-by-ball commentary
                    and analytics.
                  </p>
                </div>
                <span className="rounded-full bg-[#0b318e]/10 px-3 py-1 text-xs font-bold text-[#0b318e]">
                  {liveMatches.length} Live Now
                </span>
              </div>

              {liveMatches.length === 0 ? (
                <p className="mt-4 text-sm text-slate-500">
                  No matches are currently live.
                </p>
              ) : (
                <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                  {liveMatches.map((match) => (
                    <MatchCard key={match.matchId} match={match} />
                  ))}
                </div>
              )}
            </section>

            {upcomingMatches.length > 0 && (
              <section className="mt-12">
                <h2 className="border-b border-slate-200 pb-3 text-xl font-bold text-slate-900">
                  Upcoming Matches
                </h2>
                <div className="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                  {upcomingMatches.map((match) => (
                    <MatchCard key={match.matchId} match={match} />
                  ))}
                </div>
              </section>
            )}

            {completedMatches.length > 0 && (
              <section className="mt-12">
                <h2 className="border-b border-slate-200 pb-3 text-xl font-bold text-slate-900">
                  Completed Matches
                </h2>
                <div className="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                  {completedMatches.map((match) => (
                    <MatchCard key={match.matchId} match={match} />
                  ))}
                </div>
              </section>
            )}
          </>
        )}
      </div>
    </div>
  );
}

export default Home;
