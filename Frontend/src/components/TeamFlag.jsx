const TEAM_SHORT_CODES = {
  India: "IND",
  "Sri Lanka": "SL",
  Australia: "AUS",
  England: "ENG",
  Pakistan: "PAK",
  "New Zealand": "NZ",
  "South Africa": "SA",
  Bangladesh: "BAN",
  Afghanistan: "AFG",
  "West Indies": "WI",
  Ireland: "IRE",
  Zimbabwe: "ZIM",
  Netherlands: "NED",
  Scotland: "SCO",
  USA: "USA",
  "United States": "USA",
};

function getTeamShortCode(teamName) {
  if (!teamName) return "TM";
  if (TEAM_SHORT_CODES[teamName]) return TEAM_SHORT_CODES[teamName];
  return teamName.slice(0, 3).toUpperCase();
}

function TeamFlag({ teamName, className = "h-5 w-7" }) {
  const code = getTeamShortCode(teamName);
  const baseClass = `${className} shrink-0 rounded-[3px] border border-slate-200 shadow-xs`;

  if (code === "IND") {
    return (
      <svg viewBox="0 0 36 24" className={baseClass} aria-label="India flag">
        <rect width="36" height="8" y="0" fill="#FF9933" />
        <rect width="36" height="8" y="8" fill="#FFFFFF" />
        <rect width="36" height="8" y="16" fill="#138808" />
        <circle cx="18" cy="12" r="3" fill="none" stroke="#000080" strokeWidth="0.9" />
        <circle cx="18" cy="12" r="0.7" fill="#000080" />
      </svg>
    );
  }

  if (code === "SL") {
    return (
      <svg viewBox="0 0 36 24" className={baseClass} aria-label="Sri Lanka flag">
        <rect width="36" height="24" fill="#FFBE29" />
        <rect x="2" y="2" width="5" height="20" fill="#00534E" />
        <rect x="7" y="2" width="5" height="20" fill="#EB7400" />
        <rect x="14" y="2" width="20" height="20" fill="#8D153A" />
        <circle cx="24" cy="12" r="4.2" fill="#FFBE29" />
        <path d="M22 13.5 L24 8.5 L26 13.5 Z" fill="#8D153A" />
      </svg>
    );
  }

  if (code === "AUS") {
    return (
      <svg viewBox="0 0 36 24" className={baseClass} aria-label="Australia flag">
        <rect width="36" height="24" fill="#00008B" />
        <rect width="16" height="10" fill="#012169" />
        <path d="M0 0 L16 10 M16 0 L0 10" stroke="#FFF" strokeWidth="1.5" />
        <path d="M8 0 V10 M0 5 H16" stroke="#C8102E" strokeWidth="2" />
        <circle cx="27" cy="7" r="1.2" fill="#FFF" />
        <circle cx="24" cy="13" r="1.2" fill="#FFF" />
        <circle cx="30" cy="12" r="1.2" fill="#FFF" />
        <circle cx="27" cy="18" r="1.2" fill="#FFF" />
        <circle cx="8" cy="17" r="2" fill="#FFF" />
      </svg>
    );
  }

  if (code === "NZ") {
    return (
      <svg viewBox="0 0 36 24" className={baseClass} aria-label="New Zealand flag">
        <rect width="36" height="24" fill="#00247D" />
        <rect width="16" height="10" fill="#012169" />
        <path d="M0 0 L16 10 M16 0 L0 10" stroke="#FFF" strokeWidth="1.5" />
        <path d="M8 0 V10 M0 5 H16" stroke="#CC142B" strokeWidth="2" />
        <circle cx="27" cy="6" r="1.2" fill="#CC142B" stroke="#FFF" strokeWidth="0.5" />
        <circle cx="24" cy="11.5" r="1.2" fill="#CC142B" stroke="#FFF" strokeWidth="0.5" />
        <circle cx="30" cy="11" r="1.2" fill="#CC142B" stroke="#FFF" strokeWidth="0.5" />
        <circle cx="27" cy="17.5" r="1.3" fill="#CC142B" stroke="#FFF" strokeWidth="0.5" />
      </svg>
    );
  }

  if (code === "SA") {
    return (
      <svg viewBox="0 0 36 24" className={baseClass} aria-label="South Africa flag">
        <rect width="36" height="12" y="0" fill="#E03C31" />
        <rect width="36" height="12" y="12" fill="#001489" />
        <path d="M0 0 L16 12 L0 24 Z" fill="#000000" />
        <path d="M0 2 L14 12 L0 22" fill="none" stroke="#FFB81C" strokeWidth="2" />
        <path d="M0 0 L16 12 L36 12" fill="none" stroke="#FFFFFF" strokeWidth="5.5" />
        <path d="M0 24 L16 12 L36 12" fill="none" stroke="#FFFFFF" strokeWidth="5.5" />
        <path d="M0 0 L16 12 L36 12 M0 24 L16 12" fill="none" stroke="#007749" strokeWidth="3.5" />
      </svg>
    );
  }

  if (code === "ENG") {
    return (
      <svg viewBox="0 0 36 24" className={baseClass} aria-label="England flag">
        <rect width="36" height="24" fill="#FFFFFF" />
        <rect x="15" y="0" width="6" height="24" fill="#CE1124" />
        <rect x="0" y="9" width="36" height="6" fill="#CE1124" />
      </svg>
    );
  }

  if (code === "PAK") {
    return (
      <svg viewBox="0 0 36 24" className={baseClass} aria-label="Pakistan flag">
        <rect width="36" height="24" fill="#01411C" />
        <rect width="9" height="24" fill="#FFFFFF" />
        <circle cx="23" cy="12" r="5" fill="#FFFFFF" />
        <circle cx="24.5" cy="11" r="4.2" fill="#01411C" />
      </svg>
    );
  }

  if (code === "BAN") {
    return (
      <svg viewBox="0 0 36 24" className={baseClass} aria-label="Bangladesh flag">
        <rect width="36" height="24" fill="#006A4E" />
        <circle cx="16" cy="12" r="6" fill="#F42A41" />
      </svg>
    );
  }

  if (code === "AFG") {
    return (
      <svg viewBox="0 0 36 24" className={baseClass} aria-label="Afghanistan flag">
        <rect width="12" height="24" x="0" fill="#000000" />
        <rect width="12" height="24" x="12" fill="#D32011" />
        <rect width="12" height="24" x="24" fill="#007A36" />
        <circle cx="18" cy="12" r="3.5" fill="none" stroke="#FFFFFF" strokeWidth="1" />
      </svg>
    );
  }

  if (code === "WI") {
    return (
      <svg viewBox="0 0 36 24" className={baseClass} aria-label="West Indies flag">
        <rect width="36" height="24" fill="#7B0041" />
        <circle cx="18" cy="12" r="5.5" fill="#F2A900" />
        <rect x="17" y="7.5" width="2" height="9" fill="#7B0041" />
      </svg>
    );
  }

  if (code === "IRE") {
    return (
      <svg viewBox="0 0 36 24" className={baseClass} aria-label="Ireland flag">
        <rect width="12" height="24" x="0" fill="#169B62" />
        <rect width="12" height="24" x="12" fill="#FFFFFF" />
        <rect width="12" height="24" x="24" fill="#FF883E" />
      </svg>
    );
  }

  if (code === "ZIM") {
    return (
      <svg viewBox="0 0 36 24" className={baseClass} aria-label="Zimbabwe flag">
        <rect width="36" height="3.4" y="0" fill="#006400" />
        <rect width="36" height="3.4" y="3.4" fill="#FFD200" />
        <rect width="36" height="3.4" y="6.8" fill="#D40000" />
        <rect width="36" height="3.6" y="10.2" fill="#000000" />
        <rect width="36" height="3.4" y="13.8" fill="#D40000" />
        <rect width="36" height="3.4" y="17.2" fill="#FFD200" />
        <rect width="36" height="3.4" y="20.6" fill="#006400" />
        <path d="M0 0 L13 12 L0 24 Z" fill="#FFFFFF" stroke="#000000" strokeWidth="1" />
        <circle cx="4.5" cy="12" r="2" fill="#D40000" />
      </svg>
    );
  }

  if (code === "NED") {
    return (
      <svg viewBox="0 0 36 24" className={baseClass} aria-label="Netherlands flag">
        <rect width="36" height="8" y="0" fill="#AE1C28" />
        <rect width="36" height="8" y="8" fill="#FFFFFF" />
        <rect width="36" height="8" y="16" fill="#21468B" />
      </svg>
    );
  }

  if (code === "SCO") {
    return (
      <svg viewBox="0 0 36 24" className={baseClass} aria-label="Scotland flag">
        <rect width="36" height="24" fill="#005EB8" />
        <path d="M0 0 L36 24 M36 0 L0 24" stroke="#FFFFFF" strokeWidth="4" />
      </svg>
    );
  }

  if (code === "USA") {
    return (
      <svg viewBox="0 0 36 24" className={baseClass} aria-label="USA flag">
        <rect width="36" height="24" fill="#FFFFFF" />
        <rect width="36" height="3" y="0" fill="#B22234" />
        <rect width="36" height="3" y="6" fill="#B22234" />
        <rect width="36" height="3" y="12" fill="#B22234" />
        <rect width="36" height="3" y="18" fill="#B22234" />
        <rect width="16" height="12" fill="#3C3B6E" />
      </svg>
    );
  }

  return (
    <span
      className={`${className} inline-flex shrink-0 items-center justify-center rounded-[3px] border border-slate-300 bg-slate-100 text-[10px] font-bold text-slate-700`}
    >
      {code}
    </span>
  );
}

export { TeamFlag, getTeamShortCode };
