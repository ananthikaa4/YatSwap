# Rubric checklist

Every evaluation parameter mapped to where it lives in the code and what to show in the demo.
Totals: **40 marks** across 8 criteria.

| # | Criteria | Marks | Covered by |
|---|----------|-------|------------|
| 1 | Problem definition | 5 | README §1 + `/project` page |
| 2 | HTML & CSS | 5 | landing page (plain HTML/CSS) + React component CSS |
| 3 | JavaScript & AJAX | 5 | `landing/script.js` + axios layer in React |
| 4 | ReactJS | 6 | `client/src` components, router, context/hooks |
| 5 | Node.js | 6 | `server/src` Express app, routers, middleware |
| 6 | MongoDB & CRUD | 6 | `server/src/models` + controllers |
| 7 | Integration | 5 | Groq, PNR provider, Supabase, end-to-end tests |
| 8 | Documentation & viva | 3 | README, this file, viva notes, Swagger, Postman |

---

## 1. Problem definition (5)
*Problem relevance 2 · Objectives & scope 2 · Feasibility & innovation 1*

| Requirement | Where | Show |
|---|---|---|
| Problem relevance | `README.md` §1 "Problem"; `client/src/pages/Project/Project.jsx` section 01 (+ root causes) | `/project` |
| Objectives | README §1 objectives table (6 rows); Project section 02 (6 numbered cards) | `/project` |
| Scope (in / out / future) | README §1 "Scope"; Project section 03 (three columns) | `/project` |
| Feasibility (technical, operational, economic, legal) | README §1 "Feasibility"; Project section 04 | `/project` |
| Innovation: chain swaps, priority assist, YatriBot, verified swaps | README §1 "Innovation"; Project section 05 incl. the chain-swap figure | `/project` |

`/project` is reachable from the footer of every page and from the landing page footer
("About the project"). `/about` is a separate passenger-facing Privacy & safety page.

## 2. HTML & CSS (5)
*HTML structure & semantics 2 · CSS styling & responsive design 2 · Page layout 1*

| Requirement | Where |
|---|---|
| Semantic tags | `server/public/landing/index.html`: `header, nav, main, section, form, fieldset, legend, label, ol, ul, footer`; the PNR result builds `dl/dt/dd` at runtime (`script.js` → `renderPnrResult`) |
| More semantics in the app | `article` (BerthCard, Project), `aside` (dashboard panel, callouts), `section`, `figure/figcaption` (chain-swap diagram), `dl/dt/dd` (stats, berth details, feasibility), `time` (journey dates in BerthCard) |
| Heading hierarchy, alt text, aria, skip link | one `h1` per page, `h2`/`h3` below it; `aria-expanded`, `aria-controls`, `aria-live`, `aria-labelledby`; `.skip-link` in `AppLayout` and the landing page |
| CSS custom properties | `landing/styles.css` §1 and `client/src/styles/global.css` `:root`: colours, spacing scale, radii, shadows, type scale, z-layers |
| Self-hosted type, one system | Instrument Serif + Manrope in `client/public/fonts` and `landing/fonts`, declared with `@font-face`; `--font-display` / `--font-sans` |
| Flexbox | landing header/nav/hero actions; React `.row`, Navbar, BerthCard route, `.botw-*` |
| Grid | landing `.row-3`, footer; React `.grid-2/3`, `.split`, `.dash-stats`, `.dash-summary`, `.objective-grid`, `.scope-grid`, `CoachDiagram.css` (each bay/row is a CSS Grid) |
| Responsive breakpoints | `landing/styles.css` §13 (640 / 768 / 960 / max-639); client `global.css` (640 / 768 / 1024), `Navbar.css` (1100), `Dashboard.css` (640 / 768 / 1024), `BotWidget.css` (max-480, max-height 520) |
| Page layout | always-light beige/navy system; `AppLayout` (Navbar + Outlet + Footer), `PublicLayout`, `PageHeader` band, dashboard hero + two-column `.split` |
| Hover / focus / transitions | `.btn`, `.card`, `.berth-card:hover`, `.navbar-link::after` underline, `:focus-visible` 3px ring everywhere |
| Reduced motion respected | `@media (prefers-reduced-motion: reduce)` in `global.css` and `landing/styles.css` |
| No UI kit / Tailwind | `client/package.json` has no CSS framework; one `.css` file per component |

