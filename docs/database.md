# MongoDB implementation — design, CRUD, validation

Everything here is in the repository and was verified against a running
MongoDB on 11 October 2026. Commands and test output are at the bottom.

---

## 1. Connectivity

| Concern | Where | Behaviour |
|---|---|---|
| Driver | `mongoose@8` in `server/package.json` | single dependency, no raw driver calls |
| Connection module | `server/src/config/db.js` | `connectDB(uri)` / `disconnectDB()`, `strictQuery`, `serverSelectionTimeoutMS: 10000` (fails fast instead of buffering queries forever) |
| URI | `MONGODB_URI` in `server/.env` | never hardcoded; `server/.env.example` carries placeholders only; `.env` is in `.gitignore` |
| Startup | `server/src/server.js` | connects **before** `app.listen`; on failure it logs the reason and `process.exit(1)` — the API never runs pretending to save data |
| Shutdown | `server/src/server.js` | `SIGINT`/`SIGTERM` → `server.close()` → `disconnectDB()` → exit 0 |
| Health | `GET /api/health` (`src/routes/health.routes.js`) | reports `services.mongo` from `mongoose.connection.readyState` (`connected` / `connecting` / `disconnected`). No URI, credentials or host are exposed |
| Test isolation | `server/tests/helpers/testDb.js` | uses `MONGODB_TEST_URI` when set, otherwise an in-memory `mongodb-memory-server`; a unique DB name per run, dropped afterwards. Tests never touch the dev database |

Config lives in `server/src/config/env.js`; `mongoUri` is read there once and
passed to `connectDB()`.

---

## 2. Collections and relationships

Ten collections. Every one is used by a shipped feature.

```
User 1───n Journey 1───n SwapRequest n───1 Match 1───n Message
 │           │                                │
 │           └───n Group.journees[]           └───n Rating, Report
 └───n BotUsage                      ContactMessage (standalone, landing form)
```

| Collection | Purpose | Key fields | References |
|---|---|---|---|
| **User** | one account | `supabaseId`, `email`, `displayName`, `maskedName`, `phoneLast4`, `gender`, `language`, `priorityCategory`, `womenSafetyMode`, `trustScore`, `badge`, `yatriPoints`, `completedSwaps`, `ratingCount`, `ratingAverage`, `goodSamaritanCount`, `avatarUrl`, `isVerified` | — |
| **Journey** | one confirmed ticket | `pnrHash`, `pnrLast4`, `passengerIndex`, `source`, `trainNo`, `trainName`, `journeyDate`, `travelClass`, `coach`, `berthNo`, `berthType`, `fromStn`, `toStn`, `departureTime`, `bookingStatus`, `passengerName`, `ticketImageUrl`, `isArchived` | `user → User` |
| **SwapRequest** | "I would accept these berths" | `wantedBerthTypes`, `wantedCoaches`, `sameCoachOnly`, `womenOnly`, `allowChain`, `reason`, `status`, denormalised `trainNo` + `journeyDate` for matching | `user → User`, `journey → Journey`, `activeMatch → Match`, `group → Group` |
| **Match** | a proposed/agreed swap of 2–4 people | `type`, `trainNo`, `journeyDate`, `travelClass`, `participants[]` (`givesBerth`, `getsBerth`, `accepted`, `acceptedAt`, `confirmCode`, `confirmedOnBoard`), `status`, `score`, `summary`, `servesPriority`, `womenOnly`, `completedAt`, `declinedBy` | each participant → `User` + `SwapRequest` + `Journey` |
| **Message** | masked chat inside a match | `text`, `language`, `translations` (Map), `isSystem`, `readBy[]` | `match → Match`, `sender → User` |
| **Rating** | 1–5 score after a completed swap | `score`, `tags[]`, `comment` | `match → Match`, `fromUser`/`toUser → User` |
| **Group** | family regroup plan | `name`, `trainNo`, `journeyDate`, `targetCoach` | `owner → User`, `journeys[] → Journey` |
| **Report** | safety report | `reason`, `details`, `status` | `reporter`/`reported → User`, `match → Match` |
| **BotUsage** | YatriBot daily quota | `date` (`YYYY-MM-DD`), `count` | `user → User` |
| **ContactMessage** | landing-page contact form | `name`, `email`, `subject`, `message`, `handled` | — |

