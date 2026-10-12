/**
 * Integration health check.
 *
 *   npm run check:integrations      verify everything
 *   npm run setup:supabase          same, but also create/update the Storage buckets
 *
 * Checks, end to end:
 *   1. MongoDB connection
 *   2. Supabase secret key (admin API)
 *   3. Storage buckets "avatars" + "tickets" exist and are public
 *   4. A real sign-in with the PUBLISHABLE key (read from client/.env), token
 *      verification exactly as requireAuth does it, and upload policies
 *      (own folder allowed, someone else's folder rejected)
 *   5. Groq key, model availability, an English and a Hindi reply
 *
 * A temporary test user and test files are created and removed again.
 */
'use strict';

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { createClient } = require('@supabase/supabase-js');
const env = require('../src/config/env');
const { connectDB, disconnectDB } = require('../src/config/db');
const { supabase, getSupabaseUser } = require('../src/config/supabase');
const { chatCompletion, listModels, isConfigured: groqConfigured } = require('../src/services/groq');

/* eslint-disable no-console */
const FIX = process.argv.includes('--fix');
const BUCKETS = ['avatars', 'tickets'];
const PNG_1PX = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=', 'base64');

const results = [];
const record = (area, ok, detail) => {
  results.push({ area, status: ok === null ? 'SKIP' : ok ? 'PASS' : 'FAIL', detail });
  // Plain ASCII markers - Windows PowerShell mangles ✓ / ✗.
  console.log(`[${ok === null ? 'SKIP' : ok ? 'PASS' : 'FAIL'}] ${area}: ${detail}`);
};