## 3. JavaScript & AJAX (5)
*JavaScript functionality 1 · DOM & event handling 2 · Validation & AJAX/JSON 2*

| Requirement | Where |
|---|---|
| Vanilla JS functionality | `landing/script.js`: `$`/`$$`/`el()` helpers, nav toggle, smooth scroll, FAQ accordion, back-to-top, sticky header, app-link rewriting from `/config.json` |
| DOM manipulation & events | same file: `addEventListener` for click/submit/keydown/scroll/change, `classList` toggles, nodes built with `el()`, `IntersectionObserver` for the hero, `requestAnimationFrame` camera drift for the 3D coach |
| Language switch from a JSON dictionary | `I18N` object (EN/HI/TA) + `applyLanguage()`; swaps text, `alt` and the `lang` attribute without reloading |
| Form validation, inline errors, no `alert()` | `initPnrCheck()` (exactly 10 digits, `aria-invalid`, `#pnrError`), `initContactForm()` (name, email regex, 1000-char message, live counter) |
| AJAX + JSON (fetch) | `GET /api/pnr/:pnr/preview` with spinner → result card → error state; `POST /api/contact` with JSON body and status handling |
| AJAX in React (axios) | `client/src/api/client.js` (instance, Bearer interceptor, envelope unwrapping, `getErrorMessage`), `api/endpoints.js` (10 API groups) |
| AJAX polling | `hooks/usePolling.js` + `components/ChatWindow` (every 4 s with an `?after=` cursor) |
| Async state handling | `hooks/useApi.js` (loading / error / data, stale-response guard), `hooks/useYatriBot.js` (send, retry, daily usage) |

## 4. ReactJS (6)
*Components & reusability 2 · Routing & navigation 2 · State/data binding 2*

| Requirement | Where |
|---|---|
| Reusable components (29 folders + `Icons.jsx`) | `client/src/components/*`: AppLayout, Avatar, BerthCard, BotWidget, Button, Card, ChatBubble, ChatWindow, Checkbox, ChoiceChips, CoachDiagram, EmptyState, ErrorBoundary, ErrorMessage, Footer, Icon, Input, Loader, MatchCard, Modal, Navbar, PageHeader, ProtectedRoute, PublicLayout, RatingStars, ReportModal, Select, Toast, TrustBadge, plus `Icons.jsx` |
| Page-level components | `client/src/pages/Journeys/TicketUpload.jsx`, `pages/Matches/RateForm.jsx` - owned by one feature, so they live with the page rather than in `components/` |
| Props, composition, children | `Card` (title/subtitle/actions/children), `BerthCard` (journey + actions slot), `Button` (variant/size/to/href/loading), `EmptyState` (icon/title/message/action) |
| React Router v6 | `client/src/App.jsx` |
| Protected routes | `components/ProtectedRoute` wraps the `/` layout route and remembers the target page |
| Nested routes + `<Outlet/>` | `journeys/`, `requests/`, `matches/` children inside `AppLayout` |
| Param routes | `/journeys/:id`, `/requests/:id/edit`, `/matches/:id` via `useParams` |
| Layout routes | `AppLayout` (signed in), `PublicLayout` (`/about`, `/project`) |
| Programmatic navigation & query params | `useNavigate` after save/delete, `useSearchParams` pre-filling `RequestForm` from a YatriBot suggestion |
| Context (global state) | `context/AuthContext.jsx` (Supabase session + Mongo profile), `context/ToastContext.jsx` |
| Custom hooks | `useAuth`, `useApi`, `usePolling`, `useYatriBot` |
| Controlled forms / two-way binding | `RequestForm.jsx`, `JourneyNew.jsx`, `Profile.jsx`, `Register.jsx` (state object + one `handleChange`) |
| Lifting state up | `ChoiceChips` (parent owns `value`), `Requests.jsx` filter tabs, `Regroup.jsx` selected group, `BotWidget` ↔ `useYatriBot` |
| Lists, keys, conditional rendering | journey/request/match lists keyed by `id`; loading / empty / error branches on every page |
| Effects & refs | `useEffect` for document titles, polling, scroll-to-bottom; `useRef` for focus management in `BotWidget` and the chat |

