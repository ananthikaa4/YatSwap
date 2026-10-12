# YatSwap viva notes

How the system fits together, how data moves through it, where each rubric point lives, and answers to the questions an examiner is likely to ask.

---

## 1. One-minute pitch

Passengers often get berths that don't suit them: seniors on upper berths, families split up, women alone among strangers. YatSwap lets confirmed passengers on the **same train and date** find each other and **exchange berths with consent**.
- **Matching:** a graph algorithm finds direct swaps and 3–4 person chain swaps, and gives lower berths to priority passengers first.
- **Before boarding:** passengers chat in a masked, translated chat.
- **On board:** they confirm the swap by typing each other's one-time codes, then rate each other, which builds a trust score.
- **No tickets or money ever change hands.**

---

## 2. Architecture

```mermaid
flowchart TB
  subgraph Client["Browser"]
    LP["Landing page (server/public/landing)<br/>HTML + CSS + vanilla JS"]
    SPA["React SPA (client/)<br/>Router · Context · hooks · axios"]
  end

  subgraph API["Express API (server/src)"]
    direction TB
    MW["helmet → cors → express.json → morgan → rate limit"]
    AUTH["requireAuth (Supabase token → req.user)"]
    VAL["validate(rules) – express-validator"]
    CTRL["controllers/* (thin)"]
    SVC["services/*<br/>matchEngine (pure) · matchService · trust · regroup · yatriBot · retention"]
    PNR["PnrProvider → Mock | Http"]
    ERR["notFound → errorHandler"]
  end

  DB[("MongoDB · Mongoose")]
  SUPA[("Supabase Auth + Storage")]
  GROQ["Groq LLM"]

  LP -- "fetch /api/pnr, /api/contact" --> MW
  SPA -- "axios + Bearer token" --> MW
  SPA -- "signIn / upload" --> SUPA
  MW --> AUTH --> VAL --> CTRL --> SVC --> DB
  AUTH -- "auth.getUser(token)" --> SUPA
  CTRL --> PNR
  SVC -- "server-side key only" --> GROQ
  CTRL -. "throw ApiError" .-> ERR
```

**Layers and why:**
- **Routes:** URL + middleware only.
- **Controllers:** HTTP concerns such as status codes and ownership.
- **Services:** business logic.
- **Models:** schema and validation.
- **Pure algorithm modules** (`matchEngine`, `regroup`, `trust.computeTrustScore`) never touch the database, so they're unit-tested in isolation.

**`app.js` vs `server.js`:** `app.js` builds the Express app; `server.js` connects to MongoDB and listens. Supertest imports `app.js` directly, so no port is needed.

---

## 3. Key data flows

### 3.1 Login and first request
1. React calls `supabase.auth.signInWithPassword()` (or the OTP / magic link) and gets a session.
2. `AuthContext` stores the session. The axios interceptor adds `Authorization: Bearer <access_token>` to every request, and `getSession()` refreshes expired tokens.
3. `requireAuth` calls `supabase.auth.getUser(token)`. On the **first** login it upserts a Mongo `User` linked by `supabaseId`. It then sets `req.user`.
4. `GET /api/users/me` returns the profile; `AuthContext` keeps it in context for every page.

**Dev mode:** if Supabase keys are missing and `DEV_AUTH_BYPASS=true`, the token `dev:<email>` is accepted. It's never accepted in production.

### 3.2 Add a journey
1. `GET /journeys/lookup/:pnr` → `PnrProvider.fetchPnr()` returns train, class and the passengers. The UI shows them and marks any already registered.
2. `POST /journeys { pnr, passengerIndex }` stores `pnrHash = sha256(pnr)` and `pnrLast4`, **never the PNR**.
3. A unique index on `{pnrHash, passengerIndex}` means one seat belongs to one account (409 otherwise).

### 3.3 Swap request → match
1. `POST /requests` checks:
   - you own the journey (403)
   - the ticket is CNF and upcoming (422)
   - no other live request exists (409)
   - the wanted types exist in that class (422)
   - women-only is allowed only for women (422)
2. `POST /matches/find/:requestId` → `matchService.runMatching()`:
   - loads every **open** request on that train + date, then `buildNodes()`;
   - calls the pure `planMatches(nodes)` (see §4);
   - each proposal is saved with a **conditional claim** (`updateMany({status:'open'}) → matched`). If another call grabbed a request first, the proposal is rolled back.
3. The match gets a random 6-character `confirmCode` per participant and a system chat message.

