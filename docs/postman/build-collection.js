/**
 * Generates YatSwap.postman_collection.json (Postman v2.1).
 *
 *   node docs/postman/build-collection.js
 *
 * Requests are listed in demo order. Run `npm run seed` first, then use
 * Postman's Collection Runner: test scripts store ids (request, match,
 * codes, rating...) in collection variables so later requests reuse them.
 * Tokens use the dev auth bypass (DEV_AUTH_BYPASS=true, no Supabase keys).
 */
'use strict';

const fs = require('fs');
const path = require('path');

/* ---------- tiny DSL ---------- */
const test = (lines) => ({ listen: 'test', script: { type: 'text/javascript', exec: lines } });
const expectStatus = (code) => [`pm.test('status ${code}', () => pm.response.to.have.status(${code}));`];
const save = (name, expr) => [`const json = pm.response.json();`, `if (json.success) pm.collectionVariables.set('${name}', ${expr});`];

/** Accept any of several status codes (e.g. 200 or 201 for idempotent "find"). */
const expectOneOf = (codes) => [`pm.test('status ${codes.join(' or ')}', () => pm.expect(${JSON.stringify(codes)}).to.include(pm.response.code));`];

function req(name, method, url, { token = 'tokenA', body, status = 200, statuses, tests = [], description } = {}) {
  const urlRaw = `{{baseUrl}}${url}`;
  const [pathPart, queryPart] = url.split('?');
  return {
    name,
    ...(description ? { description } : {}),
    event: [test([...(statuses ? expectOneOf(statuses) : expectStatus(status)), ...tests])],
    request: {
      method,
      ...(token ? { auth: { type: 'bearer', bearer: [{ key: 'token', value: `{{${token}}}`, type: 'string' }] } } : { auth: { type: 'noauth' } }),
      header: body ? [{ key: 'Content-Type', value: 'application/json' }] : [],
      ...(body ? { body: { mode: 'raw', raw: JSON.stringify(body, null, 2), options: { raw: { language: 'json' } } } } : {}),
      url: {
        raw: urlRaw,
        host: ['{{baseUrl}}'],
        path: pathPart.split('/').filter(Boolean),
        ...(queryPart ? { query: queryPart.split('&').map((kv) => ({ key: kv.split('=')[0], value: kv.split('=')[1] })) } : {}),
      },
    },
  };
}
const folder = (name, description, item) => ({ name, description, item });

