# YatSwap

**Verified, consent-based berth swapping for Indian Railways passengers.**

YatSwap matches confirmed passengers on the same train and date who want to exchange berths. It finds direct swaps and 3–4 person chain swaps, reunites split families, gives lower berths to seniors, pregnant women and persons with disabilities first, and lets matched passengers chat through a masked, translated chat before confirming the swap on board.

> **Ground rules:** berth exchange only, between confirmed passengers on the same train, with everyone's consent. No ticket transfer, resale or money. Always inform the TTE.

---

## Contents

1. [Problem, objectives, scope](#1-problem-objectives-scope)
2. [Features](#2-features)
3. [Tech stack & architecture](#3-tech-stack--architecture)
4. [Setup](#4-setup)
5. [Running](#5-running)
6. [Demo accounts & walkthrough](#6-demo-accounts--walkthrough)
7. [API](#7-api)
8. [Testing](#8-testing)
9. [Deployment](#9-deployment)
10. [Project structure](#10-project-structure)
11. [Further documentation](#11-further-documentation)

---

## 1. Problem, objectives, scope

### Problem
Every day millions of passengers receive berths that don't suit them. Seniors, pregnant women and persons with disabilities get upper berths; families are split across coaches; women travelling alone are seated among strangers. The only fix today is to walk the train asking strangers to swap. That is slow and awkward, often fails, is blocked by language differences, and gives you no way to know whether the other person is genuine.

### Objectives
| # | Objective | How YatSwap delivers it |
|---|-----------|-------------------------|
| 1 | Match swap partners automatically | Graph-based engine: direct swaps + chain swaps of 3–4 passengers |
| 2 | Reunite split groups | Regroup planner picks the coach needing the fewest swaps and creates the requests |
| 3 | Prioritise passengers who need lower berths | Swaps giving a lower berth to a senior / pregnant / disabled passenger rank first |
| 4 | Build trust | One-time on-board confirmation codes, ratings, trust score and badges |
| 5 | Remove language barriers | 11 languages, chat translation, YatriBot replies in the user's language |
| 6 | Keep users safe and data private | Hashed PNRs, masked names, women-only matching, blocked phone/payment talk, reports, data deleted after travel |

### Scope
- **In scope:** a responsive web app (React) and a REST API (Express + MongoDB). The landing page is plain HTML/CSS/JS. Auth and storage use Supabase, YatriBot uses Groq, and PNR data comes from a pluggable provider.
- **Out of scope by design:** ticket transfer, resale or name change; payments; changing official railway records; RAC/WL tickets, which have no fixed berth to exchange.
- **Future scope:** an Android app with Expo reusing this API, QR scanning for on-board confirmation, voice messages, WebSocket chat, an official PNR API partnership, and a TTE dashboard.

### Feasibility
- **Technical:** built on mature, free tools. The cycle search is bounded (length ≤ 4) over one train's requests, so it runs in milliseconds.
- **Operational:** passengers already swap berths on board with consent. YatSwap only finds the partner and reminds them to inform the TTE.
- **Economic:** runs on free tiers (MongoDB Atlas, Supabase, Groq). With no payments, there is no financial or regulatory exposure.
- **Legal/ethical:** no tickets or money change hands. Personal data is minimal: hashed PNRs, masked names, retention-based deletion, and account erasure on request.

### Innovation
- **Chain swaps:** most swaps fail because no two people want *exactly* each other's berth. Requests are modelled as a directed graph (an edge A→B means A wants B's berth), and every cycle of length 2–4 is a possible swap.
- **Priority assist:** any swap that hands a lower berth to a priority passenger is ranked first. The passenger who gives it up earns a *Good Samaritan* badge and +20 Yatri points.
- **YatriBot:** an LLM assistant (Groq) called only from the server, with personal data stripped first. It explains RAC/WL and berth codes in the user's language, refuses resale, and can draft a swap request from a plain sentence.
- **Verified swaps:** each passenger types the code shown on the phone of the person whose berth they take. A swap is "completed" only when everyone has confirmed.

---

## 2. Features

| Area | What you get |
|------|--------------|
| Landing page | Semantic HTML, responsive CSS (Grid/Flex, always-light beige theme), live 3D coach behind the hero, vanilla JS: nav toggle, FAQ accordion, EN/HI/TA switcher, PNR quick check and contact form over `fetch` |
| Auth | Supabase email + password, email OTP / magic link; Mongo profile upserted on first login. A dev bypass token lets the app run without Supabase |
| Journeys | Add by PNR (all passengers shown) or manually; CoachMap per class (SL/3A/2A/1A/CC/2S); ticket screenshot upload |
| Requests | Wanted berth types, preferred coaches, same-coach only, women-only, allow chains; pre-fill via URL (used by YatriBot) |
| Matching | Direct, chain (3–4) and regroup swaps; priority assist; one request per match; declined groups never re-proposed |
| Matches | Accept / decline, masked chat (4 s polling, translation, phone/payment filter), on-board code confirmation, berths updated on completion |
| Trust | Ratings (1–5 + tags), trust score 0–100, badges New / Trusted / Super, Yatri points, Good Samaritan |
| Safety | Women safety mode, reports (auto-upheld at 3 independent reporters), RPF 182 / 139 shortcuts |
| Regroup | Groups of 2–6 tickets; plan preview; one click creates requests and runs matching |
| YatriBot | Groq chat, 30 messages/user/day, suggestion card → pre-filled request, offline fallback |
| Privacy | SHA-256 PNR hash, masked names, journeys purged 2 days after travel, account deletion |

---

## 3. Tech stack & architecture

| Layer | Technology |
|-------|-----------|
| Client | React 18, Vite, React Router v6, axios, plain CSS (per-component files, no UI kit) |
| Landing | HTML5, CSS3, vanilla JavaScript (served by Express at `/`) |
| API | Node.js, Express, express-validator, helmet, cors, morgan, express-rate-limit, swagger-ui-express |
| Data | MongoDB with Mongoose (10 models) |
| Auth & files | Supabase Auth + Supabase Storage |
| AI | Groq Chat Completions (`GROQ_MODEL`, default `openai/gpt-oss-120b`) |
| Tests | Jest, Supertest, mongodb-memory-server |

```mermaid
flowchart LR
  subgraph Browser
    L[Landing page<br/>HTML/CSS/JS]
    R[React app<br/>Vite + Router]
  end
  subgraph Express API
    MW[helmet · cors · json · morgan<br/>rate limit · requireAuth · validate]
    C[Controllers]
    S[Services<br/>matchEngine · trust · regroup<br/>yatriBot · retention]
    P[PnrProvider<br/>Mock / Http]
  end
  DB[(MongoDB)]
  SB[(Supabase<br/>Auth + Storage)]
  G[Groq LLM]

  L -- fetch JSON --> MW
  R -- axios + Bearer token --> MW
  R -- sign in / upload --> SB
  MW -- verify token --> SB
  MW --> C --> S --> DB
  C --> P
  S -- server-side only --> G
```

The full architecture and data-flow walkthrough is in [docs/viva-notes.md](docs/viva-notes.md).

---

## 4. Setup

### Prerequisites
- Node.js 18+ (developed on Node 24)
- MongoDB: a local `mongod` **or** a free MongoDB Atlas cluster
- Optional: a Supabase project and a Groq API key. Without them the app runs in demo mode: dev login, offline YatriBot, uploads disabled.

### Install
```bash
git clone <repo-url> yatswap && cd yatswap
npm run install:all          # root (concurrently) + server + client
```

### Environment
Copy both example files and fill in what you have:
```bash
cp server/.env.example server/.env
cp client/.env.example client/.env
```

**server/.env**

| Variable | Required | Notes |
|----------|----------|-------|
| `PORT` | no | default `5000` |
| `MONGODB_URI` | yes | e.g. `mongodb://127.0.0.1:27017/yatswap` or an Atlas URI |
| `CLIENT_ORIGIN` | yes | `http://localhost:5173` (comma-separate several) |
| `SUPABASE_URL` / `SUPABASE_SECRET_KEY` | for real auth | secret key (`sb_secret_…`) stays on the server; older projects can use `SUPABASE_SERVICE_ROLE_KEY` |
| `DEV_AUTH_BYPASS` | dev only | accepts `Bearer dev:<email>` tokens (demo login, Postman). Defaults to on only when Supabase isn't configured; set `true` locally to keep Postman working with Supabase on. Always refused when `NODE_ENV=production` |
| `GROQ_API_KEY` / `GROQ_MODEL` | for YatriBot AI | without a key YatriBot uses its offline rules |
| `BOT_DAILY_LIMIT` | no | default `30` |
| `PNR_PROVIDER` | no | `mock` (default) or `http` with `PNR_API_URL` / `PNR_API_KEY` |
| `RETENTION_DAYS` | no | default `2` |
| `MONGODB_TEST_URI` | no | test DB; blank = in-memory MongoDB |

**client/.env**

| Variable | Notes |
|----------|-------|
| `VITE_API_URL` | `/api` in development (Vite proxies to :5000) |
| `VITE_SUPABASE_URL` / `VITE_SUPABASE_PUBLISHABLE_KEY` | publishable key (`sb_publishable_…`, or legacy `VITE_SUPABASE_ANON_KEY`); leave blank for demo login. The app refuses to start if a secret key is put here |
| `VITE_AVATAR_BUCKET` / `VITE_TICKET_BUCKET` | default `avatars` / `tickets` |
| `VITE_LANDING_URL` | where the "Home" link points |

> Never put the Groq key or the Supabase secret key in `client/.env`; every `VITE_*` value ends up in the public bundle.

### Supabase + Groq (optional, recommended)
1. **Supabase project:** create a free one at [supabase.com](https://supabase.com). From **Project Settings → API Keys**, copy:
   - the Project URL into `SUPABASE_URL` (server) and `VITE_SUPABASE_URL` (client)
   - the **secret** key into `SUPABASE_SECRET_KEY` (server)
   - the **publishable** key into `VITE_SUPABASE_PUBLISHABLE_KEY` (client)
2. **Auth settings:**
   - **Authentication → URL Configuration:** set Site URL to `http://localhost:5173` and add it to the redirect URLs (plus your deployed URL later).
   - **Authentication → Providers → Email:** for a demo, turn **Confirm email** off. Supabase's built-in mailer only sends a few emails per hour, so sign-ups would otherwise wait for a confirmation mail.
   - **Optional:** for OTP codes, add `{{ .Token }}` to the Magic Link email template.
3. **Storage:** paste [`server/supabase/setup.sql`](server/supabase/setup.sql) into **SQL Editor** and run it. It creates the public `avatars` and `tickets` buckets, plus policies that let users write only to `<their user id>/…`.
4. **Groq:** create a free key at [console.groq.com](https://console.groq.com) and put it in `GROQ_API_KEY`.
5. **Verify and seed:**
   ```bash
   cd server
   npm run setup:supabase   # creates buckets if missing, then tests sign-in, uploads, policies and Groq
   npm run seed             # creates the 10 demo users in Supabase with password YatSwap@2026
   ```
   `npm run check:integrations` runs the same checks again at any time.

---

## 5. Running

```bash
npm run seed     # load the demo cast (wipes YatSwap collections)
npm run dev      # API on :5000 and React on :5173 together
```

| URL | What |
|-----|------|
| http://localhost:5000 | Landing page |
| http://localhost:5173 | React app |
| http://localhost:5000/api/docs | Swagger UI |
| http://localhost:5000/api/health | Health + integration status |

### Scripts

| Where | Command | Does |
|-------|---------|------|
| root | `npm run dev` | server + client concurrently |
| root | `npm run install:all` / `seed` / `test` / `build` | shortcuts to the packages below |
| server | `npm run dev` | nodemon (watches `src/`) |
| server | `npm start` | production start |
| server | `npm run seed` | demo data |
| server | `npm run purge` | run the retention job once |
| server | `npm run check:integrations` | test MongoDB, Supabase (sign-in, token check, upload policies) and Groq |
| server | `npm run setup:supabase` | same, and create the Storage buckets if missing |
| server | `npm test` | all Jest + Supertest tests |
| server | `npm run test:unit` | engine / trust / regroup / bot unit tests only |
| client | `npm run dev` / `npm run build` / `npm run preview` | Vite |

---

## 6. Demo accounts & walkthrough

`npm run seed` creates 10 passengers on the **Karnataka Express (12627)**, two days from today:

| Login email | Story |
|-------------|-------|
| `ananya@yatswap.demo` | Pregnant, has S4/22 **UB**, wants a lower → **direct swap** with Rajesh (priority assist) |
| `rajesh@yatswap.demo` | Has S4/20 **LB**, prefers upper |
| `meena@yatswap.demo` | Senior, S5/30 UB → wants LB ┐ |
| `suresh@yatswap.demo` | S5/28 LB → wants MB         ├ **3-way chain swap** |
| `fatima@yatswap.demo` | S5/29 MB → wants UB         ┘ |
| `debjani@yatswap.demo` | Women safety mode, S6/14 UB ⇄ **women-only** swap with Priya |
| `priya@yatswap.demo` | Women safety mode, S6/9 LB |
| `lakshmi@yatswap.demo` | Owns 3 tickets split over S6, S9, S3 → **family regroup** |
| `arjun@yatswap.demo` | S6/13, wants to move to S9 (helps the regroup) |
| `harpreet@yatswap.demo` | S6/15, wants to move to S3 (helps the regroup) |

- **With Supabase:** the seed creates real accounts with the password **`YatSwap@2026`**. Type the email and password on the login page; the accounts are not listed in the UI.
- **Without Supabase (local only):** the login page asks only for an email; enter any seeded email.
- The full list of accounts, PNRs and demo scripts is in [`DEMO_GUIDE.txt`](DEMO_GUIDE.txt).
- **Demo PNRs:** `1000000001`–`1000000016` are the seeded tickets; `1000000015` is RAC and `1000000016` is waitlisted. Any other 10-digit number generates a consistent mock ticket.

**Suggested demo (two browser windows, or switch accounts):**
1. Landing page: check PNR `1000000001`, send the contact form, switch language.
2. As **Ananya**, go to **Requests → Find match** and open the direct swap with the CoachMap.
3. Accept as Ananya, then as **Rajesh**. Chat; try sending a phone number to see it blocked.
4. Each types the other's 6-character code. The swap completes, berths update and Rajesh gets Good Samaritan.
5. Rate each other; the trust score changes immediately.
6. As **Meena**, open the 3-way chain. As **Lakshmi**, go to **Regroup → Regroup now**. As anyone, ask **YatriBot** "I need a lower berth".

---

## 7. API

Base URL `/api`. Every success is `{ "success": true, "data": … }`; every error is `{ "success": false, "message": "…", "errors": [{ "field", "message" }] }` with 400 / 401 / 403 / 404 / 409 / 422 / 429 / 500 as appropriate.

| Resource | Endpoints |
|----------|-----------|
| Public | `GET /health`, `GET /pnr/:pnr/preview`, `POST /contact` |
| Users | `GET · PUT · DELETE /users/me`, `GET /users/:id/public` |
| Journeys | `GET · POST /journeys`, `GET /journeys/lookup/:pnr`, `GET · PUT · DELETE /journeys/:id` |
| Requests | `GET · POST /requests`, `GET · PUT · DELETE /requests/:id` |
| Matches | `POST /matches/find/:requestId`, `GET /matches`, `GET /matches/:id`, `PATCH /matches/:id/accept · decline · complete`, `GET · POST /matches/:id/messages`, `POST /matches/:id/messages/:messageId/translate` |
| Ratings | `POST /ratings`, `GET /ratings/mine`, `GET /ratings/user/:userId`, `PUT · DELETE /ratings/:id` |
| Groups | `GET · POST /groups`, `GET · DELETE /groups/:id`, `POST /groups/:id/regroup` |
| Reports | `POST /reports`, `GET /reports/mine` |
| YatriBot | `POST /bot/chat`, `GET /bot/usage` |

- **Interactive docs:** http://localhost:5000/api/docs (OpenAPI 3: [`server/src/docs/openapi.js`](server/src/docs/openapi.js)).
- **Postman:** import [`docs/postman/YatSwap.postman_collection.json`](docs/postman/YatSwap.postman_collection.json). It has 63 requests in demo order, uses collection variables and includes test scripts. Run `npm run seed` first.
- **More detail:** [docs/api.md](docs/api.md).

---

## 8. Testing

```bash
cd server && npm test
```

| Suite | Covers |
|-------|--------|
| `tests/matchEngine.test.js` | edge rules, direct/chain/4-way, women safety, allowChain, priority ranking, one-request-per-match, declined exclusion, seeded scenario |
| `tests/trust.test.js` | trust formula and badges |
| `tests/regroup.test.js` | target coach choice, helper tie-break, `regroup` match type |
| `tests/yatriBot.test.js` | PII scrubbing, history limit, suggestion parsing, offline refusals |
| `tests/api.test.js` | Supertest over the real app: public routes, error shapes, auth, full CRUD, ownership (403), the complete register → journey → request → match → accept → chat → complete → rate → trust flow, chain swap, bot quota, retention |

The tests use `MONGODB_TEST_URI` if set; otherwise they start an in-memory MongoDB, so no setup is needed.

---

## 9. Deployment

| Piece | Suggested host | Settings |
|-------|----------------|----------|
| Database | MongoDB Atlas (M0 free) | allow the API host's IP; copy the SRV URI into `MONGODB_URI` |
| API + landing | Render / Railway (Node web service) | root `server`, build `npm install`, start `npm start`; env: `NODE_ENV=production`, `DEV_AUTH_BYPASS=false`, `CLIENT_ORIGIN=https://<client-domain>`, Supabase + Groq keys |
| React app | Vercel or Netlify | root `client`, build `npm run build`, output `dist`; env `VITE_API_URL=https://<api-domain>/api`, Supabase URL + publishable key. SPA rewrites are included (`client/vercel.json`, `client/public/_redirects`) |
| Auth/storage | Supabase | add the deployed client URL to the auth redirect list |

After deploying, run the seed once against Atlas (`MONGODB_URI=<atlas> npm run seed`) if you want demo data. Check `GET /api/health`: in production, `supabaseAuth` should read `configured`.

---

## 10. Project structure

```
yatswap/
├── package.json                 root scripts (concurrently)
├── client/                      React 18 + Vite
│   └── src/
│       ├── api/                 axios instance (Bearer token) + one function per endpoint
│       ├── context/             AuthContext (session + profile), ToastContext
│       ├── hooks/               useAuth, useApi, usePolling
│       ├── components/          26 reusable components (folder per component, own .css)
│       ├── pages/               Auth, Dashboard, Journeys, Requests, Matches, Regroup, Bot, Profile, About, NotFound
│       ├── lib/                 Supabase client + Storage upload helper
│       ├── utils/               constants, berth geometry, validators, formatters
│       └── styles/global.css    design tokens + layout helpers
├── server/                      Express + Mongoose
│   ├── public/landing/          index.html, styles.css, script.js
│   ├── src/
│   │   ├── app.js / server.js   middleware pipeline / process entry
│   │   ├── config/              env, db, supabase
│   │   ├── models/              User, Journey, SwapRequest, Match, Message, Rating, Group, Report, ContactMessage, BotUsage
│   │   ├── routes/ controllers/ validators/ middleware/
│   │   ├── services/            matchEngine, matchService, matchLifecycle, trust, regroup, yatriBot, groq, retention, pnr/
│   │   ├── docs/openapi.js      Swagger spec
│   │   ├── seed/                demo data, seed + purge scripts
│   │   └── utils/               ApiError, asyncHandler, berth, privacy, ownership …
│   └── tests/                   Jest + Supertest
└── docs/                        viva notes, rubric checklist, API, Postman, spec, screenshots
```

---

## 11. Further documentation

- [docs/viva-notes.md](docs/viva-notes.md): architecture, data flow, each rubric item, likely viva questions with answers
- [docs/rubric-checklist.md](docs/rubric-checklist.md): every rubric point mapped to files and features
- [docs/api.md](docs/api.md): API conventions and endpoint reference
- [docs/spec/](docs/spec/): requirements, design and task plan
- [docs/screenshots/](docs/screenshots/): UI screenshots