### 3.4 Accept → chat → confirm → rate
1. `PATCH accept`: when every participant has accepted, the status becomes `accepted`.
2. **Chat:** `ChatWindow` polls `GET /messages?after=<last time>` every 4 s. `POST` rejects phone numbers, emails and payment words (422).
3. `PATCH complete { code }`: you type the code of the person whose berth you take. When everyone has confirmed, `completeMatch()`:
   - updates every journey to its new berth;
   - marks the requests completed;
   - gives +1 swap and +10 points to everyone;
   - gives **Good Samaritan** +20 to whoever gave a lower berth to a priority passenger;
   - recalculates trust.
4. `POST /ratings` is allowed only on completed matches, once per (match, from, to). Each write calls `recalculateTrust(toUser)`.

### 3.5 Decline
`declineMatch()` sets the match to `declined` and puts every *other* participant's request back to `open`. The exact set of requests is remembered (`cycleKey`), so the engine never proposes that group again.

---

## 4. The matching engine (`services/matchEngine.js`)

**Graph.** Nodes are open requests. There's an edge **A → B** when A wants B's berth:
- same travel class (otherwise it would be a class upgrade);
- B's berth type is in A's wanted types;
- coach rules hold (`wantedCoaches`, `sameCoachOnly`);
- women safety: if either side is women-only, the other must be female;
- the two requests belong to different users.

**Cycles = swaps.** A cycle A→B→A is a direct swap; A→B→C→A is a chain where each person takes the next person's berth.

**Search.** Depth-first search from each node, at most 4 deep. A cycle is recorded only when it starts at its smallest index, so each cycle is reported exactly once (no rotations).
- Cost is roughly O(n · d³), where d is the average out-degree. For one train's requests that's milliseconds.
- A safety cap of 5000 cycles prevents pathological cases.

**Filters.** Chains (length > 2) require everyone's `allowChain`. In a group with any women-only member, everyone must be female. Previously declined groups are skipped.

**Ranking:**
1. gives a lower berth to a priority passenger (senior / pregnant / disabled)
2. more priority passengers served
3. shorter cycle
4. higher score (base by length + priority + trust + same coach)
5. older requests first

**Selection.** Walk the ranked list greedily and take a cycle only if none of its requests is used yet, so each request is in at most one proposed match. (This is a greedy set packing. The optimal version is NP-hard, and greedy-by-rank is the right trade-off here.)

**Regroup type.** If any node carries a `groupId` (created by the regroup planner), the match is typed `regroup`.

---

## 5. Other algorithms

- **Trust score** (`services/trust.js`):
  `50 + min(30, 5 × completedSwaps) + (avgRating − 3) × 5 [only if rated] − 10 × noShowTags − 15 × upheldReports`, clamped to 0–100.
  Badge: < 60 New, 60–84 Trusted, ≥ 85 Super.
- **Regroup planner** (`services/regroup.js`): every member outside the target coach needs exactly one swap, so the fewest swaps means choosing the coach with the most members. Ties are broken by:
  1. members who already have a *helper* (someone in that coach whose open request would take their berth)
  2. members already sharing a bay
  3. coach name

  The controller then creates "any berth, in coach X" requests and runs the engine.
- **Berth geometry** (`utils/berth.js`): the berth type comes from the berth number. SL/3A repeat `LB MB UB LB MB UB SL SU` every 8 berths, 2A every 6, and CC/2S are rows of 3+3 seats. The CoachMap is drawn from the same data.
- **Retention** (`services/retention.js`): journeys are purged 2 days after travel, along with their requests and chat. Matches and ratings are kept, because trust depends on them.

---

## 6. Security & privacy

| Concern | Measure |
|---|---|
| Secrets | Groq key and Supabase secret key only in `server/.env`; the client gets only the publishable key, and refuses to start if a secret key is configured |
| Authentication | Supabase JWT verified server-side on every request (`requireAuth`) |
| Authorisation | `assertOwner` → 403 for other users' journeys/requests/ratings/groups; matches visible only to participants |
| PNR | stored as SHA-256 hash + last 4 digits; public preview shows no names or berths |
| Identity masking | other passengers see `maskedName` ("Ananya S."); populate selects whitelist fields; other participants' confirmation codes are removed |
| Chat safety | phone numbers, emails and payment words blocked; reports with optional instant cancel |
| AI privacy | PNRs, emails, phones and the user's own name stripped; only the last 10 turns sent |
| Abuse | helmet headers + CSP, CORS whitelist, global + public + bot rate limits, 30 bot messages/day (atomic counter), 100 kB JSON limit |
| Data minimisation | retention purge; `DELETE /users/me` erases the user's data |