/* ---------- collection ---------- */
const collection = {
  info: {
    name: 'YatSwap API',
    description:
      'Demo-ordered collection for the YatSwap REST API.\n\n1. `cd server && npm run seed`\n2. `npm run dev`\n3. Run the folders in order (Collection Runner works).\n\nTokens are dev-bypass tokens (`dev:<email>`). With Supabase configured, replace them with real access tokens.',
    schema: 'https://schema.getpostman.com/json/collection/v2.1.0/collection.json',
  },
  variable: [
    { key: 'baseUrl', value: 'http://localhost:5000/api' },
    { key: 'tokenA', value: 'dev:ananya@yatswap.demo' },
    { key: 'tokenB', value: 'dev:rajesh@yatswap.demo' },
    { key: 'tokenL', value: 'dev:lakshmi@yatswap.demo' },
    { key: 'tokenD', value: 'dev:debjani@yatswap.demo' },
    { key: 'tokenNew', value: 'dev:postman.tester@example.com' },
    { key: 'journeyId', value: '' },
    { key: 'requestIdA', value: '' },
    { key: 'newRequestId', value: '' },
    { key: 'matchId', value: '' },
    { key: 'codeA', value: '' },
    { key: 'codeB', value: '' },
    { key: 'userIdA', value: '' },
    { key: 'userIdB', value: '' },
    { key: 'ratingId', value: '' },
    { key: 'groupId', value: '' },
    { key: 'messageId', value: '' },
  ],
  item: [
    folder('1. Public', 'No authentication - used by the landing page.', [
      req('Health check', 'GET', '/health', { token: null, tests: [`pm.test('mongo connected', () => pm.expect(pm.response.json().data.services.mongo).to.eql('connected'));`] }),
      req('PNR preview (confirmed)', 'GET', '/pnr/1000000001/preview', { token: null }),
      req('PNR preview (RAC - not eligible)', 'GET', '/pnr/1000000015/preview', { token: null, tests: [`pm.test('not eligible', () => pm.expect(pm.response.json().data.eligibleForSwap).to.be.false);`] }),
      req('PNR preview - invalid (422)', 'GET', '/pnr/12345/preview', { token: null, status: 422 }),
      req('Contact form', 'POST', '/contact', { token: null, status: 201, body: { name: 'Postman Tester', email: 'tester@example.com', message: 'Hello from the Postman collection!' } }),
      req('Contact form - invalid (422)', 'POST', '/contact', { token: null, status: 422, body: { name: 'A', email: 'bad', message: 'short' } }),
      req('Unknown route (404)', 'GET', '/nope', { token: null, status: 404 }),
    ]),

    folder('2. Users', 'Profile of the logged-in user. First call creates the Mongo profile.', [
      req('No token (401)', 'GET', '/users/me', { token: null, status: 401 }),
      req('My profile (Ananya)', 'GET', '/users/me', { tests: save('userIdA', 'json.data.id') }),
      req('My profile (Rajesh)', 'GET', '/users/me', { token: 'tokenB', tests: save('userIdB', 'json.data.id') }),
      req('New user - first login creates profile', 'GET', '/users/me', { token: 'tokenNew' }),
      req('Update profile', 'PUT', '/users/me', { token: 'tokenNew', body: { displayName: 'Postman Tester', language: 'hi', gender: 'female' } }),
      req('Update profile - invalid language (422)', 'PUT', '/users/me', { token: 'tokenNew', status: 422, body: { language: 'xx' } }),
    ]),

    folder('3. Journeys', 'CRUD on tickets. Only a SHA-256 hash of the PNR is stored.', [
      req('Lookup PNR passengers', 'GET', '/journeys/lookup/4829103746', { token: 'tokenNew' }),
      req('Create journey by PNR', 'POST', '/journeys', { token: 'tokenNew', status: 201, body: { pnr: '4829103746' }, tests: save('journeyId', 'json.data.id') }),
      req('Create same seat again (409)', 'POST', '/journeys', { token: 'tokenNew', status: 409, body: { pnr: '4829103746' } }),
      req('Create manual journey', 'POST', '/journeys', {
        token: 'tokenNew',
        status: 201,
        body: { trainNo: '12615', trainName: 'Grand Trunk Express', journeyDate: '2030-01-15', travelClass: '3A', coach: 'B3', berthNo: 33, fromStn: 'MAS', toStn: 'NDLS' },
      }),
      req('Create manual - invalid berth (422)', 'POST', '/journeys', {
        token: 'tokenNew',
        status: 422,
        body: { trainNo: '12615', trainName: 'Grand Trunk Express', journeyDate: '2030-01-15', travelClass: '3A', coach: 'B3', berthNo: 99, fromStn: 'MAS', toStn: 'NDLS' },
      }),
      req('List my journeys', 'GET', '/journeys?scope=upcoming', { token: 'tokenNew' }),
      req('Get journey', 'GET', '/journeys/{{journeyId}}', { token: 'tokenNew' }),
      req("Get someone else's journey (403)", 'GET', '/journeys/{{journeyId}}', { token: 'tokenA', status: 403 }),
      req('Update berth', 'PUT', '/journeys/{{journeyId}}', { token: 'tokenNew', body: { berthNo: 1 } }),
    ]),

    folder('4. Requests', 'Swap requests. The Postman journey (PNR 4829103746) is a CC chair-car ticket on seat 1 (WS), so it asks for aisle / middle seats. Seeded users already have open requests.', [
      req('Wanted type not in this class (422)', 'POST', '/requests', { token: 'tokenNew', status: 422, body: { journey: '{{journeyId}}', wantedBerthTypes: ['UB'] } }),
      req('Create request on my journey', 'POST', '/requests', {
        token: 'tokenNew',
        status: 201,
        body: { journey: '{{journeyId}}', wantedBerthTypes: ['AS'], reason: 'Prefer the aisle seat' },
        tests: save('newRequestId', 'json.data.id'),
      }),
      req('Duplicate request (409)', 'POST', '/requests', { token: 'tokenNew', status: 409, body: { journey: '{{journeyId}}', wantedBerthTypes: ['MS'] } }),
      req('Update request', 'PUT', '/requests/{{newRequestId}}', { token: 'tokenNew', body: { wantedBerthTypes: ['AS', 'MS'], allowChain: true } }),
      req('Cancel request', 'PUT', '/requests/{{newRequestId}}', { token: 'tokenNew', body: { status: 'cancelled' } }),
      req('Delete request', 'DELETE', '/requests/{{newRequestId}}', { token: 'tokenNew' }),
      req("Ananya's open requests", 'GET', '/requests?status=open', { tests: save('requestIdA', 'json.data[0] && json.data[0].id') }),
    ]),

    folder('5. Match flow', 'Direct swap Ananya (S4/22 UB, pregnant) <-> Rajesh (S4/20 LB).', [
      req('Run matching engine', 'POST', '/matches/find/{{requestIdA}}', {
        status: 201,
        description: 'Returns 201 + match. If you run it twice it returns 200 with the existing match.',
        tests: [...save('matchId', 'json.data.id'), `pm.test('direct + priority', () => { pm.expect(json.data.type).to.eql('direct'); pm.expect(json.data.servesPriority).to.be.true; });`],
      }),
      req('Match detail (Ananya)', 'GET', '/matches/{{matchId}}', { tests: save('codeA', 'json.data.me.confirmCode') }),
      req('Match detail (Rajesh)', 'GET', '/matches/{{matchId}}', { token: 'tokenB', tests: save('codeB', 'json.data.me.confirmCode') }),
      req('Outsider cannot see match (403)', 'GET', '/matches/{{matchId}}', { token: 'tokenL', status: 403 }),
      req('Accept (Ananya)', 'PATCH', '/matches/{{matchId}}/accept'),
      req('Accept (Rajesh) -> accepted', 'PATCH', '/matches/{{matchId}}/accept', { token: 'tokenB', tests: [`pm.test('accepted', () => pm.expect(pm.response.json().data.status).to.eql('accepted'));`] }),
      req('Send chat message', 'POST', '/matches/{{matchId}}/messages', { status: 201, body: { text: 'Namaste! I am near the door of S4.' }, tests: save('messageId', 'json.data.id') }),
      req('Chat: phone number blocked (422)', 'POST', '/matches/{{matchId}}/messages', { token: 'tokenB', status: 422, body: { text: 'call me on 9876543210' } }),
      req('Chat: payment blocked (422)', 'POST', '/matches/{{matchId}}/messages', { token: 'tokenB', status: 422, body: { text: 'I will pay ₹200 on UPI' } }),
      req('Get chat messages', 'GET', '/matches/{{matchId}}/messages', { token: 'tokenB' }),
      req('Confirm on board - wrong code (422)', 'PATCH', '/matches/{{matchId}}/complete', { status: 422, body: { code: 'ZZZZZZ' } }),
      req('Confirm on board (Ananya enters Rajesh code)', 'PATCH', '/matches/{{matchId}}/complete', { body: { code: '{{codeB}}' } }),
      req('Confirm on board (Rajesh enters Ananya code) -> completed', 'PATCH', '/matches/{{matchId}}/complete', {
        token: 'tokenB',
        body: { code: '{{codeA}}' },
        tests: [`pm.test('completed', () => pm.expect(pm.response.json().data.status).to.eql('completed'));`],
      }),
      req('My matches', 'GET', '/matches?status=completed'),
    ]),

    folder('6. Ratings & trust', 'Ratings are allowed only after a completed swap; each one recomputes the trust score.', [
      req('Rate Rajesh 5 stars', 'POST', '/ratings', {
        status: 201,
        body: { match: '{{matchId}}', toUser: '{{userIdB}}', score: 5, tags: ['helpful', 'good-samaritan'], comment: 'Gave me his lower berth. Very kind.' },
        tests: [...save('ratingId', 'json.data.rating.id'), `pm.test('trust returned', () => pm.expect(json.data.toUser.trustScore).to.be.a('number'));`],
      }),
      req('Rate again (409)', 'POST', '/ratings', { status: 409, body: { match: '{{matchId}}', toUser: '{{userIdB}}', score: 4 } }),
      req('Rajesh rates Ananya', 'POST', '/ratings', { token: 'tokenB', status: 201, body: { match: '{{matchId}}', toUser: '{{userIdA}}', score: 4, tags: ['polite'] } }),
      req('Edit my rating', 'PUT', '/ratings/{{ratingId}}', { body: { score: 4 } }),
      req("Rajesh's ratings + summary", 'GET', '/ratings/user/{{userIdB}}'),
      req('Ratings I gave', 'GET', '/ratings/mine'),
      req('Rajesh profile (trust, points, Good Samaritan)', 'GET', '/users/me', { token: 'tokenB' }),
    ]),

    folder('7. Family regroup', 'Lakshmi owns three tickets split over S6, S9 and S3.', [
      req('My groups', 'GET', '/groups', { token: 'tokenL', tests: save('groupId', 'json.data[0] && json.data[0].id') }),
      req('Group detail + plan', 'GET', '/groups/{{groupId}}', { token: 'tokenL', tests: [`pm.test('target S6', () => pm.expect(pm.response.json().data.plan.targetCoach).to.eql('S6'));`] }),
      req('Regroup now', 'POST', '/groups/{{groupId}}/regroup', { token: 'tokenL' }),
    ]),

    folder('8. Reports & safety', 'Reports require a shared match. 3 independent reporters auto-uphold.', [
      req("Debjani's open request", 'GET', '/requests', { token: 'tokenD', tests: save('newRequestId', "(json.data.find(r => ['open','matched'].includes(r.status)) || {}).id") }),
      req('Find women-only match', 'POST', '/matches/find/{{newRequestId}}', {
        token: 'tokenD',
        statuses: [200, 201],
        description: '201 if this call created the match; 200 if "Regroup now" already ran the engine for the whole train and created it.',
        tests: [`pm.test('women-only', () => pm.expect(pm.response.json().data.womenOnly).to.be.true);`],
      }),
      req('Report unrelated passenger (403)', 'POST', '/reports', { token: 'tokenD', status: 403, body: { reported: '{{userIdA}}', reason: 'other', details: 'never met' } }),
      req('My reports', 'GET', '/reports/mine', { token: 'tokenD' }),
    ]),

    folder('9. YatriBot', 'Offline mode without GROQ_API_KEY; real LLM replies with it.', [
      req('Ask about RAC', 'POST', '/bot/chat', { body: { messages: [{ role: 'user', content: 'What is the difference between RAC and WL?' }] } }),
      req('Describe a need -> suggestion', 'POST', '/bot/chat', {
        token: 'tokenL',
        body: { messages: [{ role: 'user', content: 'My mother is a senior citizen and needs a lower berth' }] },
        tests: [`pm.test('has suggestion', () => pm.expect(pm.response.json().data.suggestion).to.be.an('object'));`],
      }),
      req('Refuses ticket resale', 'POST', '/bot/chat', { body: { messages: [{ role: 'user', content: 'Can I sell my ticket to someone?' }] } }),
      req('Usage today', 'GET', '/bot/usage'),
      req('Invalid body (422)', 'POST', '/bot/chat', { status: 422, body: { messages: [] } }),
    ]),

    folder('10. Cleanup', 'Delete the Postman test user.', [req('Delete my account', 'DELETE', '/users/me', { token: 'tokenNew' })]),
  ],
};

const out = path.join(__dirname, 'YatSwap.postman_collection.json');
fs.writeFileSync(out, `${JSON.stringify(collection, null, 2)}\n`);
// eslint-disable-next-line no-console
console.log(`Wrote ${out} (${collection.item.reduce((n, f) => n + f.item.length, 0)} requests)`);