## 5. Node.js (6)
*HTTP server / REST API 2 · Routing & middleware 2 · Validation & error handling 2*

| Requirement | Where |
|---|---|
| HTTP server | `server/src/server.js` (listen, DB connect, graceful shutdown), `src/app.js` (Express app) |
| REST API, 41 operations | `server/src/routes/*.routes.js` with proper verbs (GET/POST/PUT/PATCH/DELETE) |
| Modular routers | `routes/index.js` mounts 11 feature routers: health, pnr, contact, users, journeys, requests, matches, ratings, bot, groups, reports |
| Middleware pipeline | `app.js`: helmet (CSP) → cors → json → morgan → static landing → Swagger → rate limit → routers → 404 → error handler |
| Custom middleware | `middleware/requireAuth.js`, `validate.js`, `notFound.js`, `errorHandler.js`, `rateLimiters.js` |
| Request validation | `validators/*.js` with express-validator, applied through `validate(rules)` → 422 with field errors |
| Central error handling | `middleware/errorHandler.js`: `ApiError`, Mongoose ValidationError → 422, CastError → 400, duplicate key → 409, bad JSON → 400, stack traces only outside production |
| Status codes 400/401/403/404/409/422/429/500 | `utils/ApiError.js`, all exercised in `tests/api.test.js` |
| Async wrapper | `utils/asyncHandler.js` (no `try/catch` in controllers) |
| Consistent response envelope | `utils/respond.js` → `{ success, data }` / `{ success, message, errors }` |
| Ownership / authorisation | `utils/ownership.js` (`assertOwner` → 403), `Match.hasParticipant` |
| Rate limiting | `middleware/rateLimiters.js`: API 600/15 min, public 40/10 min, bot 10/min |
| Background job | `services/retention.js` (journeys purged after travel, runs at boot and every 6 h) |
| API docs | Swagger UI at `/api/docs`, spec in `src/docs/openapi.js` |

## 6. MongoDB & CRUD (6)
*Database design & connectivity 2 · CRUD operations 3 · Data validation 1*

| Requirement | Where |
|---|---|
| Connectivity | `config/db.js` (Mongoose connect, retry, disconnect), `MONGODB_URI` in `server/.env`; health endpoint reports `mongo: connected` |
| 10 schemas | `server/src/models/*.js`: User, Journey, SwapRequest, Match, Message, Rating, Group, Report, ContactMessage, BotUsage |
| Relations (`ref` + `populate`) | Journey→User; SwapRequest→Journey/User/Match/Group; Match.participants→User/SwapRequest/Journey; Rating→Match/Users; Report→User/Match; Group→Journey |
| Indexes | `Journey {trainNo, journeyDate}` and unique `{pnrHash, passengerIndex}`; partial unique "one open request per journey"; `Rating` unique `{match, fromUser, toUser}`; `BotUsage` unique `{user, date}`; `Match {participants.user, status}` |
| Create | `POST /journeys`, `/requests`, `/matches/find/:id`, `/ratings`, `/groups`, `/reports`, `/contact` |
| Pagination | `?page` + `?limit` on `/journeys`, `/requests`, `/matches` (`utils/paginate.js`), opt-in so the array shape stays backwards compatible |
| Full write-up | [`docs/database.md`](database.md) - schema, relationships, indexes, endpoint table, validation rules, Atlas setup and live proof |
| Read | `GET` list + detail for journeys, requests, matches, ratings, groups, reports, `/users/me` |
| Update | `PUT /users/me`, `PUT /journeys/:id`, `PUT /requests/:id` (incl. cancel), `PATCH /matches/:id/accept|decline|complete`, `PUT /ratings/:id` |
| Delete | `DELETE /users/me` (account + cascade), `/journeys/:id`, `/requests/:id`, `/ratings/:id`, `/groups/:id` |
| Schema validation | `required`, `min`/`max`, `enum`, `match` regex, custom validators (berth must exist in the class, 2-4 participants, integer score, ≤ 4 tags) |
| Virtuals | `Journey.bay / berthLabel / isPast / eligibleForSwap`, `Match.allAccepted / chatOpen`, `User.needsLowerBerth` |
| Hooks | `User` pre-save (maskedName, badge), `Journey` pre-validate (derives berthType from geometry) |
| Statics / methods | `BotUsage.bumpToday` (atomic upsert), `User.toPublicProfile`, `Match.hasParticipant` |
| Aggregation | `services/trust.js` (average rating, no-show count), `rating.controller.js` (tag counts) |
| Seed / purge scripts | `npm run seed` (`src/seed/seed.js` + `demoData.js`), `npm run purge` (`src/seed/purge.js`) |

