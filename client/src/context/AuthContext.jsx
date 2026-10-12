/**
 * AuthContext - one place that knows "who is logged in".
 *
 * It holds two related pieces of state:
 *   session - the Supabase session (or a demo session in dev mode)
 *   profile - the YatSwap profile from MongoDB (GET /api/users/me)
 *
 * Any component can read them with the `useAuth()` hook instead of passing
 * props through every level (this is what Context is for).
 */
import { createContext, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { supabase, isSupabaseConfigured } from '../lib/supabase';
import { registerAuthHandlers, getErrorMessage } from '../api/client';
import { usersApi } from '../api/endpoints';

export const AuthContext = createContext(null);

const DEV_SESSION_KEY = 'yatswap.devSession';
/** Profile details typed at sign-up, applied after the first real login. */
const PENDING_PROFILE_KEY = 'yatswap.pendingProfile';

const readJson = (key) => {
  try {
    return JSON.parse(localStorage.getItem(key) || 'null');
  } catch {
    return null;
  }
};

const hasStoredAuth = () => {
  try {
    if (localStorage.getItem(DEV_SESSION_KEY)) return true;
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.startsWith('sb-') && k.endsWith('-auth-token')) {
        const val = localStorage.getItem(k);
        if (val && val !== 'null') return true;
      }
    }
  } catch {
    return false;
  }
  return false;
};