---

## 7. Rubric walkthrough (what to show)

| # | Item | Show this |
|---|------|-----------|
| 1 | Problem definition | `/project` page sections 01–05 (problem, objectives, scope, feasibility, innovation); README §1 |
| 2 | HTML & CSS | landing page source (semantic tags), resize the window to see the breakpoints (360 / 768 / 1280), CoachMap CSS Grid, the shared token block in `global.css` |
| 3 | JavaScript & AJAX | landing: invalid PNR → inline error; valid PNR → spinner → result; switch HI/TA; contact form; React axios interceptor |
| 4 | React | `App.jsx` (protected, nested, param routes), `AuthContext`, `useApi`, `RequestForm` controlled form, components folder |
| 5 | Node.js | `app.js` pipeline, `requireAuth`, `validate`, `errorHandler`; Swagger `/api/docs`; Postman 401/403/409/422 examples |
| 6 | MongoDB | models folder: indexes, validators, virtuals, hooks; `npm run seed`; Compass showing `pnrHash` instead of the PNR |
| 7 | Integration | full demo flow (README §6), YatriBot suggestion card, avatar upload, PNR provider switch |
| 8 | Documentation | README, Swagger, Postman, this file, `rubric-checklist.md`, `npm test` (100 server + 29 client tests) |

Full file mapping: [rubric-checklist.md](rubric-checklist.md).

---

## 8. Likely viva questions

**Q1. Why MongoDB and not SQL?**
Documents fit the data. A match has an embedded, variable-length participants array (2–4 entries), and requests carry arrays of wanted types and coaches. Mongoose still gives schema validation, references and indexes. Where we need strong rules (one seat per account, one open request per journey, one rating per pair) we use **unique / partial unique indexes**.

**Q2. Why Supabase for auth if the data is in MongoDB?**
Supabase handles password hashing, email verification, OTP / magic links and token refresh securely, so we don't build that ourselves. MongoDB holds application data. The two are linked by `supabaseId`, and the server verifies every token with `supabase.auth.getUser()`.

**Q3. How does the server know who is calling?**
`requireAuth` reads the Bearer token, verifies it with Supabase, finds or creates the Mongo user, and attaches it as `req.user`. Controllers only ever use `req.user._id`, so a user cannot act as someone else by changing the request body.

**Q4. What is a chain swap and how do you find it?**
See §4. It's a directed graph with an edge A→B when A wants B's berth. A cycle of length k means k people can each take the next person's berth. We use a depth-first search bounded at length 4, report each cycle once by starting from its smallest node, rank the results, and select greedily so each request is used once.

**Q5. Why limit chains to 4 people?**
Coordination cost grows with each person (everyone must accept and meet), and the search cost grows exponentially with depth. Four keeps it both practical and fast.

**Q6. How is priority assist implemented?**
The ranking's first key is "does this cycle give a lower berth (LB/SL) to a passenger whose `priorityCategory` isn't `none`". Those cycles are selected first, so a senior wins a contested lower berth even if a younger passenger asked earlier (unit test "priority assist").

**Q7. Two people click "Find match" at the same time. Can a request end up in two matches?**
No. Each proposal claims its requests with `updateMany({ _id: {$in: ids}, status: 'open' }, {status: 'matched'})`. If fewer documents were modified than expected, another call already claimed one, so the match is deleted and the claimed requests are released.

**Q8. Why 422 vs 400 vs 409?**
- **400:** the request is malformed (bad JSON, invalid ObjectId format from Mongoose).
- **422:** well-formed but invalid (validation or a business rule, e.g. an RAC ticket).
- **409:** conflicts with current state (duplicate seat, a request already active, a match already accepted).
- **403:** authenticated but not allowed.
- **401:** not authenticated.

**Q9. How does central error handling work?**
Controllers are wrapped in `asyncHandler`, so any thrown or rejected error reaches `errorHandler`. It maps `ApiError` (its own status), Mongoose `ValidationError` → 422 with field messages, `CastError` → 400, duplicate key `11000` → 409, and bad JSON → 400; anything else is a 500. Every error has the same `{ success:false, message, errors }` shape.

**Q10. How do you validate input?**
In three layers:
- the client validates for instant feedback (`utils/validators.js`, inline errors);
- `express-validator` rules run per route via `validate()`;
- Mongoose schema validators are the last line (enum, regex, min/max, custom "berth exists in class").

**Q11. Why is the PNR hashed?**
A PNR identifies a passenger's booking. We only need to detect duplicates and recognise the ticket, so a one-way SHA-256 hash plus the last 4 digits is enough. If the database leaked, no PNRs would be exposed.

