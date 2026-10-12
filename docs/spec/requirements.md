# Requirements

Acceptance criteria use the EARS style: *WHEN / IF / WHILE … THE SYSTEM SHALL …*

## R1 Landing page
**Story:** As a visitor, I want to understand YatSwap and check my PNR before signing up.
1. THE landing page SHALL use semantic HTML (header, nav, main, section, footer, form, fieldset, legend, label, ordered and unordered lists, and `dl/dt/dd` for the PNR result), a single h1, alt text and aria labels.
2. THE page SHALL be responsive at 360 px, 768 px and ≥ 1200 px. THE theme SHALL be light only - the warm beige palette is the brand - and THE page SHALL respect `prefers-reduced-motion`.
3. WHEN a user switches EN / HI / TA, THE page SHALL replace the text from a JSON dictionary without reloading.
4. IF the PNR is not exactly 10 digits, THEN THE page SHALL show an inline error and SHALL NOT call the API.
5. WHEN a valid PNR is submitted, THE page SHALL show a spinner, then the train, class and status, or an error message.
6. WHEN the contact form is valid, THE page SHALL POST JSON and show a success message, with no `alert()`.

## R2 Authentication
**Story:** As a passenger, I want to sign in securely with email + password or an email code.
1. THE client SHALL authenticate with Supabase (password, OTP / magic link) using only the public (publishable) key.
2. THE server SHALL verify every bearer token with `supabase.auth.getUser` and SHALL upsert a Mongo user on first login.
3. IF a token is missing or invalid, THEN THE API SHALL respond 401.
4. WHILE no session exists, THE client SHALL redirect protected routes to /login and return the user afterwards.

## R3 Journeys
**Story:** As a passenger, I want to add my ticket from its PNR.
1. WHEN a PNR is looked up, THE system SHALL return all passengers on it via the configured PnrProvider.
2. THE system SHALL store only a SHA-256 hash and the last 4 digits of the PNR.
3. IF a seat is already registered by any account, THEN THE system SHALL respond 409.
4. THE system SHALL derive the berth type from the berth number and class, and reject berths that don't exist (422).
5. THE user SHALL be able to list, view (with CoachMap), edit and delete their journeys; other users SHALL get 403.

## R4 Swap requests
1. THE system SHALL accept requests only for the user's own, confirmed (CNF), upcoming journeys.
2. THE system SHALL allow at most one open or matched request per journey (409).
3. Wanted berth types SHALL exist in the journey's class and SHALL NOT be only the current type.
4. IF women-only is requested by a user who is not female, THEN THE system SHALL respond 422.

## R5 Matching
1. WHEN matching runs, THE system SHALL consider only open requests on the same train and date and in the same class.
2. THE system SHALL propose direct swaps and chain swaps of 3–4 passengers, respecting coach, same-coach and women-only constraints.
3. THE system SHALL rank swaps that give a lower berth to a senior, pregnant or disabled passenger first, then shorter cycles.
4. Each request SHALL appear in at most one proposed match, even under concurrent calls.
5. WHEN a match is declined, THE system SHALL re-open all requests and SHALL NOT propose the same group again.

## R6 Consent, chat, confirmation
1. A match SHALL become accepted only when every participant accepts.
2. Only participants SHALL read or write a match and its chat (403 otherwise).
3. THE chat SHALL show masked names only and SHALL reject phone numbers, emails and payment talk (422).
4. THE client SHALL poll for new messages every 4 seconds.
5. WHEN every participant enters the code of the passenger whose berth they receive, THE system SHALL complete the match, update the journeys' berths and remind users to inform the TTE.

## R7 Ratings and trust
1. Ratings (1–5, up to 4 tags) SHALL be allowed only after completion, once per rater, ratee and match.
2. THE trust score SHALL be `50 + 5/swap (max 30) + (avg − 3) × 5 − 10/no-show − 15/upheld report`, clamped 0–100; badge < 60 new, 60–84 trusted, ≥ 85 super.
3. Giving a lower berth to a priority passenger SHALL award Good Samaritan and +20 Yatri points.

## R8 Family regroup
1. A user SHALL be able to group 2–6 of their journeys on the same train, date and class.
2. THE system SHALL choose the target coach that needs the fewest swaps (tie-break: available helpers), create requests for the movers, and run matching.

## R9 Safety and privacy
1. Users SHALL be able to report a passenger they were matched with, optionally cancelling the swap.
2. WHEN 3 different passengers report the same person, THE reports SHALL be upheld and trust recalculated.
3. Journey data SHALL be deleted 2 days after travel; users SHALL be able to delete their account.

## R10 YatriBot
1. THE bot SHALL be called only from the server; the Groq key SHALL never reach the client.
2. THE server SHALL send only the last 10 messages, with PNR, email, phone and the user's name removed.
3. THE bot SHALL reply in the user's language, refuse ticket transfer / resale / paid swaps, and refer users to IRCTC / 139.
4. IF the user describes a berth need, THEN THE response SHALL include a validated suggested request that pre-fills /requests/new.
5. Each user SHALL be limited to 30 messages per day (429).

## R11 Quality
1. All responses SHALL use `{ success, data }` / `{ success:false, message, errors }`, with correct status codes.
2. THE API SHALL be documented in Swagger at /api/docs and in a Postman collection.
3. Core logic and the main routes SHALL be covered by Jest + Supertest tests.
