/**
 * Server-side Supabase client.
 *
 * Built with the SECRET key (new "sb_secret_..." or legacy service_role), so
 * it must never be imported by the browser bundle. It verifies the access
 * token that the React client sends in `Authorization: Bearer <token>`, and
 * the seed / setup scripts use its admin API.
 */
'use strict';

const { createClient } = require('@supabase/supabase-js');
const env = require('./env');

let client = null;

if (env.supabase.configured && env.supabase.serviceRoleKey.startsWith('sb_publishable_') && !env.isTest) {
  // eslint-disable-next-line no-console
  console.error('[supabase] SUPABASE_SECRET_KEY contains a PUBLISHABLE key. Use the sb_secret_... key from Project Settings -> API Keys.');
}

if (env.supabase.configured) {
  client = createClient(env.supabase.url, env.supabase.serviceRoleKey, {
    auth: {
      // The server is stateless; it never needs to persist or refresh sessions.
      autoRefreshToken: false,
      persistSession: false,
    },
  });
  if (env.devAuthBypass && !env.isProd && !env.isTest) {
    // eslint-disable-next-line no-console
    console.warn(
      '[supabase] DEV_AUTH_BYPASS=true: "Bearer dev:<email>" tokens are accepted alongside real logins. ' +
        'Use only on your own machine; set DEV_AUTH_BYPASS=false before sharing or deploying.'
    );
  }
} else if (!env.isTest) {
  // eslint-disable-next-line no-console
  console.warn(
    '[supabase] SUPABASE_URL / SUPABASE_SECRET_KEY not set. ' +
      'Token verification is disabled; dev auth bypass will be used instead.'
  );
}

/**
 * Verify a Supabase access token and return the Supabase user.
 * @param {string} token raw JWT from the Authorization header
 * @returns {Promise<{id:string,email:string}|null>}
 */
async function getSupabaseUser(token) {
  if (!client) return null;
  const { data, error } = await client.auth.getUser(token);
  if (error || !data?.user) return null;
  return { id: data.user.id, email: data.user.email };
}

module.exports = { supabase: client, getSupabaseUser, isConfigured: () => Boolean(client) };
