import { useState } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";
import InstallPwaButton from "./InstallPwaButton.jsx";

function Navbar() {
  const { user, isAuthenticated, isAdmin, logout } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const navigate = useNavigate();

  function handleLogout() {
    logout();
    setMenuOpen(false);
    navigate("/login");
  }

  function linkClass({ isActive }) {
    return isActive
      ? "text-white font-semibold underline decoration-sky-300 decoration-2 underline-offset-4"
      : "text-blue-100 hover:text-white transition";
  }

  return (
    <header className="sticky top-0 z-50 border-b border-[#09246c] bg-gradient-to-b from-[#0b2a7c] via-[#0b318e] to-[#0c389f] shadow-md">
      <div className="mx-auto flex w-full max-w-[1040px] items-center justify-between px-4 py-3 sm:px-6">
        <Link
          to="/"
          className="flex items-center gap-2 text-lg font-bold tracking-tight text-white"
          onClick={() => setMenuOpen(false)}
          aria-label="Krickbuzz Live Home"
        >
          <img
            src="/krickbuzz-logo.png"
            alt="Krickbuzz"
            className="h-9 w-auto object-contain"
          />
          <span className="rounded-md bg-white/15 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-sky-100">
            Live
          </span>
        </Link>

        {/* Desktop navigation */}
        <nav className="hidden items-center gap-6 text-sm md:flex">
          <NavLink to="/" end className={linkClass}>
            Home
          </NavLink>
          <NavLink to="/matches/demo" className={linkClass}>
            Live Match
          </NavLink>
          <NavLink to="/predictions/demo" className={linkClass}>
            Predictions
          </NavLink>
          <NavLink to="/chat/demo" className={linkClass}>
            Fan Chat
          </NavLink>
          <NavLink to="/ask-match/demo" className={linkClass}>
            Ask Match
          </NavLink>
          {isAdmin && (
            <NavLink to="/admin" className={linkClass}>
              Admin
            </NavLink>
          )}
        </nav>

        {/* Desktop auth buttons */}
        <div className="hidden items-center gap-3 md:flex">
          <InstallPwaButton />
          {isAuthenticated ? (
            <>
              <span className="rounded-full bg-white/15 px-3 py-1 text-xs font-medium text-white">
                {user.name}
                {isAdmin ? " (Admin)" : ""}
              </span>
              <button
                type="button"
                onClick={handleLogout}
                className="rounded-lg border border-white/30 px-3 py-1.5 text-sm text-white transition hover:bg-white/15"
              >
                Logout
              </button>
            </>
          ) : (
            <>
              <Link
                to="/login"
                className="rounded-lg px-3 py-1.5 text-sm font-medium text-white transition hover:bg-white/15"
              >
                Login
              </Link>
              <Link
                to="/signup"
                className="rounded-lg bg-white px-3.5 py-1.5 text-sm font-semibold text-[#0b318e] transition hover:bg-blue-50"
              >
                Sign Up
              </Link>
            </>
          )}
        </div>

        {/* Mobile menu button */}
        <button
          type="button"
          aria-label="Toggle navigation menu"
          aria-expanded={menuOpen}
          onClick={() => setMenuOpen(!menuOpen)}
          className="rounded-lg border border-white/30 px-3 py-1.5 text-sm text-white md:hidden"
        >
          {menuOpen ? "Close" : "Menu"}
        </button>
      </div>

      {/* Mobile dropdown */}
      {menuOpen && (
        <div className="border-t border-white/15 bg-[#0b2a7c] px-4 py-4 md:hidden">
          <div className="flex flex-col gap-3 text-sm">
            <NavLink to="/" end className={linkClass} onClick={() => setMenuOpen(false)}>
              Home
            </NavLink>
            <NavLink to="/matches/demo" className={linkClass} onClick={() => setMenuOpen(false)}>
              Live Match
            </NavLink>
            <NavLink to="/predictions/demo" className={linkClass} onClick={() => setMenuOpen(false)}>
              Predictions
            </NavLink>
            <NavLink to="/chat/demo" className={linkClass} onClick={() => setMenuOpen(false)}>
              Fan Chat
            </NavLink>
            <NavLink to="/ask-match/demo" className={linkClass} onClick={() => setMenuOpen(false)}>
              Ask Match
            </NavLink>
            {isAdmin && (
              <NavLink to="/admin" className={linkClass} onClick={() => setMenuOpen(false)}>
                Admin
              </NavLink>
            )}

            <div className="mt-2 border-t border-white/15 pt-3">
              {isAuthenticated ? (
                <div className="flex items-center justify-between">
                  <span className="text-white">{user.name}</span>
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="rounded-lg border border-white/30 px-3 py-1.5 text-sm text-white"
                  >
                    Logout
                  </button>
                </div>
              ) : (
                <div className="flex gap-3">
                  <Link
                    to="/login"
                    onClick={() => setMenuOpen(false)}
                    className="flex-1 rounded-lg border border-white/30 py-2 text-center text-white"
                  >
                    Login
                  </Link>
                  <Link
                    to="/signup"
                    onClick={() => setMenuOpen(false)}
                    className="flex-1 rounded-lg bg-white py-2 text-center font-semibold text-[#0b318e]"
                  >
                    Sign Up
                  </Link>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </header>
  );
}

export default Navbar;
