/**
 * Centralised environment configuration.
 *
 * Every other module imports `env` from here instead of reading
 * `process.env` directly. That keeps defaults in one place and makes it
 * obvious during a code review which variables the app actually needs.
 */
'use strict';

const path = require('path');
const dotenv = require('dotenv');

// Load server/.env regardless of the directory the process was started from.
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

/** Parse "true"/"1" style env flags into real booleans. */
const bool = (value, fallback = false) => {
  if (value === undefined || value === '') return fallback;
  return ['1', 'true', 'yes', 'on'].includes(String(value).toLowerCase());
};

const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  isTest: process.env.NODE_ENV === 'test',
  isProd: process.env.NODE_ENV === 'production',

  port: Number(process.env.PORT || 5000),

  // Comma separated list so we can allow the Vite dev server plus a deployed URL.
  clientOrigins: (process.env.CLIENT_ORIGIN || 'http://localhost:5173')
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean),

  mongoUri: process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/yatswap',

  supabase: {
    url: process.env.SUPABASE_URL || '',
    // New projects issue an "sb_secret_..." secret key; older ones a
    // service_role JWT. Either works with supabase-js for server-side use.
    serviceRoleKey: process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY || '',
    /** True only when both values are present. */
    get configured() {
      return Boolean(this.url && this.serviceRoleKey);
    },
  },

  // Lets the project run end-to-end without Supabase keys (see requireAuth).
  // Default: ON only when Supabase is NOT configured. With real auth set up it
  // must be enabled explicitly (handy for Postman/tests), and it is always
  // refused when NODE_ENV=production.
  devAuthBypass: bool(
    process.env.DEV_AUTH_BYPASS,
    !(process.env.SUPABASE_URL && (process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY))
  ),

  groq: {
    apiKey: process.env.GROQ_API_KEY || '',
    // llama-3.3-70b-versatile left Groq's free/developer tier in Aug 2026;
    // GPT-OSS 120B is a current production model on the self-serve plans.
    model: process.env.GROQ_MODEL || 'openai/gpt-oss-120b',
    url: 'https://api.groq.com/openai/v1/chat/completions',
    dailyLimit: Number(process.env.BOT_DAILY_LIMIT || 30),
    get configured() {
      return Boolean(this.apiKey);
    },
  },

  pnr: {
    provider: (process.env.PNR_PROVIDER || 'mock').toLowerCase(),
    apiUrl: process.env.PNR_API_URL || '',
    apiKey: process.env.PNR_API_KEY || '',
  },
};

module.exports = env;