## 7. Integration (5)
*API integration 1 · Frontend-Backend 1 · Backend-Database 1 · End-to-end functionality 2*

| Requirement | Where |
|---|---|
| Third-party API: Groq LLM | `services/groq.js` + `services/yatriBot.js` → `POST /api/bot/chat`, chat translation; key stays server-side, PII stripped first, offline fallback |
| Third-party API: PNR provider | `services/pnr/PnrProvider.js` (interface), `MockPnrProvider.js`, `HttpPnrProvider.js`, selected by `PNR_PROVIDER` |
| Third-party API: Supabase Auth | client `lib/supabase.js` + `AuthContext`; server `config/supabase.js` + `requireAuth` (`auth.getUser`) |
| Third-party API: Supabase Storage | `client/src/lib/storage.js` → avatar (`Profile.jsx`), ticket screenshot (`TicketUpload.jsx`) |
| Frontend ↔ Backend | axios instance with Bearer interceptor + envelope unwrapping; Vite dev proxy `/api` → :5000; landing page uses `fetch` against the same API |
| Backend ↔ Database | Mongoose models and services; every controller reads/writes through them |
| 3D model integration | Sketchfab Viewer API loaded on demand behind the landing hero (SRI-pinned script, CSP allow-list), with a poster fallback |
| End-to-end flow | register → add journey → create request → match → accept → masked chat → confirm with codes → rate → trust updates: `tests/api.test.js` "end-to-end" block, Postman folders 2-6, and `DEMO_GUIDE.txt` TC-03 |
| Cross-cutting consistency | one error envelope, one auth scheme, one domain vocabulary shared by client (`utils/constants.js`) and server (`utils/constants.js`) |

## 8. Documentation & viva (3)
*Code quality & documentation 1 · Demonstration & viva 2*

| Requirement | Where |
|---|---|
| Clean, commented code | a header comment on every file explaining its role; JSDoc on services, hooks and helpers |
| Consistent structure | feature folders on the server, one folder per component on the client, one `.css` beside each component |
| README | setup, env table, run, seed, demo accounts, API, testing, deployment, project structure |
| Demo script | `DEMO_GUIDE.txt`: 13 test cases (TC-01…TC-13) with expected results |
| Viva preparation | `docs/viva-notes.md` (architecture diagrams, rubric walkthrough, likely questions) |
| API reference | Swagger UI `/api/docs`, `docs/api.md` |
| Postman collection | `docs/postman/YatSwap.postman_collection.json` (63 requests with test scripts) |
| Spec documents | `docs/spec/requirements.md`, `docs/spec/design.md` |
| Automated tests | `cd server && npm test` → 103 tests in 7 suites; `cd client && npm test` → 29 tests |
| Database write-up | `docs/database.md` |
| This checklist | `docs/rubric-checklist.md` |