**Q12. How does the masked chat stay "masked"?**
Populate only selects whitelisted fields (`maskedName`, avatar, badge…), never email or displayName. The server rejects messages containing phone numbers or emails. Tests assert that the match JSON contains no email or real name.

**Q13. Why polling instead of WebSockets?**
Polling every 4 s with an `?after=` cursor is simple, stateless, works through any proxy, and is cheap at this scale. `usePolling` pauses when the tab is hidden and never overlaps calls. Socket.io is listed as future scope.

**Q14. How is the Groq key kept secret?**
The browser never calls Groq. It calls `/api/bot/chat`, and the server adds the system prompt and the key. The key is read from `server/.env`, which is git-ignored and not exposed by Vite (only `VITE_*` variables are).

**Q15. How does YatriBot produce the "suggested request" card?**
The system prompt tells the model to append `<swap_request>{json}</swap_request>` when the user describes a berth need. The server extracts it and validates the codes against the journey's class (and women-only against gender), then removes it from the reply. The UI turns it into a link: `/requests/new?journey=…&types=LB,SL…`.

**Q16. How do you enforce 30 bot messages per day?**
A `BotUsage` document per user per day, with a unique `{user, date}` index. `findOneAndUpdate({$inc:{count:1}}, {upsert:true})` is atomic, so parallel requests can't exceed the limit. There's also a per-minute rate limiter.

**Q17. What happens to data after the trip?**
`services/retention.js` runs at startup and every 6 hours (also `npm run purge`). It deletes journeys 2 days after travel, plus their requests and chat messages. Matches (berth snapshots only) and ratings stay, because trust depends on them.

**Q18. Explain the React routing.**
- `/login` and `/register` are public.
- `/` is a **layout route** wrapped in `ProtectedRoute` (redirects to `/login` and remembers the target page). It renders `AppLayout` with an `<Outlet/>`.
- Children are **nested**: `journeys` (index, `new`, `:id`), `requests` (index, `new`, `:id/edit`), `matches` (index, `:id`), plus dashboard, regroup, bot and profile.
- `/about` (Privacy & safety) and `/project` (problem definition) use `PublicLayout`, and `*` shows NotFound.

**Q19. What does `useApi` do?**
It wraps the "loading / error / data" pattern: it runs the fetcher in `useEffect` when its dependencies change, and exposes `reload` and `setData`. A call counter ignores stale responses, so a fast navigation can't show the previous page's data.

**Q20. Where is "lifting state up"?**
- `ChoiceChips` doesn't own its selection; the parent `RequestForm` holds `wantedBerthTypes` and passes `value` + `onChange`.
- `Requests` holds the filter tab that the list derives from.
- `Regroup` holds the selected group shared by the sidebar and the detail panel.

**Q21. How is the CoachMap drawn?**
`utils/berth.js` describes each class: the berth type pattern, plus a grid cell `{col,row}` for each position in a bay. `CoachMap` maps each bay to a small CSS Grid (with an aisle column) and places each berth with `gridColumn` / `gridRow`. States (yours, target, open to swap, wanted type) are CSS classes.

**Q22. What does "verified swap" mean?**
Each participant's code is visible only on their own phone. You can only confirm by typing the code of the person whose berth you're taking, so you must physically meet. The match completes only when everyone has confirmed, and only completed swaps count toward trust.

**Q23. How do you test?**
78 automated tests:
- unit tests for the engine, trust, regroup and the bot's privacy filter;
- Supertest integration tests that run the real Express app against an in-memory MongoDB, covering every status code and the complete flow from registration to trust update.

The Postman collection (63 requests) is a scripted manual run of the same story.

**Q24. How would you scale this?**
- **Matching** is per train + date, so it partitions naturally and could run in a queue worker.
- **Database:** the compound indexes on `{trainNo, journeyDate, status}` keep the pool query fast.
- **Chat:** move to WebSockets or Redis pub/sub.
- **Rate limits:** move from in-memory to Redis when running several API instances.

**Q25. Is this legal on Indian Railways?**
YatSwap never transfers tickets or takes money. It only helps confirmed passengers on the same train find each other for a mutual berth exchange, which already happens informally. Users are told to inform the TTE, and YatriBot refers official questions to IRCTC / 139.

**Q26. What would you improve with more time?**
- an Expo Android app reusing the API, with QR code scanning;
- WebSocket chat and voice notes;
- an admin console for reports instead of auto-uphold;
- an official PNR API;
- push notifications when a match is found.
