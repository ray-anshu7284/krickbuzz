# Krickbuzz Live — System Architecture

## 1. High-Level Architecture Diagram

```mermaid
flowchart LR
  Client["React 19 + Vite PWA (Vercel)\nIndexedDB Offline Scorecard + Web Speech"]
  HTTP["Express 5 REST API (Render)\nJWT Auth + RBAC + Zod"]
  WS["Socket.IO + Native /ws\nRoom Fan-Out & Replay Buffer"]
  Sim["10-Over Match Simulator\n(3s/ball, 10s rematch)"]
  Bull["BullMQ Queue & Worker\nAI Commentary + Innings Summary"]
  Mongo[("MongoDB Atlas\nUsers, Matches, Balls, Predictions,\nChat, Commentary, Summaries,\nPushSubscriptions, PasswordResets")]
  Redis[("Upstash Redis\nPub/Sub Channels, Cache,\nRate Limits, Simulator Lock")]
  Gemini["Google Gemini API\n(with JS Fallback)"]
  Push["Web Push (VAPID)\n& Nodemailer SMTP"]

  Client <-->|"HTTPS REST"| HTTP
  Client <-->|"WSS / Socket.IO"| WS
  HTTP <--> Mongo
  HTTP <--> Redis
  Sim -->|"Save Ball + Score"| Mongo
  Sim -->|"Publish Events"| Redis
  Sim -->|"Enqueue Jobs"| Bull
  Sim -->|"Wicket Alert"| Push
  Bull <--> Redis
  Bull <--> Gemini
  Bull --> Mongo
  Redis -->|"Pub/Sub Fan-Out"| WS
  HTTP -->|"Email OTP"| Push
```

---

## 2. Data Model

### MongoDB Collections (`Backend/src/modules/**`)
- **`users` (`User`)**: `name`, `email` (unique, lowercase), `password` (bcrypt hash, `select: false`), `role` (`"user" | "admin"`), `tokenVersion` (incremented on password reset to invalidate prior JWTs).
- **`matches` (`Match`)**: `matchId` (unique, e.g., `"demo"`), `teamA`, `teamB`, `status` (`"scheduled" | "live" | "completed"`), `currentInnings`, `maxOvers` (`10`), `sessionNumber`, `sessionId`, `cycleId`, `target`, `winner`, `result`, `simulatorEnabled` (persisted admin control state), `innings[]`.
- **`balls` (`Ball`)**: `matchId`, `sessionId`, `seq` (unique index `{ matchId: 1, seq: 1 }`), `innings`, `over`, `delivery`, `batterId`, `batter`, `bowlerId`, `bowler`, `batRuns`, `extras`, `extraType`, `totalRuns`, `legal`, `wicket`, `wicketType`.
- **`commentaries` (`Commentary`)**: `matchId`, `sessionId`, `inningsNumber`, `ballSeq`, `over`, `delivery`, `commentary`, `source` (`"gemini" | "fallback"`).
- **`inningssummaries` (`InningsSummary`)**: `matchId`, `inningsNumber` (unique index `{ matchId: 1, inningsNumber: 1 }`), `cycleId`, `sessionId`, `battingTeam`, `bowlingTeam`, `summaryText`, `matchResult`, `winner`, `highlights` (3 items), `source`, `stats`.
- **`predictions` (`Prediction`)**: `userId`, `matchId`, `inningsNumber`, `overNumber` (unique per user per over), `predictedBucket` (`"0-5" | "6-10" | "11+"`), `points`, `status`.
- **`chatmessages` (`ChatMessage`)**: `matchId`, `userId`, `userName`, `message`, `createdAt`.
- **`askconversations` (`AskConversation`)**: `userId`, `matchId` (unique `{ userId: 1, matchId: 1 }`), `messages[]`.
- **`pushsubscriptions` (`PushSubscription`)** & **`wicketnotificationlogs` (`WicketNotificationLog`)**: stores browser Web Push endpoints (`p256dh`, `auth`, optional `userId`) and deduplicates wicket alerts by `eventKey` (`matchId:sessionId:inningsNumber:ballSeq`, 24h TTL).
- **`passwordresets` (`PasswordReset`)**: `userId` (unique), `email`, `otpHash` (SHA-256), `otpExpiresAt` (5 min), `otpAttempts` (max 5), `lastSentAt` (60s cooldown), `resetTokenHash` (single-use), `resetTokenExpiresAt`.

### Redis Keys & Channels (`Backend/src/config/redis.js`)
- **Pub/Sub Channels**: `match:delivery`, `match:score`, `match:started`, `match:innings_changed`, `match:completed`, `match:innings_summary`, `prediction:locked`, `prediction:evaluated`, `leaderboard:updated`, `chat:new`, `match:commentary`, `simulator:status`.
- **Locks & Rate Limits**: `simulator:lock:demo` (TTL 30s), chat rate-limit keys (5 messages / 10s), commentary cache keys.

### Client-Side Storage (`Frontend/src/services/offlineScorecard.service.js`)
- **IndexedDB (`krickbuzz_offline_db` → `scorecards`)**: Stores `{ matchId, sessionId, match, score, balls, squads, lastSeq, lastUpdated }` with monotonic `lastSeq` / `lastUpdated` checks so stale cached data never overwrites newer server state.

---

## 3. Key Engineering Trade-offs

1. **JavaScript Simulator + Async AI Workers (vs. AI in the delivery loop)**:
   - *Choice*: Deliveries are generated deterministically in JS every 3s; Gemini commentary and innings summaries run asynchronously via BullMQ.
   - *Trade-off*: Guarantees sub-second live score delivery and zero simulator stalls when Gemini hits rate limits (`429` cooldown + deterministic JS fallback).
2. **Single Persistent Web Service on Render (vs. Separate Worker Service)**:
   - *Choice*: API, Socket.IO, `/ws`, BullMQ worker, and simulator run in one Node process guarded by a Redis distributed lock (`simulator:lock:demo`) and persisted `simulatorEnabled` flag.
   - *Trade-off*: Eliminates extra worker-dyno cost and inter-service latency while remaining safe to scale horizontally because Redis Pub/Sub and the simulator lock coordinate state across instances.
3. **IndexedDB for Offline Scorecard + CacheStorage for App Shell Only**:
   - *Choice*: Service Worker (`sw.js`) caches static shell/assets and explicitly bypasses `/api/` and `/socket.io/`; structured match scorecards live in IndexedDB.
   - *Trade-off*: Prevents stale or authenticated API responses from leaking in HTTP caches while keeping the last viewed scorecard accessible offline.
4. **Hashed Single-Use OTP + `tokenVersion` on User**:
   - *Choice*: Store only SHA-256 hashes of OTPs and reset tokens, and increment `user.tokenVersion` on password reset.
   - *Trade-off*: Avoids a Redis token-blacklist lookup on every request while immediately invalidating all existing HTTP and Socket.IO JWTs after a password change.
