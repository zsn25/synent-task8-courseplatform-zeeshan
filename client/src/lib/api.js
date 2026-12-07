// LearnLoop — API client. Same-origin `/api` (Vite proxy locally, Vercel rewrite in production),
// so the httpOnly session cookie just works.
import axios from 'axios';

export const api = axios.create({ baseURL: '/api', withCredentials: true, timeout: 90_000 });

/** Human-readable message from any API/network error. */
export function errorMessage(err, fallback = 'Something went wrong. Please try again.') {
  if (err?.response?.data?.error?.message) return err.response.data.error.message;
  if (err?.code === 'ECONNABORTED') return 'The server took too long to respond. Please try again.';
  if (err?.request && !err.response) return 'Cannot reach the server. Check your connection and try again.';
  return fallback;
}

export const errorCode = (err) => err?.response?.data?.error?.code;

/* ---------- slow-request tracking (for the "waking up the server" banner) ---------- */

const SLOW_MS = 4000;
let pending = 0;
let slowTimer = null;
const listeners = new Set();
let isSlow = false;

const emit = (value) => {
  if (value === isSlow) return;
  isSlow = value;
  listeners.forEach((fn) => fn(value));
};

export function onSlowChange(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

api.interceptors.request.use((config) => {
  pending += 1;
  if (!slowTimer) slowTimer = setTimeout(() => emit(true), SLOW_MS);
  return config;
});

const done = () => {
  pending = Math.max(0, pending - 1);
  if (pending === 0) {
    clearTimeout(slowTimer);
    slowTimer = null;
    emit(false);
  }
};

api.interceptors.response.use(
  (res) => {
    done();
    return res;
  },
  (err) => {
    done();
    return Promise.reject(err);
  }
);
