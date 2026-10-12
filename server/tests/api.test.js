/**
 * API integration tests (Jest + Supertest).
 *
 * The real Express app runs against a throwaway MongoDB. Authentication
 * uses the dev bypass token `dev:<email>`, which requireAuth accepts in
 * non-production environments when Supabase is not configured.
 *
 * The final block walks the complete flow the brief asks for:
 *   register -> add journey -> create request -> get match -> accept
 *   -> chat -> complete -> rate -> trust score updates
 */
'use strict';

// Deterministic environment BEFORE the app is loaded.
process.env.NODE_ENV = 'test';
process.env.SUPABASE_URL = '';
process.env.SUPABASE_SERVICE_ROLE_KEY = '';
process.env.DEV_AUTH_BYPASS = 'true';
process.env.GROQ_API_KEY = ''; // YatriBot runs in offline mode
process.env.BOT_DAILY_LIMIT = '3';
process.env.PNR_PROVIDER = 'mock';

const request = require('supertest');
const app = require('../src/app');
const { Journey, User } = require('../src/models');
const { purgeExpiredJourneys } = require('../src/services/retention');
const { daysFromToday } = require('../src/utils/date');
const { startTestDb, stopTestDb } = require('./helpers/testDb');

const token = (name) => `Bearer dev:${name}@test.yatswap`;
const as = (name) => ({
  get: (url) => request(app).get(`/api${url}`).set('Authorization', token(name)),
  post: (url, body) => request(app).post(`/api${url}`).set('Authorization', token(name)).send(body),
  put: (url, body) => request(app).put(`/api${url}`).set('Authorization', token(name)).send(body),
  patch: (url, body) => request(app).patch(`/api${url}`).set('Authorization', token(name)).send(body),
  del: (url) => request(app).delete(`/api${url}`).set('Authorization', token(name)),
});

beforeAll(startTestDb);
afterAll(stopTestDb);

/* ================================================================== */
describe('public endpoints & error handling', () => {
  test('GET /api/health reports status and integrations', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ success: true, data: { status: 'ok', services: { mongo: 'connected', pnrProvider: 'mock' } } });
  });

  test('GET /api/pnr/:pnr/preview returns limited, non-identifying info', async () => {
    const res = await request(app).get('/api/pnr/1000000001/preview');
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ trainNo: '12627', travelClass: 'SL', bookingStatus: 'CNF', eligibleForSwap: true });
    expect(JSON.stringify(res.body)).not.toMatch(/ANANYA|S4/); // no names, no coach/berth
  });

  test('PNR must be exactly 10 digits (422 with field errors)', async () => {
    const res = await request(app).get('/api/pnr/12345/preview');
    expect(res.status).toBe(422);
    expect(res.body).toEqual({ success: false, message: 'Validation failed', errors: [{ field: 'pnr', message: 'PNR must be exactly 10 digits' }] });
  });

  test('POST /api/contact validates and saves', async () => {
    const bad = await request(app).post('/api/contact').send({ name: 'A', email: 'nope', message: 'short' });
    expect(bad.status).toBe(422);
    expect(bad.body.errors.map((e) => e.field).sort()).toEqual(['email', 'message', 'name']);

    const good = await request(app).post('/api/contact').send({ name: 'Ravi Kumar', email: 'ravi@example.com', message: 'Does this work on my route?' });
    expect(good.status).toBe(201);
    expect(good.body.success).toBe(true);
  });

  test('unknown route -> 404 in the standard error shape', async () => {
    const res = await request(app).get('/api/does-not-exist');
    expect(res.status).toBe(404);
    expect(res.body).toMatchObject({ success: false, errors: [] });
  });

  test('malformed JSON -> 400', async () => {
    const res = await request(app).post('/api/contact').set('Content-Type', 'application/json').send('{oops');
    expect(res.status).toBe(400);
  });

  test('Swagger docs are served', async () => {
    const res = await request(app).get('/api/docs.json');
    expect(res.status).toBe(200);
    expect(res.body.openapi).toBe('3.0.3');
    expect(Object.keys(res.body.paths)).toContain('/matches/find/{requestId}');
  });
});

