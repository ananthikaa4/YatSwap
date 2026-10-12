# YatSwap API reference

- **Base URL:** `http://localhost:5000/api`
- **Interactive docs:** `/api/docs` (Swagger UI); raw OpenAPI at `/api/docs.json`
- **Postman:** [`postman/YatSwap.postman_collection.json`](postman/YatSwap.postman_collection.json). Regenerate it with `node docs/postman/build-collection.js`.

## Conventions

**Authentication.** Send `Authorization: Bearer <token>`:
- **Production:** a Supabase access token. `requireAuth` verifies it with `supabase.auth.getUser(token)` and upserts the Mongo user on first use.
- **Development:** when Supabase keys are absent and `DEV_AUTH_BYPASS=true`, `dev:<email>` also works, e.g. `dev:ananya@yatswap.demo`.

**Envelope.**
```json
{ "success": true, "data": { } }
{ "success": false, "message": "Validation failed", "errors": [{ "field": "pnr", "message": "PNR must be exactly 10 digits" }] }
```

**Status codes.**

| Code | When |
|------|------|
| 200 / 201 | OK / created |
| 400 | malformed JSON |
| 401 | missing / invalid token |
| 403 | not your resource, or not a participant in the match |
| 404 | not found (including unknown routes) |
| 409 | conflicts with current state (duplicate seat, request already active, match already accepted…) |
| 422 | validation failed (express-validator or Mongoose schema, or a business rule) |
| 429 | rate limit, or YatriBot daily quota |
| 500 | unexpected error (stack trace only outside production) |

**Rate limits.**
- 600 requests per 15 minutes across `/api`.
- Public PNR preview and contact form: 40 per 10 minutes.
- YatriBot and translation: 10 per minute, plus 30 bot messages per user per day.

## Endpoints

### Public
| Method | Path | Notes |
|--------|------|-------|
| GET | `/health` | Mongo / Supabase / Groq / PNR provider status |
| GET | `/pnr/:pnr/preview` | train, class, status, eligibility only (no names, no berth) |
| POST | `/contact` | `{ name, email, subject?, message }` |

### Users
| Method | Path | Notes |
|--------|------|-------|
| GET | `/users/me` | profile + stats |
| PUT | `/users/me` | `displayName, gender, language, priorityCategory, womenSafetyMode, avatarUrl, phoneLast4` |
| DELETE | `/users/me` | deletes everything; live matches declined, co-passengers re-opened |
| GET | `/users/:id/public` | masked profile |

### Journeys
| Method | Path | Notes |
|--------|------|-------|
| GET | `/journeys/lookup/:pnr` | all passengers on the PNR, with `alreadyAdded` |
| POST | `/journeys` | `{ pnr, passengerIndex? }` or manual fields; seat unique across accounts (409) |
| GET | `/journeys?scope=upcoming\|past` | with each journey's live request |
| GET | `/journeys/:id` | + `requests`, `coachPeers` (berths open to swap, no identities) |
| PUT | `/journeys/:id` | `coach, berthNo, bookingStatus, ticketImageUrl`; 409 if in an accepted swap |
| DELETE | `/journeys/:id` | removes its requests; declines proposals |

### Requests
| Method | Path | Notes |
|--------|------|-------|
| POST | `/requests` | `{ journey, wantedBerthTypes[], wantedCoaches?, sameCoachOnly?, womenOnly?, allowChain?, reason? }` |
| GET | `/requests?status=` | populated journey + activeMatch |
| GET | `/requests/:id` | |
| PUT | `/requests/:id` | edit, or `{ "status": "cancelled" }` |
| DELETE | `/requests/:id` | |

### Matches
| Method | Path | Notes |
|--------|------|-------|
| POST | `/matches/find/:requestId` | runs the engine for that train + date; 201 match / 200 `{ match: null, message }` |
| GET | `/matches?status=` | |
| GET | `/matches/:id` | adds `me`, `receiveFrom`, `giveTo`, `ratedUserIds`; only your own `confirmCode` |
| PATCH | `/matches/:id/accept` | when everyone accepts → `accepted` |
| PATCH | `/matches/:id/decline` | → `declined`, all requests re-open, group never re-proposed |
| PATCH | `/matches/:id/complete` | `{ code }` of the passenger whose berth you take; all confirmed → `completed` |
| GET | `/matches/:id/messages?after=ISO` | `{ messages, canSend, status }` |
| POST | `/matches/:id/messages` | `{ text }`; phone / email / payment text → 422 |
| POST | `/matches/:id/messages/:messageId/translate` | to your profile language; cached; 503 without Groq |

### Ratings
| Method | Path | Notes |
|--------|------|-------|
| POST | `/ratings` | `{ match, toUser, score 1-5, tags[], comment }`; only after completion; one per pair per match |
| GET | `/ratings/mine` | |
| GET | `/ratings/user/:userId` | `{ summary: { average, count, tags }, ratings }` |
| PUT / DELETE | `/ratings/:id` | own ratings only; trust recomputed |

### Groups
| Method | Path | Notes |
|--------|------|-------|
| POST | `/groups` | `{ name, journeys[2-6] }`, your tickets, same train/date/class |
| GET | `/groups` | |
| GET | `/groups/:id` | + `plan` (target coach, movers, helpers) + `memberRequests` |
| POST | `/groups/:id/regroup` | creates/updates requests for movers, runs the engine |
| DELETE | `/groups/:id` | cancels its open regroup requests |

### Reports
| Method | Path | Notes |
|--------|------|-------|
| POST | `/reports` | `{ reported, match?, reason, details?, cancelMatch? }`; must share a match |
| GET | `/reports/mine` | |

### YatriBot
| Method | Path | Notes |
|--------|------|-------|
| POST | `/bot/chat` | `{ messages: [{ role, content }] }` → `{ reply, suggestion, source, usage }` |
| GET | `/bot/usage` | `{ used, limit, remaining }` |
