<div align="center">
  <img src="Frontend/public/krickbuzz-logo-dark.png" alt="Krickbuzz Live Logo" width="240" />
  <br />
  <br />
  <img src="Frontend/public/krickbuzz-banner.jpg" alt="Krickbuzz Live Banner" width="100%" />

  <h1>Krickbuzz Live — Real-Time Cricket Match Centre</h1>

  <p>
    A full-stack real-time cricket platform featuring ball-by-ball live scores, interactive scorecards, playing XI squads with country flags, AI-powered commentary &amp; match Q&amp;A, over predictions with leaderboards, and live fan chat.
  </p>

  <p>
    <img src="https://img.shields.io/badge/Frontend-React%2019%20%7C%20Vite%20%7C%20Tailwind%20CSS-0b318e?style=flat-square" alt="Frontend Stack" />
    <img src="https://img.shields.io/badge/Backend-Node.js%20%7C%20Express%205%20%7C%20Socket.IO-1f7bff?style=flat-square" alt="Backend Stack" />
    <img src="https://img.shields.io/badge/Database-MongoDB%20%7C%20Redis%20%7C%20BullMQ-006A4E?style=flat-square" alt="Database Stack" />
  </p>
</div>

---

## Features

- **Live Match Centre (`Live` | `Scorecard` | `Squads`)**:
  - **Live**: Real-time scoreboard, current batter/bowler, ball-by-ball timeline, and AI commentary synced via Socket.IO with automatic reconnection replay (`resume_match`).
  - **Scorecard**: Innings-by-innings batting table (`R`, `B`, `4s`, `6s`, `SR`), bowling figures (`O`, `R`, `W`, `WD`, `NB`, `ECO`), extras, did-not-bat list, and fall of wickets.
  - **Squads**: Side-by-side Playing XI with country flags, captain/wicketkeeper badges (`C`, `WK`), player roles, and circular player avatars with automatic silhouette fallbacks.
- **AI Commentary & Match Insights**:
  - Automated ball-by-ball commentary and end-of-innings highlight summaries powered by Gemini (`Backend/src/modules/ai`).
  - **Ask the Match**: Conversational Q&A grounded in verified match statistics.
- **Over Predictions & Leaderboard**:
  - Users can submit predictions for upcoming overs before lock-in, earn points upon automated evaluation, and compete on match leaderboards.
- **Real-Time Fan Chat**:
  - Match-scoped live chat rooms with rate limiting and moderation.
- **Authentication & Admin**:
  - JWT-based signup, login, forgot/reset password, and role-protected routes.

---

## Tech Stack

| Layer | Technologies |
| --- | --- |
| **Frontend** | React 19, React Router 7, Vite 6, Tailwind CSS v4, Axios, Socket.IO Client |
| **Backend** | Node.js (ESM), Express 5, Socket.IO, Zod, JSON Web Tokens, bcryptjs |
| **Data & Queues** | MongoDB (Mongoose), Redis (ioredis), BullMQ |
| **AI** | Google Gemini API (commentary, innings summaries, Ask the Match) |

---

## Project Structure

```text
Krickbuzz/
├── Backend/
│   ├── src/
│   │   ├── config/          # Environment, MongoDB, and Redis configuration
│   │   ├── modules/         # Feature modules: ai, auth, ball, chat, leaderboard, match, prediction, scoreboard
│   │   ├── socket/          # Socket.IO server, auth, chat/match handlers, replay service
│   │   ├── workers/         # Demo match simulator, delivery generator, innings & commentary workers
│   │   ├── app.js           # Express app and route wiring
│   │   └── server.js        # HTTP + Socket.IO server bootstrap
│   ├── tests/               # Backend test suite
│   └── .env.example
└── Frontend/
    ├── public/              # Logo, banner, backgrounds, and static assets
    ├── src/
    │   ├── components/      # Scoreboard, ScorecardView, SquadsView, TeamFlag, PlayerAvatar, etc.
    │   ├── context/         # AuthContext and SocketContext
    │   ├── pages/           # Home, LiveMatch, Predictions, FanChat, AskMatch, Auth, AdminDashboard
    │   ├── services/        # Axios API and feature service modules
    │   └── App.jsx
    └── .env.example
```

---

## Getting Started

### 1. Prerequisites

- **Node.js** (v18+ recommended)
- **MongoDB** connection string
- **Redis** instance (optional for basic local runs, recommended for BullMQ commentary queues and Socket.IO pub/sub)

### 2. Backend Setup

```bash
cd Backend
npm install
cp .env.example .env
```

Update `Backend/.env` with your values:

```env
PORT=5000
NODE_ENV=development
CLIENT_URL=http://localhost:5173
MONGO_URI=your_mongodb_connection_string
REDIS_URL=your_redis_connection_string
JWT_SECRET=your_secret_key
GEMINI_API_KEY=your_gemini_api_key
GEMINI_MODEL=gemini-3.1-flash-lite
```

Start the backend server:

```bash
npm run dev
```

### 3. Frontend Setup

```bash
cd Frontend
npm install
cp .env.example .env
```

Update `Frontend/.env` if your backend runs on a different host/port:

```env
VITE_API_URL=http://localhost:5000/api
VITE_SOCKET_URL=http://localhost:5000
```

Start the frontend development server:

```bash
npm run dev
```

Open `http://localhost:5173` in your browser.

---

## Core API Endpoints

- `GET /api/health` — Server health check
- `POST /api/auth/signup`, `POST /api/auth/login` — User authentication
- `GET /api/matches` — List all matches
- `GET /api/matches/:matchId` — Match details and innings summaries
- `GET /api/matches/:matchId/score` — Current scoreboard
- `GET /api/matches/:matchId/scorecard` — Full batting, bowling, and fall-of-wickets scorecard
- `GET /api/matches/:matchId/squads` — Playing XI squads for both teams
- `GET /api/matches/:matchId/balls` — Ball-by-ball deliveries
- `GET /api/predictions/:matchId`, `GET /api/leaderboard/:matchId` — Over predictions and rankings
- `GET /api/chat/:matchId` — Fan chat history
- `POST /api/ai/ask-match/:matchId` — Ask the Match AI Q&A
