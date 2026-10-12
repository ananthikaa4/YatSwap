# Implementation plan

The work was done in five phases, with a review after each.

## Phase 1: Foundation
- [x] Monorepo layout, root scripts, `.gitignore`, `.env.example` files
- [x] Express app with helmet, cors, json, morgan, rate limiters, 404 + central error handler, async wrapper, response envelope
- [x] MongoDB connection; 10 Mongoose models with validation, indexes, virtuals and hooks
- [x] Supabase server client + `requireAuth` (token verify, Mongo upsert, dev bypass)
- [x] PnrProvider interface, MockPnrProvider (fixtures + deterministic generator), HttpPnrProvider
- [x] Seed: 10 users producing direct, chain, women-only and regroup scenarios
- [x] Landing page: semantic HTML, responsive CSS, vanilla JS (i18n, accordion, validation, fetch)

## Phase 2: React app
- [x] Vite + React Router v6: protected / nested / param routes, NotFound
- [x] AuthContext (Supabase password + OTP, demo login), axios interceptor, useApi / useAuth
- [x] Component library in plain CSS, including CoachMap (CSS Grid per class)
- [x] Journeys CRUD (PNR lookup + manual), requests CRUD, profile with Supabase Storage avatar
- [x] Journeys / requests API with ownership checks and business rules

## Phase 3: Matching & trust
- [x] Pure matching engine (direct + chain + priority) with Jest tests
- [x] Matches API: find, accept, decline, on-board code confirmation, completion side-effects
- [x] Masked chat with safety filter; 4 s polling client
- [x] Ratings CRUD; trust score + badges; Good Samaritan
- [x] Matches list / detail UI, rating form, dashboard integration

## Phase 4: Assistant, regroup, safety
- [x] Groq client + YatriBot (prompt, PII scrubbing, suggestion parsing, offline fallback, daily quota)
- [x] Chat translation with caching
- [x] Regroup planner (pure, tested) + groups API + UI
- [x] Reports with shared-match check, cancel option, auto-uphold
- [x] Women-only match flag and safety card; About page (public layout)

## Phase 5: Quality & docs
- [x] Retention job + `npm run purge`
- [x] Swagger at `/api/docs`
- [x] Supertest integration tests including the full end-to-end flow
- [x] Postman collection (generated, verified end-to-end)
- [x] README, API reference, viva notes, rubric checklist, this spec
- [x] Responsive check with screenshots