All schemas use `{ timestamps: true }`, so `createdAt` / `updatedAt` exist
everywhere.

**Referencing over embedding** is used for every user-owned record, because
journeys, requests and matches are queried independently and are rewritten on
their own lifecycle. The two places that embed are deliberate: `Match.participants`
(always read with the match, max 4, and needs per-participant consent in one
atomic document) and `Message.translations` (a small cache keyed by language).

### Indexes

| Index | Collection | Why |
|---|---|---|
| `{ pnrHash: 1, passengerIndex: 1 }` **unique** (`one_account_per_seat`) | Journey | one physical seat can belong to exactly one account, across all users |
| `{ trainNo: 1, journeyDate: 1 }` | Journey | the matching engine scans one train and date |
| `{ user: 1 }` | Journey | "my journeys" |
| `{ journey: 1 }` **unique, partial** `status: 'open'` (`one_open_request_per_journey`) | SwapRequest | a journey cannot have two open requests |
| `{ trainNo: 1, journeyDate: 1, status: 1 }` | SwapRequest | candidate lookup for matching |
| `{ 'participants.user': 1, status: 1 }` | Match | "my matches" |
| `{ trainNo: 1, journeyDate: 1, status: 1 }` | Match | avoid re-proposing a declined group |
| `{ match: 1, createdAt: 1 }` | Message | chat is always "this match, oldest first" |
| `{ match: 1, fromUser: 1, toUser: 1 }` **unique** | Rating | one rating per rater, per ratee, per match |
| `{ reporter: 1, reported: 1, match: 1 }` **unique** | Report | no duplicate reports |
| `{ user: 1, date: 1 }` **unique** | BotUsage | one counter row per user per day |

Also in the models: virtuals (`Journey.berthLabel / isPast / eligibleForSwap`,
`Match.allAccepted / chatOpen`, `User.needsLowerBerth`), hooks (`User` pre-save
refreshes `maskedName` and `badge`; `Journey` pre-validate derives `berthType`
from the berth number), and statics (`BotUsage.bumpToday` atomic upsert,
`Match.hasParticipant`, `User.toPublicProfile`).

---

## 3. CRUD endpoints

41 operations over 11 routers (`server/src/routes/`). The envelope is
`{ success: true, data }` on success and `{ success: false, message, errors[] }`
on failure (`utils/respond.js`, `middleware/errorHandler.js`).