/* ================================================================== */
describe('authentication & users', () => {
  test('protected routes need a bearer token (401)', async () => {
    expect((await request(app).get('/api/users/me')).status).toBe(401);
    expect((await request(app).get('/api/users/me').set('Authorization', 'Bearer garbage')).status).toBe(401);
  });

  test('first authenticated call creates the Mongo profile (upsert)', async () => {
    const res = await as('asha').get('/users/me');
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ email: 'asha@test.yatswap', trustScore: 50, badge: 'new', language: 'en' });
    expect(await User.countDocuments({ email: 'asha@test.yatswap' })).toBe(1);
  });

  test('PUT /users/me updates fields and re-masks the name', async () => {
    const res = await as('asha').put('/users/me', { displayName: 'Asha Verma', language: 'ta', gender: 'female' });
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ maskedName: 'Asha V.', language: 'ta' });
  });

  test('PUT /users/me rejects bad values (422)', async () => {
    expect((await as('asha').put('/users/me', { language: 'xx' })).status).toBe(422);
    expect((await as('asha').put('/users/me', { gender: 'male', womenSafetyMode: true })).status).toBe(422);
  });

  test('DELETE /users/me removes the account', async () => {
    await as('temp').get('/users/me');
    expect((await as('temp').del('/users/me')).status).toBe(200);
    expect(await User.countDocuments({ email: 'temp@test.yatswap' })).toBe(0);
  });
});

