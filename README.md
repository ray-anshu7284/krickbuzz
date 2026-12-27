<div align="center">
  <img src="Frontend/public/krickbuzz-logo-dark.png" alt="Krickbuzz Live Logo" width="240" />
  <br />
  <br />
  <img src="Frontend/public/krickbuzz-banner.jpg" alt="Krickbuzz Live Banner" width="100%" />

  <h1>Krickbuzz Live — Real-Time Cricket Match Centre</h1>

  <p>
    A full-stack real-time cricket platform featuring ball-by-ball live scores, interactive scorecards, playing XI squads with country flags, AI commentary &amp; voice "Ask the Match", over predictions with leaderboards, live fan chat, wicket push notifications, offline PWA scorecard support, admin simulator control, and email OTP password reset.
  </p>

  <p>
    <img src="https://img.shields.io/badge/Frontend-React%2019%20%7C%20Vite%20%7C%20Tailwind%20CSS-0b318e?style=flat-square" alt="Frontend Stack" />
    <img src="https://img.shields.io/badge/Backend-Node.js%20%7C%20Express%205%20%7C%20Socket.IO-1f7bff?style=flat-square" alt="Backend Stack" />
    <img src="https://img.shields.io/badge/Database-MongoDB%20%7C%20Redis%20%7C%20BullMQ-006A4E?style=flat-square" alt="Database Stack" />
  </p>
</div>

---

## Feature Status

| Requirement | Feature | Status |
| --- | --- | --- |
| **M1** | Auth & Roles (`user` / `admin` JWT + server RBAC) | Implemented |
| **M2** | Live Feed (10 overs/innings, `seq` persistence, legal-ball overs, CRR) | Implemented |
| **M3** | Realtime (`Socket.IO` + `/ws`, `resume_match` replay buffer) | Implemented |
| **M4** | Over Predictions (`0-5`, `6-10`, `11+`, lock on ball 1, `10`/`3`/`0` scoring, leaderboard) | Implemented |
| **M5** | Fan Chat (realtime per match, `5 msg / 10s` rate limit, AI moderation `HTTP 422`) | Implemented |
| **M6** | AI Ball Commentary (BullMQ + Gemini + fallback) & Grounded "Ask the Match" | Implemented |
| **M7** | Responsive UI, loading/empty/error states, accessibility basics | Implemented |
| **G1** | Redis Pub/Sub multi-instance fan-out + `simulator:lock:demo` | Implemented |
| **G2** | AI 3-highlight Innings Summary after every completed innings | Implemented |
| **Bonus** | Web Push Wicket Notifications, Offline PWA Scorecard (IndexedDB), Voice Ask AI + TTS | Implemented |
| **Extra** | Admin Simulator Control (`Start`/`Stop`/`Status`) & Forgot Password (Email OTP) | Implemented |

See [ARCHITECTURE.md](ARCHITECTURE.md) for the system diagram, MongoDB/Redis/IndexedDB data model, and engineering trade-offs.

---

## Tech Stack

| Layer | Technologies |
| --- | --- |
| **Frontend** | React 19, React Router 7, Vite 6, Tailwind CSS v4, Axios, Socket.IO Client, Web Speech API, IndexedDB, Service Worker |
| **Backend** | Node.js 22 (ESM), Express 5, Socket.IO, `ws`, Zod, JWT, `bcryptjs`, `web-push`, `nodemailer` |
| **Data & Queues** | MongoDB Atlas (Mongoose), Upstash Redis (`ioredis`), BullMQ |
| **AI** | Google Gemini API (commentary, innings summaries, Ask the Match, chat moderation) with deterministic JS fallbacks |

---

## Getting Started

### 1. Backend Setup

```bash
cd Backend
npm install
cp .env.example .env
```

Configure `Backend/.env` using [Backend/.env.example](Backend/.env.example):

- `PORT`, `NODE_ENV`, `FRONTEND_URL`, `CLIENT_URL`
- `MONGO_URI`, `REDIS_URL`, `JWT_SECRET`
- `GEMINI_API_KEY`, `GEMINI_MODEL`
- `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` *(generate via `npx web-push generate-vapid-keys`)*
- `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `EMAIL_FROM` *(for Forgot Password OTP emails)*

```bash
npm run dev
```

### 2. Frontend Setup

```bash
cd Frontend
npm install
cp .env.example .env
```

Configure `Frontend/.env` using [Frontend/.env.example](Frontend/.env.example) (`VITE_API_URL`, `VITE_SOCKET_URL`), then run:

```bash
npm run dev
```

### 3. Running Tests

```bash
cd Backend
npm test
```

---

## Test Logins & Roles

- **Normal Fan Account (`role: "user"`)**: Sign up on `/signup` with any email and password (minimum 8 characters); public signup always assigns `role: "user"`.
- **Admin Account (`role: "admin"`)**: Log in at `/login` with an account promoted to `role: "admin"` in MongoDB (`users` collection) to access `/admin` (**Simulator Control**).

---

## Core API Endpoints

- `GET /api/health` & `GET /api/ready` — Server health and MongoDB/Redis readiness
- `POST /api/auth/signup`, `POST /api/auth/login`, `GET /api/auth/me`
- `POST /api/auth/forgot-password`, `POST /api/auth/verify-reset-otp`, `POST /api/auth/reset-password`
- `GET /api/matches`, `GET /api/matches/:matchId`, `GET /api/matches/:matchId/score`, `GET /api/matches/:matchId/scorecard`, `GET /api/matches/:matchId/squads`, `GET /api/matches/:matchId/balls`
- `POST /api/predictions`, `GET /api/leaderboard/:matchId`
- `GET /api/chat/:matchId/messages`, `POST /api/chat/:matchId/messages`
- `POST /api/ai/ask`, `GET /api/ai/commentary/:matchId`
- `GET /api/notifications/status`, `POST /api/notifications/subscribe`, `DELETE /api/notifications/unsubscribe`
- `GET /api/admin/simulator/status`, `POST /api/admin/simulator/start`, `POST /api/admin/simulator/stop` *(Admin only)*

---

## AI Usage Log

- **Commentary & Innings Summaries**: Gemini generates ball commentary for key moments (boundaries, wickets, overs) and 3-highlight summaries at the end of each 10-over innings; ordinary deliveries and quota/API failures fall back to deterministic templates without blocking the simulator.
- **Ask the Match**: Uses Gemini only to classify intent and format verified MongoDB statistics; refuses out-of-scope questions and never fabricates numbers.
- **Chat Moderation**: Screens fan chat messages and returns `HTTP 422` for abusive content.
- **Development Assistance**: Used AI coding assistance for scaffolding, refactoring, test generation, and deployment configuration; all code and tests were verified locally (`21/21` backend unit tests passing, Vite production build passing).
