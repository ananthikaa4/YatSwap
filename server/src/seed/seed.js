/**
 * npm run seed
 *
 * Wipes the YatSwap collections and loads a demo cast of 10 passengers on
 * the Karnataka Express whose swap requests produce:
 *   - a DIRECT swap   (Ananya <-> Rajesh, with priority assist)
 *   - a CHAIN swap    (Meena -> Suresh -> Fatima -> Meena)
 *   - a WOMEN-ONLY    swap (Debjani <-> Priya)
 *   - a REGROUP       opportunity for the Nair family (via Arjun & Harpreet)
 *
 * Auth:
 *   If SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY are set, each demo user is
 *   created in Supabase Auth (password YatSwap@2026, email pre-confirmed)
 *   and linked by supabaseId. Otherwise users get "dev-<email>" ids that the
 *   dev auth bypass accepts.
 */
'use strict';

const { connectDB, disconnectDB } = require('../config/db');
const { supabase } = require('../config/supabase');
const models = require('../models');
const { getPnrProvider } = require('../services/pnr');
const { journeyFieldsFromTicket } = require('../services/journey.service');
const { DEMO_USERS, DEMO_PASSWORD } = require('./demoData');

const { User, Journey, SwapRequest, Group } = models;

/* eslint-disable no-console */
const log = (...args) => console.log('[seed]', ...args);

/**
 * Return the Supabase user id for `email`, creating the account if needed.
 * Falls back to a dev id when Supabase is not configured.
 */
async function ensureAuthUser(email, displayName) {
  if (!supabase) return `dev-${email}`;

  const { data, error } = await supabase.auth.admin.createUser({
    email,
    password: DEMO_PASSWORD,
    email_confirm: true,
    user_metadata: { displayName },
  });
  if (data?.user) return data.user.id;

  // Already registered from a previous seed run -> look the id up.
  if (error && /already|registered|exists/i.test(error.message)) {
    let page = 1;
    // listUsers is paginated; demo projects are tiny so this ends quickly.
    // eslint-disable-next-line no-constant-condition
    while (true) {
      const { data: list, error: listErr } = await supabase.auth.admin.listUsers({ page, perPage: 200 });
      if (listErr) throw listErr;
      const found = list.users.find((u) => u.email?.toLowerCase() === email);
      if (found) {
        // Reset to the known demo password in case it was changed during a demo.
        await supabase.auth.admin.updateUserById(found.id, {
          password: DEMO_PASSWORD,
          email_confirm: true,
          user_metadata: { displayName },
        });
        return found.id;
      }
      if (list.users.length < 200) break;
      page += 1;
    }
  }
  throw new Error(`Could not create Supabase user ${email}: ${error?.message}`);
}

async function wipe() {
  await Promise.all(Object.values(models).map((M) => M.deleteMany({})));
  // Re-sync indexes so schema changes (e.g. new unique indexes) apply.
  await Promise.all(Object.values(models).map((M) => M.syncIndexes()));
}

async function seed() {
  await connectDB();
  log(`Connected. Supabase: ${supabase ? 'creating real auth users' : 'dev bypass ids'}`);

  await wipe();
  log('Cleared existing collections');

  const pnr = getPnrProvider();
  const summary = [];

  for (const spec of DEMO_USERS) {
    const supabaseId = await ensureAuthUser(spec.email, spec.displayName);

    const user = await User.create({
      supabaseId,
      email: spec.email,
      displayName: spec.displayName,
      gender: spec.gender,
      language: spec.language,
      priorityCategory: spec.priorityCategory || 'none',
      womenSafetyMode: Boolean(spec.womenSafetyMode),
      trustScore: spec.trustScore ?? 50,
      completedSwaps: spec.completedSwaps || 0,
      yatriPoints: (spec.completedSwaps || 0) * 10,
      isVerified: true,
    });

    // Journeys come straight from the mock PNR provider.
    const journeys = [];
    for (const number of spec.pnrs) {
      const ticket = await pnr.fetchPnr(number);
      journeys.push(await Journey.create({ user: user._id, ...journeyFieldsFromTicket(ticket) }));
    }

    if (spec.group) {
      await Group.create({
        owner: user._id,
        name: spec.group.name,
        journeys: journeys.map((j) => j._id),
        trainNo: journeys[0].trainNo,
        journeyDate: journeys[0].journeyDate,
      });
    }

    if (spec.request) {
      const j = journeys[0];
      await SwapRequest.create({
        user: user._id,
        journey: j._id,
        trainNo: j.trainNo,
        journeyDate: j.journeyDate,
        wantedBerthTypes: spec.request.wantedBerthTypes,
        wantedCoaches: spec.request.wantedCoaches || [],
        sameCoachOnly: Boolean(spec.request.sameCoachOnly),
        womenOnly: Boolean(spec.request.womenOnly),
        reason: spec.request.reason,
      });
    }

    summary.push({
      email: spec.email,
      name: spec.displayName,
      journeys: journeys.map((j) => j.berthLabel).join(', '),
      request: spec.request ? `wants ${spec.request.wantedBerthTypes.join('/')}` : '-',
    });
  }

  console.table(summary);
  log(`Seeded ${DEMO_USERS.length} users.`);
  log(
    supabase
      ? `Log in with any email above and password "${DEMO_PASSWORD}".`
      : 'Supabase not configured: use "Demo login" in the app with any email above.'
  );
}

seed()
  .catch((err) => {
    console.error('[seed] Failed:', err);
    process.exitCode = 1;
  })
  .finally(() => disconnectDB());

module.exports = { seed };