/* ================================================================== */
describe('journeys CRUD', () => {
  let journeyId;
  const future = daysFromToday(4).toISOString().slice(0, 10);
  const manual = { trainNo: '12627', trainName: 'Karnataka Express', journeyDate: future, travelClass: 'SL', coach: 's7', berthNo: 23, fromStn: 'sbc', toStn: 'ndls' };

  test('create by PNR (201) - raw PNR is never stored', async () => {
    const res = await as('bala').post('/journeys', { pnr: '1000000011' });
    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({ coach: 'S6', berthNo: 13, berthType: 'MB', pnrLast4: '0011', source: 'pnr' });
    const doc = await Journey.findById(res.body.data.id).lean();
    expect(JSON.stringify(doc)).not.toContain('1000000011');
    journeyId = res.body.data.id;
  });

  test('the same seat cannot be added twice, by anyone (409)', async () => {
    expect((await as('bala').post('/journeys', { pnr: '1000000011' })).status).toBe(409);
    expect((await as('chitra').post('/journeys', { pnr: '1000000011' })).status).toBe(409);
  });

  test('manual journey derives berth type from the number (23 in SL = SL)', async () => {
    const res = await as('bala').post('/journeys', { ...manual, berthType: 'LB' });
    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({ coach: 'S7', berthType: 'SL', fromStn: 'SBC' });
  });

  test('manual validation: missing fields, impossible berth, past date (422)', async () => {
    expect((await as('bala').post('/journeys', { trainNo: '1' })).status).toBe(422);
    expect((await as('bala').post('/journeys', { ...manual, berthNo: 99 })).status).toBe(422);
    expect((await as('bala').post('/journeys', { ...manual, berthNo: 5, journeyDate: '2020-01-01' })).status).toBe(422);
  });

  test('list, read, update', async () => {
    const list = await as('bala').get('/journeys');
    expect(list.status).toBe(200);
    expect(list.body.data).toHaveLength(2);

    const one = await as('bala').get(`/journeys/${journeyId}`);
    expect(one.status).toBe(200);
    expect(one.body.data).toHaveProperty('coachPeers');

    const upd = await as('bala').put(`/journeys/${journeyId}`, { berthNo: 16 });
    expect(upd.status).toBe(200);
    expect(upd.body.data.berthType).toBe('SU');
  });

  test('a manual journey moved to another berth still owns exactly one seat', async () => {
    const seat = { ...manual, coach: 'S5', berthNo: 1 };
    const a = await as('seatmover').post('/journeys', seat);
    expect(a.status).toBe(201);

    // Move it to S5/2, then prove S5/1 is free again and S5/2 is now taken.
    expect((await as('seatmover').put(`/journeys/${a.body.data.id}`, { berthNo: 2 })).status).toBe(200);
    expect((await as('seatmover').post('/journeys', { ...seat, berthNo: 1 })).status).toBe(201);
    expect((await as('seatmover').post('/journeys', { ...seat, berthNo: 2 })).status).toBe(409);
    expect((await as('seatrival').post('/journeys', { ...seat, berthNo: 2 })).status).toBe(409);

    // And it cannot be moved onto a seat somebody else already registered.
    const rival = await as('seatrival').post('/journeys', { ...seat, berthNo: 3 });
    expect(rival.status).toBe(201);
    expect((await as('seatmover').put(`/journeys/${a.body.data.id}`, { berthNo: 3 })).status).toBe(409);
  });

  test('pagination: opt-in via ?page/?limit, plain array without them', async () => {
    const plain = await as('bala').get('/journeys');
    expect(Array.isArray(plain.body.data)).toBe(true);

    const p1 = await as('bala').get('/journeys?page=1&limit=1');
    expect(p1.status).toBe(200);
    expect(p1.body.data).toMatchObject({ page: 1, limit: 1, total: 2, pages: 2 });
    expect(p1.body.data.items).toHaveLength(1);

    const p2 = await as('bala').get('/journeys?page=2&limit=1');
    expect(p2.body.data.items).toHaveLength(1);
    expect(p2.body.data.items[0].id).not.toBe(p1.body.data.items[0].id);

    // past the end: empty page, totals still reported
    const p9 = await as('bala').get('/journeys?page=9&limit=1');
    expect(p9.body.data.items).toHaveLength(0);
    expect(p9.body.data.total).toBe(2);

    // invalid values are rejected before touching Mongo
    expect((await as('bala').get('/journeys?page=0')).status).toBe(422);
    expect((await as('bala').get('/journeys?limit=500')).status).toBe(422);
    expect((await as('bala').get('/journeys?page=abc')).status).toBe(422);
  });

  test('ownership: another user gets 403; bad id 422; missing 404', async () => {
    expect((await as('chitra').get(`/journeys/${journeyId}`)).status).toBe(403);
    expect((await as('chitra').put(`/journeys/${journeyId}`, { berthNo: 1 })).status).toBe(403);
    expect((await as('bala').get('/journeys/not-an-id')).status).toBe(422);
    expect((await as('bala').get('/journeys/507f1f77bcf86cd799439011')).status).toBe(404);
  });

  test('delete', async () => {
    expect((await as('bala').del(`/journeys/${journeyId}`)).status).toBe(200);
    expect((await as('bala').get(`/journeys/${journeyId}`)).status).toBe(404);
  });
});

/* ================================================================== */
describe('coach peers are filtered by class', () => {
  const date = daysFromToday(9).toISOString().slice(0, 10);
  const base = { trainNo: '12627', trainName: 'Karnataka Express', journeyDate: date, coach: 'S4', fromStn: 'SBC', toStn: 'NDLS' };

  beforeAll(async () => {
    const a = await as('peera').post('/journeys', { ...base, travelClass: 'SL', berthNo: 20 }); // LB
    expect(a.status).toBe(201);
    expect((await as('peera').post('/requests', { journey: a.body.data.id, wantedBerthTypes: ['UB'] })).status).toBe(201);
  });

  test('a 3A journey typed as coach S4 sees no SL peers', async () => {
    const b = await as('peerb').post('/journeys', { ...base, travelClass: '3A', berthNo: 22 });
    expect(b.status).toBe(201);
    const res = await as('peerb').get(`/journeys/${b.body.data.id}`);
    expect(res.status).toBe(200);
    expect(res.body.data.coachPeers).toEqual([]);
  });

  test('an SL journey in S4 sees exactly the one SL peer', async () => {
    const c = await as('peerc').post('/journeys', { ...base, travelClass: 'SL', berthNo: 30 });
    expect(c.status).toBe(201);
    const res = await as('peerc').get(`/journeys/${c.body.data.id}`);
    expect(res.status).toBe(200);
    expect(res.body.data.coachPeers).toEqual([{ berthNo: 20, berthType: 'LB', wants: ['UB'] }]);
  });
});