/** Convert a Supabase session into the small shape the app needs. */
const fromSupabase = (s) =>
  s && s.user
    ? {
        token: s.access_token,
        email: s.user.email || '',
        displayName: s.user.user_metadata?.displayName || '',
      }
    : null;

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null);
  const [profile, setProfile] = useState(null);
  // If no auth tokens exist in storage, start initializing as false immediately
  const [initializing, setInitializing] = useState(() => hasStoredAuth());
  const [profileError, setProfileError] = useState('');

  // The axios interceptor runs outside React, so it reads the latest
  // session through a ref rather than a stale closure.
  const sessionRef = useRef(null);
  sessionRef.current = session;

  const signOut = useCallback(async () => {
    if (supabase) {
      try {
        await supabase.auth.signOut();
      } catch {}
    }
    try {
      localStorage.removeItem(DEV_SESSION_KEY);
    } catch {}
    setSession(null);
    setProfile(null);
    setProfileError('');
  }, []);

  // Register axios handlers once, before any child effect fires a request.
  const registered = useRef(false);
  if (!registered.current) {
    registered.current = true;
    registerAuthHandlers({
      tokenGetter: async () => {
        if (supabase) {
          try {
            const { data } = await supabase.auth.getSession();
            return fromSupabase(data?.session);
          } catch {
            return sessionRef.current;
          }
        }
        return sessionRef.current;
      },
      unauthorizedHandler: () => {
        if (sessionRef.current) signOut();
      },
    });
  }

  /* ---------- 1. restore an existing session on page load ---------- */
  useEffect(() => {
    let mounted = true;

    // Safety fallback: never leave the screen stuck in initializing state
    const safetyTimer = setTimeout(() => {
      if (mounted) setInitializing(false);
    }, 1500);

    if (supabase) {
      supabase.auth.getSession()
        .then(({ data }) => {
          if (!mounted) return;
          setSession(fromSupabase(data?.session));
          setInitializing(false);
        })
        .catch(() => {
          if (mounted) setInitializing(false);
        });

      const { data: sub } = supabase.auth.onAuthStateChange((_event, s) => {
        if (!mounted) return;
        setSession(fromSupabase(s));
        setInitializing(false);
      });

      return () => {
        mounted = false;
        clearTimeout(safetyTimer);
        sub?.subscription?.unsubscribe();
      };
    }

    const saved = readJson(DEV_SESSION_KEY);
    setSession(saved);
    setInitializing(false);
    clearTimeout(safetyTimer);
    return () => {
      mounted = false;
      clearTimeout(safetyTimer);
    };
  }, []);

  /* ---------- 2. load the Mongo profile whenever the user changes ---------- */
  // Keyed on email (not the token) so silent token refreshes don't refetch.
  const email = session?.email;
  const loadProfile = useCallback(async () => {
    try {
      let me = await usersApi.me();

      // Apply details captured on the Register page (first login only).
      const pending = readJson(PENDING_PROFILE_KEY);
      if (pending && pending.email === me.email) {
        const { email: _ignored, ...fields } = pending;
        me = { ...me, ...(await usersApi.update(fields)) };
        localStorage.removeItem(PENDING_PROFILE_KEY);
      }

      setProfile(me);
      setProfileError('');
      return me;
    } catch (err) {
      setProfileError(getErrorMessage(err));
      return null;
    }
  }, []);

  useEffect(() => {
    if (!email) return;
    setInitializing(true);
    loadProfile().finally(() => setInitializing(false));
  }, [email, loadProfile]);

  /* ---------- 3. actions exposed to pages ---------- */

  /** Email + password login. */
  const signInWithPassword = useCallback(async (emailAddr, password) => {
    const { error } = await supabase.auth.signInWithPassword({ email: emailAddr, password });
    if (error) throw error;
  }, []);

  /** Send a magic link / 6-digit code to the user's inbox. */
  const sendEmailOtp = useCallback(async (emailAddr) => {
    const { error } = await supabase.auth.signInWithOtp({
      email: emailAddr,
      options: { emailRedirectTo: `${window.location.origin}/dashboard`, shouldCreateUser: true },
    });
    if (error) throw error;
  }, []);

  /** Verify the 6-digit code from the OTP email. */
  const verifyEmailOtp = useCallback(async (emailAddr, code) => {
    const { error } = await supabase.auth.verifyOtp({ email: emailAddr, token: code, type: 'email' });
    if (error) throw error;
  }, []);

  /**
   * Create an account. Returns { needsConfirmation } - true when Supabase
   * requires the user to click the email link before a session exists.
   */
  const signUp = useCallback(async ({ email: emailAddr, password, ...profileFields }) => {
    localStorage.setItem(PENDING_PROFILE_KEY, JSON.stringify({ email: emailAddr.toLowerCase(), ...profileFields }));

    if (!supabase) {
      // Demo mode: create the session locally; the server upserts the user.
      const devSession = { token: `dev:${emailAddr.toLowerCase()}`, email: emailAddr.toLowerCase(), displayName: profileFields.displayName };
      localStorage.setItem(DEV_SESSION_KEY, JSON.stringify(devSession));
      setSession(devSession);
      return { needsConfirmation: false };
    }

    const { data, error } = await supabase.auth.signUp({
      email: emailAddr,
      password,
      options: {
        data: { displayName: profileFields.displayName },
        emailRedirectTo: `${window.location.origin}/dashboard`,
      },
    });
    if (error) throw error;
    return { needsConfirmation: !data.session };
  }, []);

  /** Request password reset email via Supabase. */
  const resetPasswordForEmail = useCallback(async (emailAddr) => {
    if (!supabase) {
      return { success: true };
    }
    const { error } = await supabase.auth.resetPasswordForEmail(emailAddr, {
      redirectTo: `${window.location.origin}/login`,
    });
    if (error) throw error;
    return { success: true };
  }, []);

  /** Demo-only login used when Supabase keys are not configured. */
  const devLogin = useCallback(async (emailAddr, displayName = '') => {
    const devSession = { token: `dev:${emailAddr.trim().toLowerCase()}`, email: emailAddr.trim().toLowerCase(), displayName };
    localStorage.setItem(DEV_SESSION_KEY, JSON.stringify(devSession));
    setSession(devSession);
  }, []);

  /** PUT /api/users/me and keep context in sync. */
  const updateProfile = useCallback(async (fields) => {
    const updated = await usersApi.update(fields);
    setProfile((prev) => ({ ...prev, ...updated }));
    return updated;
  }, []);

  const deleteAccount = useCallback(async () => {
    await usersApi.remove();
    await signOut();
  }, [signOut]);

  const value = useMemo(
    () => ({
      session,
      profile,
      isAuthenticated: Boolean(session),
      initializing,
      profileError,
      isSupabaseConfigured,
      signInWithPassword,
      sendEmailOtp,
      verifyEmailOtp,
      resetPasswordForEmail,
      signUp,
      devLogin,
      signOut,
      refreshProfile: loadProfile,
      updateProfile,
      deleteAccount,
    }),
    [
      session,
      profile,
      initializing,
      profileError,
      signInWithPassword,
      sendEmailOtp,
      verifyEmailOtp,
      resetPasswordForEmail,
      signUp,
      devLogin,
      signOut,
      loadProfile,
      updateProfile,
      deleteAccount,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
