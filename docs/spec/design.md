# Design

The architecture diagram, data flows and algorithm walkthroughs are in [../viva-notes.md](../viva-notes.md) §2–§5. This document records the design decisions.

## Components

| Component | Responsibility | Key files |
|---|---|---|
| Landing page | Marketing, PNR quick check, contact | `server/public/landing/*` |
| React SPA | All logged-in features | `client/src/*` |
| API gateway | Security headers, CORS, parsing, logging, rate limits | `server/src/app.js`, `middleware/rateLimiters.js` |
| Auth | Supabase token → `req.user` | `middleware/requireAuth.js`, `config/supabase.js` |
| Domain services | Matching, trust, regroup, bot, retention | `server/src/services/*` |
| Persistence | 10 Mongoose models | `server/src/models/*` |
| PNR adapter | Strategy pattern: Mock / Http | `services/pnr/*` |

## Data model

```mermaid
erDiagram
  USER ||--o{ JOURNEY : owns
  USER ||--o{ SWAP_REQUEST : makes
  JOURNEY ||--o{ SWAP_REQUEST : "has (≤1 live)"
  SWAP_REQUEST }o--o| MATCH : "activeMatch"
  MATCH ||--|{ PARTICIPANT : "2-4 (embedded)"
  PARTICIPANT }o--|| USER : user
  PARTICIPANT }o--|| SWAP_REQUEST : request
  PARTICIPANT }o--|| JOURNEY : journey
  MATCH ||--o{ MESSAGE : chat
  MATCH ||--o{ RATING : "after completion"
  USER ||--o{ RATING : "from / to"
  USER ||--o{ GROUP : owns
  GROUP }o--o{ JOURNEY : members
  USER ||--o{ REPORT : "reporter / reported"
  USER ||--o{ BOT_USAGE : "per day"
```

**Decisions:**
- **Participants are embedded in Match.** They're always read together, and the order matters: participant *i* receives participant *i+1*'s berth.
- **Berth snapshots are stored in the match**, so history survives after journeys are purged.
- **`trainNo` and `journeyDate` are copied onto SwapRequest**, so the matching pool query needs no join.
- **Unique index `{pnrHash, passengerIndex}`:** one seat, one account.
- **Partial unique index on SwapRequest:** one *open* request per journey.

## API design
- REST resources with one router per resource. Thin controllers; multi-document workflows live in services.
- Validation happens in three layers: client → express-validator → Mongoose.
- `ApiError` + `asyncHandler` + one `errorHandler` give consistent errors.
- Ownership is checked by `assertOwner` (403); matches are participant-only.

## Matching
- **Algorithm:** a directed graph with edges "wants berth of", searched for cycles of length 2–4 by bounded DFS, ranked by priority → length → score → age, then selected greedily.
- **Pure function:** `planMatches(nodes)`, unit-tested. The database side lives in `matchService`.
- **Concurrency:** a conditional `updateMany` claim, with rollback if it falls short.

## Client
- `AuthContext` holds the session and profile.
- The axios interceptor attaches the token and unwraps the envelope.
- `useApi` handles loading / error / data.
- Pages compose reusable components, with one CSS file per component and shared design tokens in `global.css`.
- Routing uses protected layout routes, nested children and params; `/about` (Privacy & safety) and `/project` (problem definition) sit under `PublicLayout`.

## Security
Covered in [../viva-notes.md](../viva-notes.md) §6:
- secrets are kept on the server;
- PNRs are hashed and names masked;
- the chat filter blocks phone numbers and payments;
- rate limits and the bot quota apply;
- retention purges old journey data.