/* ================================================================== */
describe('swap requests CRUD', () => {
  let journeyId;
  let requestId;

  beforeAll(async () => {
    journeyId = (await as('dev').post('/journeys', { pnr: '1000000013' })).body.data.id; // 3A B2/14 UB
  });

  test('validation: types must exist in the class, and differ from current', async () => {
    expect((await as('dev').post('/requests', { journey: journeyId, wantedBerthTypes: [] })).status).toBe(422);
    expect((await as('dev').post('/requests', { journey: journeyId, wantedBerthTypes: ['WS'] })).status).toBe(422);
    expect((await as('dev').post('/requests', { journey: journeyId, wantedBerthTypes: ['UB'] })).status).toBe(422);
  });

  test('cannot create a request on someone else’s journey (403)', async () => {
    expect((await as('esha').post('/requests', { journey: journeyId, wantedBerthTypes: ['LB'] })).status).toBe(403);
  });

  test('create, duplicate (409), read, update, cancel, delete', async () => {
    const created = await as('dev').post('/requests', { journey: journeyId, wantedBerthTypes: ['LB', 'SL'], wantedCoaches: ['b2'] });
    expect(created.status).toBe(201);
    expect(created.body.data).toMatchObject({ status: 'open', wantedCoaches: ['B2'] });
    requestId = created.body.data.id;

    expect((await as('dev').post('/requests', { journey: journeyId, wantedBerthTypes: ['LB'] })).status).toBe(409);
    expect((await as('dev').get(`/requests/${requestId}`)).status).toBe(200);
    expect((await as('esha').get(`/requests/${requestId}`)).status).toBe(403);

    const upd = await as('dev').put(`/requests/${requestId}`, { wantedBerthTypes: ['LB'], sameCoachOnly: true });
    expect(upd.body.data).toMatchObject({ wantedBerthTypes: ['LB'], sameCoachOnly: true });

    const cancelled = await as('dev').put(`/requests/${requestId}`, { status: 'cancelled' });
    expect(cancelled.body.data.status).toBe('cancelled');
    expect((await as('dev').put(`/requests/${requestId}`, { reason: 'x' })).status).toBe(409);

    expect((await as('dev').del(`/requests/${requestId}`)).status).toBe(200);
  });

  test('requests and matches lists accept the same pagination', async () => {
    const reqs = await as('dev').get('/requests?page=1&limit=5');
    expect(reqs.status).toBe(200);
    expect(reqs.body.data).toMatchObject({ page: 1, limit: 5 });
    expect(Array.isArray(reqs.body.data.items)).toBe(true);

    const matches = await as('dev').get('/matches?page=1&limit=5');
    expect(matches.status).toBe(200);
    expect(matches.body.data).toMatchObject({ page: 1, limit: 5 });
    expect(Array.isArray(matches.body.data.items)).toBe(true);

    expect(Array.isArray((await as('dev').get('/requests')).body.data)).toBe(true);
    expect((await as('dev').get('/requests?limit=0')).status).toBe(422);
  });
});