/** Minimal KEY=VALUE parser for client/.env (no dotenv needed). */
function readClientEnv() {
  const file = path.resolve(__dirname, '../../client/.env');
  if (!fs.existsSync(file)) return {};
  return Object.fromEntries(
    fs
      .readFileSync(file, 'utf8')
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter((l) => l && !l.startsWith('#') && l.includes('='))
      .map((l) => [l.slice(0, l.indexOf('=')).trim(), l.slice(l.indexOf('=') + 1).trim().replace(/^["']|["']$/g, '')])
  );
}

async function checkMongo() {
  try {
    await connectDB();
    record('MongoDB', true, `connected (${env.mongoUri.replace(/\/\/[^@]*@/, '//***@')})`);
  } catch (e) {
    record('MongoDB', false, e.message);
  }
}

async function checkSupabase() {
  if (!supabase) {
    record('Supabase', false, 'SUPABASE_URL / SUPABASE_SECRET_KEY missing in server/.env');
    return;
  }

  // Most common mix-up: the publishable key pasted where the secret key goes.
  if (env.supabase.serviceRoleKey.startsWith('sb_publishable_')) {
    record('Supabase secret key', false, 'server/.env has the PUBLISHABLE key - paste the sb_secret_... key (API Keys -> Secret keys -> reveal)');
    return;
  }

  // --- admin API (proves the secret key) ---
  const { error: adminErr } = await supabase.auth.admin.listUsers({ page: 1, perPage: 1 });
  record('Supabase secret key', !adminErr, adminErr ? adminErr.message : 'admin API reachable');
  if (adminErr) return;

  // --- buckets ---
  for (const id of BUCKETS) {
    const options = { public: true, fileSizeLimit: '2MB', allowedMimeTypes: ['image/jpeg', 'image/png', 'image/webp'] };
    let { data: bucket } = await supabase.storage.getBucket(id);
    if (!bucket && FIX) {
      const { error } = await supabase.storage.createBucket(id, options);
      if (error) record(`Bucket "${id}"`, false, `create failed: ${error.message}`);
      ({ data: bucket } = await supabase.storage.getBucket(id));
    } else if (bucket && FIX && !bucket.public) {
      await supabase.storage.updateBucket(id, options);
      ({ data: bucket } = await supabase.storage.getBucket(id));
    }
    if (!bucket) record(`Bucket "${id}"`, false, 'missing - run `npm run setup:supabase` or supabase/setup.sql');
    else record(`Bucket "${id}"`, bucket.public, bucket.public ? 'exists, public' : 'exists but NOT public');
  }

  // --- real sign-in with the publishable key ---
  const clientEnv = readClientEnv();
  const publicKey = clientEnv.VITE_SUPABASE_PUBLISHABLE_KEY || clientEnv.VITE_SUPABASE_ANON_KEY;
  if (!clientEnv.VITE_SUPABASE_URL || !publicKey) {
    record('Client keys', false, 'VITE_SUPABASE_URL / VITE_SUPABASE_PUBLISHABLE_KEY missing in client/.env');
    return;
  }
  if (clientEnv.VITE_SUPABASE_URL.replace(/\/$/, '') !== env.supabase.url.replace(/\/$/, '')) {
    record('Client keys', false, 'client and server point at different Supabase projects');
    return;
  }
  if (publicKey.startsWith('sb_secret_')) {
    record('Client keys', false, 'client/.env contains a SECRET key - use the publishable key');
    return;
  }
  record('Client keys', true, 'publishable key present, same project as server');

  const email = `yatswap-check-${crypto.randomBytes(4).toString('hex')}@example.com`;
  const password = `Chk-${crypto.randomBytes(9).toString('base64url')}1a`;
  const { data: created, error: createErr } = await supabase.auth.admin.createUser({ email, password, email_confirm: true });
  if (createErr) {
    record('Test user', false, createErr.message);
    return;
  }
  const uid = created.user.id;

  try {
    const browserLike = createClient(env.supabase.url, publicKey, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data: signIn, error: signErr } = await browserLike.auth.signInWithPassword({ email, password });
    record('Password sign-in', !signErr, signErr ? signErr.message : 'session issued');
    if (signErr) return;

    const verified = await getSupabaseUser(signIn.session.access_token);
    record('Token verification (requireAuth)', verified?.id === uid, verified ? 'auth.getUser(token) ok' : 'token rejected');

    // Own folder: must succeed.
    const ownPath = `${uid}/check-${Date.now()}.png`;
    const { error: upErr } = await browserLike.storage.from('avatars').upload(ownPath, PNG_1PX, { contentType: 'image/png' });
    if (upErr) {
      record('Upload to own folder', false, `${upErr.message} - run supabase/setup.sql in the SQL editor`);
    } else {
      const { data: pub } = browserLike.storage.from('avatars').getPublicUrl(ownPath);
      const res = await fetch(pub.publicUrl);
      record('Upload to own folder', res.ok, res.ok ? 'uploaded + public URL readable' : `public URL returned ${res.status}`);
    }

    // Someone else's folder: must be rejected by RLS.
    const otherPath = `${crypto.randomUUID()}/intrusion.png`;
    const { error: badErr } = await browserLike.storage.from('avatars').upload(otherPath, PNG_1PX, { contentType: 'image/png' });
    record('Upload to another user’s folder', Boolean(badErr), badErr ? 'rejected by policy (good)' : 'ALLOWED - policies missing, run supabase/setup.sql');
    if (!badErr) await supabase.storage.from('avatars').remove([otherPath]);

    await supabase.storage.from('avatars').remove([ownPath]);
  } finally {
    await supabase.auth.admin.deleteUser(uid);
  }
}

async function checkGroq() {
  if (!groqConfigured()) {
    record('Groq', false, 'GROQ_API_KEY missing in server/.env (YatriBot will use offline mode)');
    return;
  }
  try {
    const models = await listModels();
    const available = models.includes(env.groq.model);
    record('Groq key', true, `${models.length} models available`);
    record('Groq model', available, available ? env.groq.model : `${env.groq.model} not available - try openai/gpt-oss-120b`);
    if (!available) return;

    const en = await chatCompletion([{ role: 'user', content: 'Reply with exactly: YatSwap ready' }], { temperature: 0, maxTokens: 20 });
    record('Groq reply (English)', /ready/i.test(en), JSON.stringify(en.slice(0, 60)));

    const hi = await chatCompletion(
      [
        { role: 'system', content: 'Reply only in Hindi (Devanagari script), one short sentence.' },
        { role: 'user', content: 'What does LB mean on an Indian train ticket?' },
      ],
      { temperature: 0.2, maxTokens: 80 }
    );
    record('Groq reply (Hindi)', /[\u0900-\u097F]/.test(hi), JSON.stringify(hi.slice(0, 80)));
  } catch (e) {
    record('Groq', false, e.message);
  }
}

(async () => {
  console.log(`YatSwap integration check${FIX ? ' (with --fix)' : ''}\n`);
  await checkMongo();
  await checkSupabase();
  await checkGroq();
  await disconnectDB().catch(() => {});

  const failed = results.filter((r) => r.status === 'FAIL');
  console.log(`\n${results.length - failed.length}/${results.length} checks passed.`);
  if (failed.length) process.exitCode = 1;
})().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
