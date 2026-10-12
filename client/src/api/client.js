/**
 * Shared axios instance.
 *
 * - baseURL comes from VITE_API_URL ("/api" in dev, proxied by Vite).
 * - A request interceptor attaches `Authorization: Bearer <token>`.
 *   The token getter is registered by AuthContext so this module never
 *   imports React state directly.
 * - A response interceptor unwraps our `{ success, data }` envelope, so
 *   callers simply get `data`.
 */
import axios from 'axios';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api',
  timeout: 20000,
  headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
});

/** Set by AuthContext: () => Promise<{ token, displayName } | null> */
let getAuth = async () => null;
/** Set by AuthContext: called when the server says our session is invalid. */
let onUnauthorized = () => {};

export function registerAuthHandlers({ tokenGetter, unauthorizedHandler }) {
  if (tokenGetter) getAuth = tokenGetter;
  if (unauthorizedHandler) onUnauthorized = unauthorizedHandler;
}

api.interceptors.request.use(async (config) => {
  const auth = await getAuth();
  if (auth?.token) {
    config.headers.Authorization = `Bearer ${auth.token}`;
    // Used by the server only on the very first login to name the profile.
    if (auth.displayName) config.headers['X-Display-Name'] = encodeURIComponent(auth.displayName);
  }
  return config;
});

api.interceptors.response.use(
  (response) => response.data?.data,
  (error) => {
    if (error.response?.status === 401) onUnauthorized();
    return Promise.reject(error);
  }
);

/* ---------- error helpers used by every page ---------- */

/** Best human-readable message for any axios / JS error. */
export function getErrorMessage(error, fallback = 'Something went wrong. Please try again.') {
  if (!error) return '';
  if (error.response?.data?.message) {
    const { message, errors } = error.response.data;
    // "Validation failed" alone is not helpful - show the first field message.
    if (message === 'Validation failed' && errors?.length) return errors[0].message;
    return message;
  }
  if (error.code === 'ECONNABORTED') return 'The server took too long to respond.';
  if (error.message === 'Network Error') return 'Cannot reach YatSwap right now. Please check your connection and try again.';
  return error.message || fallback;
}

/** Map server field errors to `{ field: message }` for inline display. */
export function getFieldErrors(error) {
  const list = error?.response?.data?.errors || [];
  return list.reduce((acc, { field, message }) => {
    if (field && !acc[field]) acc[field] = message;
    return acc;
  }, {});
}

export default api;