/* ================================================================== */
describe('end-to-end: register -> journey -> request -> match -> accept -> chat -> complete -> rate -> trust', () => {
  const A = as('ananya'); // pregnant, has UB, wants LB
  const B = as('rajesh'); // has LB, wants UB
  let match;

  test('1. register and set up profiles', async () => {
    expect((await A.put('/users/me', { displayName: 'Ananya Sharma', gender: 'female', priorityCategory: 'pregnant' })).status).toBe(200);
    expect((await B.put('/users/me', { displayName: 'Rajesh Iyer', gender: 'male' })).status).toBe(200);
  });

  test('2-3. add journeys by PNR and create matching requests', async () => {
    const ja = (await A.post('/journeys', { pnr: '1000000001' })).body.data; // S4/22 UB
    const jb = (await B.post('/journeys', { pnr: '1000000002' })).body.data; // S4/20 LB
    expect(ja.berthType).toBe('UB');
    expect(jb.berthType).toBe('LB');

    expect((await A.post('/requests', { journey: ja.id, wantedBerthTypes: ['LB', 'SL'], sameCoachOnly: true })).status).toBe(201);
    expect((await B.post('/requests', { journey: jb.id, wantedBerthTypes: ['UB'], sameCoachOnly: true })).status).toBe(201);
  });

  test('4. the matching engine proposes a direct swap with priority assist', async () => {
    const reqA = (await A.get('/requests?status=open')).body.data[0];
    const res = await A.post(`/matches/find/${reqA.id}`);
    expect(res.status).toBe(201);
    match = res.body.data;
    expect(match).toMatchObject({ type: 'direct', status: 'proposed', servesPriority: true });
    expect(match.me.getsBerth).toMatchObject({ coach: 'S4', berthNo: 20, berthType: 'LB' });
    // masking: no emails / real names, and other people's codes are hidden
    expect(JSON.stringify(match)).not.toMatch(/@test\.yatswap|Rajesh Iyer/);
    expect(match.participants.find((p) => !p.isMe).confirmCode).toBeUndefined();
    // outsiders are blocked
    expect((await as('outsider').get(`/matches/${match.id}`)).status).toBe(403);
  });

  test('5. both passengers accept', async () => {
    expect((await A.patch(`/matches/${match.id}/accept`)).body.data.status).toBe('proposed');
    expect((await B.patch(`/matches/${match.id}/accept`)).body.data.status).toBe('accepted');
  });

  test('6. masked chat with safety filter', async () => {
    expect((await A.post(`/matches/${match.id}/messages`, { text: 'Namaste, I am near the door' })).status).toBe(201);
    expect((await B.post(`/matches/${match.id}/messages`, { text: 'call 9876543210' })).status).toBe(422);
    expect((await B.post(`/matches/${match.id}/messages`, { text: 'I will pay ₹100 via UPI' })).status).toBe(422);
    const msgs = (await B.get(`/matches/${match.id}/messages`)).body.data.messages;
    expect(msgs.some((m) => m.text.startsWith('Namaste') && m.sender.maskedName === 'Ananya S.')).toBe(true);
  });

  test('7. on-board confirmation with each other’s codes completes the swap', async () => {
    const codeA = (await A.get(`/matches/${match.id}`)).body.data.me.confirmCode;
    const codeB = (await B.get(`/matches/${match.id}`)).body.data.me.confirmCode;

    expect((await A.patch(`/matches/${match.id}/complete`, { code: 'ZZZZZZ' })).status).toBe(422);
    expect((await A.patch(`/matches/${match.id}/complete`, { code: codeB })).body.data.status).toBe('accepted');
    const done = await B.patch(`/matches/${match.id}/complete`, { code: codeA });
    expect(done.body.data.status).toBe('completed');

    // berths really moved, points + Good Samaritan awarded
    const journeyA = (await A.get('/journeys')).body.data.find((j) => j.trainNo === '12627');
    expect(journeyA).toMatchObject({ coach: 'S4', berthNo: 20, berthType: 'LB' });
    const rajesh = (await B.get('/users/me')).body.data;
    expect(rajesh).toMatchObject({ completedSwaps: 1, goodSamaritanCount: 1, yatriPoints: 30 });
  });

  test('8-9. rating updates the trust score', async () => {
    const before = (await B.get('/users/me')).body.data.trustScore; // 50 + 5 = 55
    const rajeshId = match.participants.find((p) => !p.isMe).user.id;

    const rated = await A.post('/ratings', { match: match.id, toUser: rajeshId, score: 5, tags: ['helpful', 'good-samaritan'] });
    expect(rated.status).toBe(201);
    expect(rated.body.data.toUser.trustScore).toBe(before + 10); // (5 - 3) * 5
    expect((await A.post('/ratings', { match: match.id, toUser: rajeshId, score: 4 })).status).toBe(409);

    const summary = (await A.get(`/ratings/user/${rajeshId}`)).body.data.summary;
    expect(summary).toMatchObject({ average: 5, count: 1 });

    // update + delete my rating recompute trust too
    const ratingId = rated.body.data.rating.id;
    expect((await A.put(`/ratings/${ratingId}`, { score: 3 })).status).toBe(200);
    expect((await B.get('/users/me')).body.data.trustScore).toBe(before);
    expect((await B.put(`/ratings/${ratingId}`, { score: 1 })).status).toBe(403);
  });
});

