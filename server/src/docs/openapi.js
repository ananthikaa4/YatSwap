/**
 * OpenAPI 3 description of the YatSwap REST API.
 * Served by swagger-ui-express at /api/docs (UI) and /api/docs.json (raw).
 *
 * Small helper functions keep each path definition to a few lines.
 */
'use strict';

const {
  TRAVEL_CLASSES,
  BERTH_TYPES,
  BOOKING_STATUSES,
  LANGUAGES,
  GENDERS,
  PRIORITY_CATEGORIES,
  REQUEST_STATUSES,
  MATCH_STATUSES,
  MATCH_TYPES,
  RATING_TAGS,
  REPORT_REASONS,
} = require('../utils/constants');

/* ---------------- helpers ---------------- */
const ref = (name) => ({ $ref: `#/components/schemas/${name}` });
const ok = (schema, description = 'OK') => ({
  description,
  content: { 'application/json': { schema: { type: 'object', properties: { success: { type: 'boolean', example: true }, data: schema } } } },
});
const err = (description) => ({ description, content: { 'application/json': { schema: ref('Error') } } });
const json = (schema, example) => ({ required: true, content: { 'application/json': { schema, ...(example ? { example } : {}) } } });
const idParam = (name = 'id', description = 'MongoDB ObjectId') => ({ name, in: 'path', required: true, description, schema: { type: 'string', example: '6ac1e2999f2bf0bba9dd47f1' } });
const query = (name, schema, description) => ({ name, in: 'query', required: false, description, schema });

const E = {
  400: err('Bad request (malformed id or JSON)'),
  401: err('Missing or invalid bearer token'),
  403: err('Not your resource / not a participant'),
  404: err('Not found'),
  409: err('Conflict with the current state'),
  422: err('Validation failed'),
  429: err('Rate limit or daily quota exceeded'),
};

/** Build an operation object. */
function op(tag, summary, { description, auth = true, params = [], body, responses = {} } = {}) {
  return {
    tags: [tag],
    summary,
    ...(description ? { description } : {}),
    ...(auth ? { security: [{ bearerAuth: [] }] } : { security: [] }),
    ...(params.length ? { parameters: params } : {}),
    ...(body ? { requestBody: body } : {}),
    responses: { ...(auth ? { 401: E[401] } : {}), ...responses },
  };
}

const berth = { type: 'object', properties: { coach: { type: 'string', example: 'S4' }, berthNo: { type: 'integer', example: 22 }, berthType: { type: 'string', enum: BERTH_TYPES } } };