| Entity | Create | Read | Update | Delete |
|---|---|---|---|---|
| **User** | upsert on first authenticated request (`middleware/requireAuth.js`) | `GET /api/users/me`, `GET /api/users/:id/public` | `PUT /api/users/me` | `DELETE /api/users/me` (cascades journeys, requests, messages, ratings given, groups, bot usage; declines live matches so other passengers' requests re-open) |
| **Journey** | `POST /api/journeys` (from `{ pnr, passengerIndex }` or manual fields) | `GET /api/journeys` (`?scope=upcoming\|past`, `?page`, `?limit`), `GET /api/journeys/:id`, `GET /api/journeys/lookup/:pnr` | `PUT /api/journeys/:id` | `DELETE /api/journeys/:id` |
| **SwapRequest** | `POST /api/requests` | `GET /api/requests` (`?status`, `?page`, `?limit`), `GET /api/requests/:id` | `PUT /api/requests/:id` (preferences, or `status: 'cancelled'`) | `DELETE /api/requests/:id` |
| **Match** | `POST /api/matches/find/:requestId` (runs the engine) | `GET /api/matches` (`?status`, `?page`, `?limit`), `GET /api/matches/:id` | `PATCH /api/matches/:id/accept`, `/decline`, `/complete` | decline is the withdrawal path (keeps the audit trail) |
| **Message** | `POST /api/matches/:id/messages` | `GET /api/matches/:id/messages` (`?after=`) | `POST /api/matches/:id/messages/:messageId/translate` | — (chat is deleted with the match/journey by retention) |
| **Rating** | `POST /api/ratings` | `GET /api/ratings/user/:userId`, `GET /api/ratings/mine` | `PUT /api/ratings/:id` | `DELETE /api/ratings/:id` |
| **Group** | `POST /api/groups` | `GET /api/groups`, `GET /api/groups/:id` | `POST /api/groups/:id/regroup` | `DELETE /api/groups/:id` |
| **Report** | `POST /api/reports` | `GET /api/reports/mine` | — | — |
| **BotUsage** | `POST /api/bot/chat` (atomic `$inc`) | `GET /api/bot/usage` | — | — |
| **ContactMessage** | `POST /api/contact` (public) | — | — | — |

Ownership never comes from the request body: `requireAuth` resolves the
identity, and `utils/ownership.js#assertOwner` raises 403 when the document
belongs to someone else. `GET /api/health` is the only database-aware public
endpoint.

### Pagination

`?page` (≥1) and `?limit` (1–100) are accepted on the journeys, requests and
matches lists (`utils/paginate.js`, `validators/common.validators.js#paginationRules`).
They are opt-in: without them the response is the same plain array as before,
so the React client is unaffected. With them:

```json
{ "success": true, "data": { "items": [ ... ], "page": 1, "limit": 20, "total": 37, "pages": 2 } }
```

---

## 4. Validation

Three layers, backend authoritative:

1. **Request validation** — `express-validator` rule sets in
   `server/src/validators/*.js`, applied by `middleware/validate.js`, which
   returns `422` with `errors: [{ field, message }]`.
2. **Schema validation** — `required`, `enum`, `min`/`max`, `match` regexes and
   custom validators in the models.
3. **Business rules** — in the controllers and services (ownership, status
   transitions, consent, duplicate prevention).

| Area | Rules enforced |
|---|---|
| User | `displayName` 2–60 chars; `gender`, `language`, `priorityCategory` enums; `avatarUrl` must be a URL; `phoneLast4` exactly 4 digits; women-safety mode only for `gender: 'female'`; **editable whitelist** so `trustScore`, `yatriPoints`, `badge`, `completedSwaps` cannot be set by a profile update; email uniqueness via the auth provider plus a unique index |
| Journey | `trainNo` exactly 5 digits; `trainName` required ≤80; `travelClass` enum (SL, 3A, 2A, 1A, CC, 2S, EC, 3E); `coach` matches `^[A-Z]{1,2}\d{1,2}$`; `berthNo` must exist in that class (`coachSize`); `berthType` derived from geometry, never trusted from the client; `fromStn`/`toStn` 2–5 letters; `bookingStatus` enum; journey date cannot be in the past; one seat per account (unique index) — **including after an update**, which recomputes the manual seat hash and rejects a move onto a taken seat |
| SwapRequest | journey must exist, be owned by the caller, be `CNF` and not departed; `wantedBerthTypes` non-empty and valid for the journey's class; cannot ask only for the berth type you already have in the same coach; `womenOnly` only for women; one open request per journey (partial unique index); only `cancelled` is a legal client-driven status change; a cancelled or completed request cannot be edited |
| Match | participants validated 2–4 by schema; a participant can only accept/decline **their own** slot; `allAccepted` is required before on-board confirmation; `complete` needs the 6-character code shown on the other passenger's screen; an already-accepted match cannot be edited away underneath; declining re-opens the other requests |
| Ratings / reports | score integer 1–5; ≤4 tags from a fixed set; comment ≤300; one rating per (match, from, to); one report per (reporter, reported, match) |
| IDs & queries | every `:id` is checked with `isMongoId()` before any database call; `?status`, `?scope`, `?page`, `?limit`, `?after` are all validated |
| Error mapping | `middleware/errorHandler.js`: Mongoose `ValidationError` → 422 with field list, `CastError` → 400, duplicate key (11000) → 409, bad JSON → 400, anything else → 500 with the stack **only** outside production. No credentials, hashes or internal detail ever reach the client |

---

## 5. Environment variables

Required for the database:

```
MONGODB_URI=mongodb://127.0.0.1:27017/yatswap      # or an Atlas mongodb+srv URI
MONGODB_TEST_URI=                                  # optional; blank = in-memory Mongo for tests
RETENTION_DAYS=2
PORT=5000
CLIENT_ORIGIN=http://localhost:5173
```

The rest (Supabase, Groq, PNR provider) are documented in `server/.env.example`.
The client only ever gets `VITE_API_URL`; it has no database credentials and
never talks to MongoDB directly.

### MongoDB Atlas

1. Create a free M0 cluster → **Database Access** → add a user.
2. **Network Access** → allow your IP (or `0.0.0.0/0` for a demo).
3. **Connect → Drivers** → copy the `mongodb+srv://` string.
4. Put it in `server/.env` as `MONGODB_URI`, ending with `/yatswap`.
5. `npm run seed` in `server/`, then start the API. `GET /api/health` must show
   `"mongo": "connected"`.

### Local MongoDB (what this machine uses)

```powershell
docker run -d --name yatswap-mongo -p 27017:27017 -v yatswap-mongo-data:/data/db --restart unless-stopped mongo:7
```

---

## 6. Commands

```powershell
# install
cd server; npm install
cd ../client; npm install

# database: demo data / retention sweep
cd server; npm run seed
cd server; npm run purge

# run (two terminals)
cd server; npm run dev      # API + landing page on http://localhost:5000
cd client; npm run dev      # React app on http://localhost:5173

# tests
cd server; npm test         # 103 tests, in-memory MongoDB
cd client; npm test         # 29 tests (coach layout logic)
```

---

## 7. Evidence

`cd server && npm test` → **7 suites, 103 tests passed**. `tests/api.test.js`
runs the whole API against a real (in-memory) MongoDB: journeys CRUD, swap
requests CRUD, seat-uniqueness after an update, pagination, the
register → journey → request → match → accept → chat → complete → rate → trust
flow, chain swaps, bot quota and the retention job.

Live run against the Docker MongoDB (46/46 steps, full log in the session):

| Proof | Result |
|---|---|
| `GET /api/health` | `mongo: connected` |
| User create → read → update | first authenticated call upserts the user; `displayName: 'CRUD Proof'`, `language: 'hi'` persisted |
| Protected-field guard | `PUT /users/me { trustScore: 99 }` → trust stayed `50` |
| Journey create → read → update → read-back | `S21/23 SL` → `S21/16 SU` (type recomputed from geometry) |
| Journey delete / account delete | `DELETE /users/me` → journey then returns 404 (cascade) |
| Request create → read → update → cancel → delete | `open` → `wants=LB` → `cancelled` → 404 after delete |
| Validation | 401 unauthenticated, 422 bad enum / short name / bad URL / missing fields / berth 99 / past date / unsupported class / `WS` in SL / empty types / malformed ObjectId, 404 unknown id, 409 duplicate seat and duplicate open request, 403 cross-user read and write |
| Consent | accept on an unknown match → 404; complete with `code: 'abc'` → 422 |
| Pagination | `?page=1&limit=1` → `page 1/4, 1 of 4`; `?page=0` → 422; `?limit=500` → 422 |
| **Persistence across restart** | API stopped (health unreachable), restarted (uptime 67 s), then the journey read back as `12627 Karnataka Express S21/16 SU` and the user as `CRUD Proof / lang=hi` |

The React client already reads every figure from these endpoints through
`client/src/api/endpoints.js` + `hooks/useApi.js` — dashboard stats, journey
cards, request rows and matches are database values, with loading, empty and
error states on each. Nothing in the app uses mock arrays or localStorage for
domain data.