/* ================================================================== */
describe('chain swap', () => {
  test('three passengers with no direct pair get a 3-way chain', async () => {
    const people = [
      ['meena', '1000000003', ['LB']], // S5/30 UB wants LB
      ['suresh', '1000000004', ['MB']], // S5/28 LB wants MB
      ['fatima', '1000000005', ['UB']], // S5/29 MB wants UB
    ];
    let lastRequest;
    for (const [name, pnr, wants] of people) {
      const j = (await as(name).post('/journeys', { pnr })).body.data;
      lastRequest = (await as(name).post('/requests', { journey: j.id, wantedBerthTypes: wants, sameCoachOnly: true })).body.data;
    }
    const res = await as('fatima').post(`/matches/find/${lastRequest.id}`);
    expect(res.status).toBe(201);
    expect(res.body.data.type).toBe('chain');
    expect(res.body.data.participants).toHaveLength(3);

    // declining re-opens everyone and the same chain is not proposed again
    expect((await as('suresh').patch(`/matches/${res.body.data.id}/decline`)).status).toBe(200);
    const again = await as('fatima').post(`/matches/find/${lastRequest.id}`);
    expect(again.status).toBe(200);
    expect(again.body.data.match).toBeNull();
  });
});

/* ================================================================== */
describe('YatriBot (offline mode) and daily quota', () => {
  test('answers, drafts a request and enforces the limit', async () => {
    const bot = as('botuser');
    const r1 = await bot.post('/bot/chat', { messages: [{ role: 'user', content: 'What is RAC?' }] });
    expect(r1.status).toBe(200);
    expect(r1.body.data.source).toBe('offline');

    const r2 = await bot.post('/bot/chat', { messages: [{ role: 'user', content: 'I need a lower berth please' }] });
    expect(r2.body.data.suggestion.wantedBerthTypes).toEqual(['LB', 'SL']);

    expect((await bot.post('/bot/chat', { messages: [{ role: 'user', content: 'hi' }] })).status).toBe(200);
    expect((await bot.post('/bot/chat', { messages: [{ role: 'user', content: 'hi' }] })).status).toBe(429);
    expect((await bot.post('/bot/chat', { messages: [] })).status).toBe(422);
  });
});

/* ================================================================== */
describe('data retention', () => {
  test('journeys are purged two days after travel', async () => {
    const j = (await as('olduser').post('/journeys', { pnr: '1000000012' })).body.data;
    await Journey.updateOne({ _id: j.id }, { $set: { journeyDate: daysFromToday(-5) } });
    const result = await purgeExpiredJourneys();
    expect(result.journeys).toBeGreaterThanOrEqual(1);
    expect(await Journey.exists({ _id: j.id })).toBeNull();
  });
});