/* ---------------- document ---------------- */
module.exports = {
  openapi: '3.0.3',
  info: {
    title: 'YatSwap API',
    version: '1.0.0',
    description: [
      'REST API for YatSwap - verified, consent-based berth swapping for Indian Railways passengers.',
      '',
      '**Auth:** send `Authorization: Bearer <Supabase access token>`. In development (DEV_AUTH_BYPASS=true and no Supabase keys) you can use `Bearer dev:<email>`, e.g. `dev:ananya@yatswap.demo` after `npm run seed`.',
      '',
      '**Envelope:** success `{ success: true, data }`, error `{ success: false, message, errors: [{ field, message }] }`.',
    ].join('\n'),
  },
  servers: [{ url: '/api', description: 'This server' }],
  tags: [
    { name: 'Public', description: 'No login required (landing page)' },
    { name: 'Users', description: 'The logged-in user’s own profile' },
    { name: 'Journeys', description: 'Tickets (PNR is only stored as a SHA-256 hash)' },
    { name: 'Requests', description: 'Swap requests' },
    { name: 'Matches', description: 'Matching engine, consent workflow and masked chat' },
    { name: 'Ratings', description: 'Ratings after a completed swap; feed the trust score' },
    { name: 'Groups', description: 'Family regroup' },
    { name: 'Reports', description: 'Safety reports' },
    { name: 'YatriBot', description: 'AI assistant (Groq), server-side only' },
  ],
  components: {
    securitySchemes: { bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'Supabase JWT or dev:<email>' } },
    schemas: {
      Error: {
        type: 'object',
        properties: {
          success: { type: 'boolean', example: false },
          message: { type: 'string', example: 'Validation failed' },
          errors: { type: 'array', items: { type: 'object', properties: { field: { type: 'string' }, message: { type: 'string' } } } },
        },
      },
      User: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          email: { type: 'string' },
          displayName: { type: 'string' },
          maskedName: { type: 'string', example: 'Ananya S.' },
          gender: { type: 'string', enum: GENDERS },
          language: { type: 'string', enum: LANGUAGES },
          priorityCategory: { type: 'string', enum: PRIORITY_CATEGORIES },
          womenSafetyMode: { type: 'boolean' },
          trustScore: { type: 'integer', minimum: 0, maximum: 100 },
          badge: { type: 'string', enum: ['new', 'trusted', 'super'] },
          yatriPoints: { type: 'integer' },
          completedSwaps: { type: 'integer' },
          avatarUrl: { type: 'string' },
        },
      },
      UserUpdate: {
        type: 'object',
        properties: {
          displayName: { type: 'string', minLength: 2, maxLength: 60 },
          gender: { type: 'string', enum: [...GENDERS, ''] },
          language: { type: 'string', enum: LANGUAGES },
          priorityCategory: { type: 'string', enum: PRIORITY_CATEGORIES },
          womenSafetyMode: { type: 'boolean' },
          avatarUrl: { type: 'string', format: 'uri' },
          phoneLast4: { type: 'string', pattern: '^\\d{4}$' },
        },
      },
      Journey: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          trainNo: { type: 'string', example: '12627' },
          trainName: { type: 'string', example: 'Karnataka Express' },
          journeyDate: { type: 'string', format: 'date-time' },
          travelClass: { type: 'string', enum: TRAVEL_CLASSES },
          coach: { type: 'string', example: 'S4' },
          berthNo: { type: 'integer', example: 22 },
          berthType: { type: 'string', enum: BERTH_TYPES },
          fromStn: { type: 'string', example: 'SBC' },
          toStn: { type: 'string', example: 'NDLS' },
          bookingStatus: { type: 'string', enum: BOOKING_STATUSES },
          pnrLast4: { type: 'string', example: '0001' },
          berthLabel: { type: 'string', example: 'S4/22 (UB)' },
          bay: { type: 'integer', example: 3 },
          eligibleForSwap: { type: 'boolean' },
          ticketImageUrl: { type: 'string' },
        },
      },
      JourneyCreate: {
        oneOf: [
          { type: 'object', required: ['pnr'], properties: { pnr: { type: 'string', pattern: '^\\d{10}$', example: '1000000001' }, passengerIndex: { type: 'integer', minimum: 0, maximum: 5 } } },
          {
            type: 'object',
            required: ['trainNo', 'trainName', 'journeyDate', 'travelClass', 'coach', 'berthNo', 'fromStn', 'toStn'],
            properties: {
              trainNo: { type: 'string', example: '12627' },
              trainName: { type: 'string' },
              journeyDate: { type: 'string', format: 'date' },
              travelClass: { type: 'string', enum: TRAVEL_CLASSES },
              coach: { type: 'string' },
              berthNo: { type: 'integer' },
              fromStn: { type: 'string' },
              toStn: { type: 'string' },
              bookingStatus: { type: 'string', enum: BOOKING_STATUSES },
            },
          },
        ],
      },
      SwapRequest: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          journey: ref('Journey'),
          wantedBerthTypes: { type: 'array', items: { type: 'string', enum: BERTH_TYPES } },
          wantedCoaches: { type: 'array', items: { type: 'string' } },
          sameCoachOnly: { type: 'boolean' },
          womenOnly: { type: 'boolean' },
          allowChain: { type: 'boolean' },
          reason: { type: 'string' },
          status: { type: 'string', enum: REQUEST_STATUSES },
          activeMatch: { type: 'string', nullable: true },
        },
      },
      SwapRequestCreate: {
        type: 'object',
        required: ['journey', 'wantedBerthTypes'],
        properties: {
          journey: { type: 'string' },
          wantedBerthTypes: { type: 'array', minItems: 1, items: { type: 'string', enum: BERTH_TYPES }, example: ['LB', 'SL'] },
          wantedCoaches: { type: 'array', items: { type: 'string' }, example: ['S4'] },
          sameCoachOnly: { type: 'boolean' },
          womenOnly: { type: 'boolean' },
          allowChain: { type: 'boolean', default: true },
          reason: { type: 'string', maxLength: 200 },
        },
      },
      Participant: {
        type: 'object',
        properties: {
          user: { type: 'object', properties: { id: { type: 'string' }, maskedName: { type: 'string' }, trustScore: { type: 'integer' }, badge: { type: 'string' } } },
          givesBerth: berth,
          getsBerth: berth,
          accepted: { type: 'boolean' },
          confirmedOnBoard: { type: 'boolean' },
          isMe: { type: 'boolean' },
          confirmCode: { type: 'string', description: 'Only present on YOUR participant entry', example: 'K7Q2MZ' },
        },
      },
      Match: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          type: { type: 'string', enum: MATCH_TYPES },
          status: { type: 'string', enum: MATCH_STATUSES },
          trainNo: { type: 'string' },
          journeyDate: { type: 'string', format: 'date-time' },
          travelClass: { type: 'string' },
          participants: { type: 'array', items: ref('Participant') },
          score: { type: 'integer' },
          summary: { type: 'string', example: 'Direct swap: S4/22 UB ⇄ S4/20 LB' },
          servesPriority: { type: 'boolean' },
          womenOnly: { type: 'boolean' },
          me: ref('Participant'),
          receiveFrom: ref('Participant'),
          giveTo: ref('Participant'),
          ratedUserIds: { type: 'array', items: { type: 'string' } },
        },
      },
      Message: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          text: { type: 'string' },
          isSystem: { type: 'boolean' },
          language: { type: 'string' },
          sender: { type: 'object', properties: { id: { type: 'string' }, maskedName: { type: 'string' } } },
          createdAt: { type: 'string', format: 'date-time' },
        },
      },
      Rating: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          match: { type: 'string' },
          fromUser: { type: 'string' },
          toUser: { type: 'string' },
          score: { type: 'integer', minimum: 1, maximum: 5 },
          tags: { type: 'array', items: { type: 'string', enum: RATING_TAGS } },
          comment: { type: 'string' },
        },
      },
      Group: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          name: { type: 'string' },
          journeys: { type: 'array', items: ref('Journey') },
          targetCoach: { type: 'string' },
          plan: {
            type: 'object',
            properties: {
              targetCoach: { type: 'string' },
              swapsNeeded: { type: 'integer' },
              together: { type: 'boolean' },
              movers: { type: 'array', items: { type: 'object' } },
            },
          },
        },
      },
    },
  },
  paths: {
    /* ---------- public ---------- */
    '/health': { get: op('Public', 'Liveness and integration status', { auth: false, responses: { 200: ok({ type: 'object' }) } }) },
    '/pnr/{pnr}/preview': {
      get: op('Public', 'Public PNR preview (train, class, status only)', {
        auth: false,
        params: [{ name: 'pnr', in: 'path', required: true, schema: { type: 'string', pattern: '^\\d{10}$', example: '1000000001' } }],
        responses: { 200: ok({ type: 'object' }), 422: E[422], 429: E[429] },
      }),
    },
    '/contact': {
      post: op('Public', 'Landing page contact form', {
        auth: false,
        body: json(
          { type: 'object', required: ['name', 'email', 'message'], properties: { name: { type: 'string' }, email: { type: 'string', format: 'email' }, message: { type: 'string', minLength: 10 } } },
          { name: 'Ravi Kumar', email: 'ravi@example.com', message: 'Can YatSwap work on my route?' }
        ),
        responses: { 201: ok({ type: 'object' }, 'Saved'), 422: E[422], 429: E[429] },
      }),
    },

    /* ---------- users ---------- */
    '/users/me': {
      get: op('Users', 'My profile (created on first login)', { responses: { 200: ok(ref('User')) } }),
      put: op('Users', 'Update my profile', { body: json(ref('UserUpdate')), responses: { 200: ok(ref('User')), 422: E[422] } }),
      delete: op('Users', 'Delete my account and all my data', { responses: { 200: ok({ type: 'object' }) } }),
    },
    '/users/{id}/public': { get: op('Users', 'Masked public profile of a passenger', { params: [idParam()], responses: { 200: ok({ type: 'object' }), 404: E[404], 422: E[422] } }) },

    /* ---------- journeys ---------- */
    '/journeys': {
      get: op('Journeys', 'List my journeys', { params: [query('scope', { type: 'string', enum: ['upcoming', 'past'] })], responses: { 200: ok({ type: 'array', items: ref('Journey') }) } }),
      post: op('Journeys', 'Add a journey by PNR or manually', {
        description: 'With `pnr`, details come from the configured PnrProvider. Otherwise all manual fields are required.',
        body: json(ref('JourneyCreate'), { pnr: '1000000001' }),
        responses: { 201: ok(ref('Journey'), 'Created'), 409: E[409], 422: E[422] },
      }),
    },
    '/journeys/lookup/{pnr}': {
      get: op('Journeys', 'Preview all passengers on a PNR before saving', {
        params: [{ name: 'pnr', in: 'path', required: true, schema: { type: 'string', example: '1000000001' } }],
        responses: { 200: ok({ type: 'object' }), 422: E[422] },
      }),
    },
    '/journeys/{id}': {
      get: op('Journeys', 'Journey detail + coach peers for the CoachMap', { params: [idParam()], responses: { 200: ok(ref('Journey')), 403: E[403], 404: E[404] } }),
      put: op('Journeys', 'Update coach / berth / status / ticket image', {
        params: [idParam()],
        body: json({ type: 'object', properties: { coach: { type: 'string' }, berthNo: { type: 'integer' }, bookingStatus: { type: 'string', enum: BOOKING_STATUSES }, ticketImageUrl: { type: 'string' } } }),
        responses: { 200: ok(ref('Journey')), 403: E[403], 404: E[404], 409: E[409], 422: E[422] },
      }),
      delete: op('Journeys', 'Delete a journey (and its requests)', { params: [idParam()], responses: { 200: ok({ type: 'object' }), 403: E[403], 404: E[404], 409: E[409] } }),
    },

    /* ---------- requests ---------- */
    '/requests': {
      get: op('Requests', 'List my swap requests', { params: [query('status', { type: 'string', enum: REQUEST_STATUSES })], responses: { 200: ok({ type: 'array', items: ref('SwapRequest') }) } }),
      post: op('Requests', 'Create a swap request', { body: json(ref('SwapRequestCreate')), responses: { 201: ok(ref('SwapRequest'), 'Created'), 403: E[403], 409: E[409], 422: E[422] } }),
    },
    '/requests/{id}': {
      get: op('Requests', 'Get one request', { params: [idParam()], responses: { 200: ok(ref('SwapRequest')), 403: E[403], 404: E[404] } }),
      put: op('Requests', 'Edit a request, or cancel it with { "status": "cancelled" }', { params: [idParam()], body: json({ type: 'object' }), responses: { 200: ok(ref('SwapRequest')), 403: E[403], 409: E[409], 422: E[422] } }),
      delete: op('Requests', 'Delete a request', { params: [idParam()], responses: { 200: ok({ type: 'object' }), 403: E[403], 404: E[404], 409: E[409] } }),
    },

    /* ---------- matches ---------- */
    '/matches/find/{requestId}': {
      post: op('Matches', 'Run the matching engine for this request’s train + date', {
        description: 'Builds a graph of open requests and proposes direct swaps and 3-4 person chains (priority passengers first). 201 with the match if this request was matched; 200 with `{ match: null, message }` otherwise.',
        params: [idParam('requestId')],
        responses: { 200: ok({ type: 'object' }), 201: ok(ref('Match'), 'Match created'), 403: E[403], 409: E[409], 422: E[422] },
      }),
    },
    '/matches': { get: op('Matches', 'My matches', { params: [query('status', { type: 'string', enum: MATCH_STATUSES })], responses: { 200: ok({ type: 'array', items: ref('Match') }) } }) },
    '/matches/{id}': { get: op('Matches', 'Match detail (participants only)', { params: [idParam()], responses: { 200: ok(ref('Match')), 403: E[403], 404: E[404] } }) },
    '/matches/{id}/accept': { patch: op('Matches', 'Accept (consent)', { params: [idParam()], responses: { 200: ok(ref('Match')), 403: E[403], 409: E[409], 422: E[422] } }) },
    '/matches/{id}/decline': { patch: op('Matches', 'Decline / back out (re-opens everyone’s requests)', { params: [idParam()], responses: { 200: ok(ref('Match')), 403: E[403], 409: E[409] } }) },
    '/matches/{id}/complete': {
      patch: op('Matches', 'On-board confirmation with the code of the passenger whose berth you receive', {
        params: [idParam()],
        body: json({ type: 'object', required: ['code'], properties: { code: { type: 'string', example: 'K7Q2MZ' } } }),
        responses: { 200: ok(ref('Match')), 403: E[403], 409: E[409], 422: E[422] },
      }),
    },
    '/matches/{id}/messages': {
      get: op('Matches', 'Masked chat history (poll with ?after=)', {
        params: [idParam(), query('after', { type: 'string', format: 'date-time' }, 'Only messages newer than this')],
        responses: { 200: ok({ type: 'object', properties: { messages: { type: 'array', items: ref('Message') }, canSend: { type: 'boolean' } } }), 403: E[403] },
      }),
      post: op('Matches', 'Send a chat message (phone numbers, emails and payments are blocked)', {
        params: [idParam()],
        body: json({ type: 'object', required: ['text'], properties: { text: { type: 'string', maxLength: 500 } } }, { text: 'Namaste! I am near the door of S4.' }),
        responses: { 201: ok(ref('Message'), 'Sent'), 403: E[403], 409: E[409], 422: E[422] },
      }),
    },
    '/matches/{id}/messages/{messageId}/translate': {
      post: op('Matches', 'Translate a message into my language (Groq, cached)', { params: [idParam(), idParam('messageId')], responses: { 200: ok({ type: 'object' }), 403: E[403], 404: E[404], 503: err('Groq not configured') } }),
    },

    /* ---------- ratings ---------- */
    '/ratings': {
      post: op('Ratings', 'Rate a co-passenger after a completed swap', {
        body: json(
          { type: 'object', required: ['match', 'toUser', 'score'], properties: { match: { type: 'string' }, toUser: { type: 'string' }, score: { type: 'integer', minimum: 1, maximum: 5 }, tags: { type: 'array', items: { type: 'string', enum: RATING_TAGS } }, comment: { type: 'string' } } },
          { match: '<matchId>', toUser: '<userId>', score: 5, tags: ['helpful'], comment: 'Very kind' }
        ),
        responses: { 201: ok({ type: 'object' }, 'Created; returns the updated trust score'), 403: E[403], 409: E[409], 422: E[422] },
      }),
    },
    '/ratings/mine': { get: op('Ratings', 'Ratings I have given', { responses: { 200: ok({ type: 'array', items: ref('Rating') }) } }) },
    '/ratings/user/{userId}': { get: op('Ratings', 'Ratings and summary for a passenger', { params: [idParam('userId')], responses: { 200: ok({ type: 'object' }) } }) },
    '/ratings/{id}': {
      put: op('Ratings', 'Edit my rating', { params: [idParam()], body: json({ type: 'object' }), responses: { 200: ok(ref('Rating')), 403: E[403], 404: E[404] } }),
      delete: op('Ratings', 'Delete my rating', { params: [idParam()], responses: { 200: ok({ type: 'object' }), 403: E[403], 404: E[404] } }),
    },

    /* ---------- groups ---------- */
    '/groups': {
      get: op('Groups', 'My groups', { responses: { 200: ok({ type: 'array', items: ref('Group') }) } }),
      post: op('Groups', 'Create a group from my journeys (same train, date, class)', {
        body: json({ type: 'object', required: ['name', 'journeys'], properties: { name: { type: 'string' }, journeys: { type: 'array', minItems: 2, maxItems: 6, items: { type: 'string' } } } }),
        responses: { 201: ok(ref('Group'), 'Created'), 403: E[403], 409: E[409], 422: E[422] },
      }),
    },
    '/groups/{id}': {
      get: op('Groups', 'Group detail with regroup plan preview', { params: [idParam()], responses: { 200: ok(ref('Group')), 403: E[403], 404: E[404] } }),
      delete: op('Groups', 'Delete group (cancels its open regroup requests)', { params: [idParam()], responses: { 200: ok({ type: 'object' }), 403: E[403] } }),
    },
    '/groups/{id}/regroup': { post: op('Groups', 'Create requests for movers and run the engine', { params: [idParam()], responses: { 200: ok({ type: 'object' }), 403: E[403], 404: E[404] } }) },

    /* ---------- reports ---------- */
    '/reports': {
      post: op('Reports', 'Report a passenger you were matched with', {
        body: json({ type: 'object', required: ['reported', 'reason'], properties: { reported: { type: 'string' }, match: { type: 'string' }, reason: { type: 'string', enum: REPORT_REASONS }, details: { type: 'string' }, cancelMatch: { type: 'boolean' } } }),
        responses: { 201: ok({ type: 'object' }, 'Created'), 403: E[403], 409: E[409], 422: E[422] },
      }),
    },
    '/reports/mine': { get: op('Reports', 'Reports I have filed', { responses: { 200: ok({ type: 'array', items: { type: 'object' } }) } }) },

    /* ---------- bot ---------- */
    '/bot/chat': {
      post: op('YatriBot', 'Ask YatriBot (last 10 messages are used; 30/day)', {
        description: 'PNRs, emails, phone numbers and your name are stripped before anything is sent to Groq. Replies may include `suggestion` - a draft swap request.',
        body: json(
          { type: 'object', required: ['messages'], properties: { messages: { type: 'array', items: { type: 'object', properties: { role: { type: 'string', enum: ['user', 'assistant'] }, content: { type: 'string' } } } } } },
          { messages: [{ role: 'user', content: 'I am a senior citizen and need a lower berth' }] }
        ),
        responses: { 200: ok({ type: 'object' }), 422: E[422], 429: E[429] },
      }),
    },
    '/bot/usage': { get: op('YatriBot', 'Today’s YatriBot usage', { responses: { 200: ok({ type: 'object' }) } }) },
  },
};
