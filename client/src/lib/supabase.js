/**
 * Browser Supabase client (PUBLIC key only).
 *
 * Accepts the new publishable key ("sb_publishable_...") or the legacy anon
 * key - both are safe in the browser because Row Level Security protects
 * the data. Never put the secret / service_role key here.
 *
 * If the VITE_SUPABASE_* variables are missing we export `null` and the app
 * falls back to "Demo login" (a `dev:<email>` token the server accepts only
 * when DEV_AUTH_BYPASS=true). That keeps the project runnable on any laptop.
 */
import { createClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL;
const anonKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || import.meta.env.VITE_SUPABASE_ANON_KEY;

// Guard against the most dangerous misconfiguration: a secret key in the bundle.
if (anonKey && (anonKey.startsWith('sb_secret_') || /service_role/.test(atobSafe(anonKey.split('.')[1])))) {
  throw new Error('A Supabase SECRET key is configured in the browser. Use the publishable/anon key in client/.env.');
}
function atobSafe(part = '') {
  try {
    return atob(part.replace(/-/g, '+').replace(/_/g, '/'));
  } catch {
    return '';
  }
}

export const isSupabaseConfigured = Boolean(url && anonKey);

export const supabase = isSupabaseConfigured
  ? createClient(url, anonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        // Picks the session out of the URL after a magic-link redirect.
        detectSessionInUrl: true,
      },
    })
  : null;

export const AVATAR_BUCKET = import.meta.env.VITE_AVATAR_BUCKET || 'avatars';
export const TICKET_BUCKET = import.meta.env.VITE_TICKET_BUCKET || 'tickets';
