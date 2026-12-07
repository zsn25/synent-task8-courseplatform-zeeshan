// Small shared UI pieces.
import { Link, Navigate, useLocation } from 'react-router';
import { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext.jsx';
import { onSlowChange } from '../lib/api.js';
import { formatINR } from '../lib/format.js';

export function Spinner({ className = 'h-5 w-5' }) {
  return (
    <svg className={`animate-spin ${className}`} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" opacity="0.25" />
      <path d="M22 12a10 10 0 0 0-10-10" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

export function PageLoader() {
  return (
    <div className="flex min-h-[50vh] items-center justify-center text-brand-500" role="status">
      <Spinner className="h-8 w-8" />
      <span className="sr-only">Loading…</span>
    </div>
  );
}

export const Skeleton = ({ className = '' }) => <div className={`skeleton rounded-lg ${className}`} aria-hidden="true" />;

export function Price({ paise, className = '' }) {
  return <span className={className}>{formatINR(paise)}</span>;
}

export function EmptyState({ icon = '📭', title, children, action }) {
  return (
    <div className="card mx-auto max-w-lg px-6 py-12 text-center">
      <div className="mb-3 text-4xl" aria-hidden="true">{icon}</div>
      <h2 className="text-lg font-bold">{title}</h2>
      {children && <p className="mt-2 text-zinc-400">{children}</p>}
      {action && <div className="mt-6">{action}</div>}
    </div>
  );
}

export function Field({ label, error, id, hint, children }) {
  return (
    <div>
      <label htmlFor={id} className="label">{label}</label>
      {children}
      {hint && !error && <p className="mt-1 text-xs text-zinc-500">{hint}</p>}
      {error && <p className="mt-1 text-sm text-red-400" id={`${id}-error`}>{error}</p>}
    </div>
  );
}

export function Alert({ tone = 'info', children }) {
  const tones = {
    info: 'border-brand-500/30 bg-brand-500/10 text-brand-300',
    error: 'border-red-500/30 bg-red-500/10 text-red-300',
    success: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300',
    warning: 'border-amber-500/30 bg-amber-500/10 text-amber-300',
  };
  return <div role={tone === 'error' ? 'alert' : 'status'} className={`rounded-lg border px-4 py-3 text-sm ${tones[tone]}`}>{children}</div>;
}

/** Banner shown when any API call takes longer than 4s (Render free tier cold start). */
export function ServerWakeNotice() {
  const [slow, setSlow] = useState(false);
  useEffect(() => onSlowChange(setSlow), []);
  if (!slow) return null;
  return (
    <div className="fixed inset-x-0 bottom-4 z-50 mx-auto w-fit max-w-[92vw] rounded-full bg-ink px-5 py-2.5 text-sm text-white shadow-lg" role="status">
      <span className="inline-flex items-center gap-2">
        <Spinner className="h-4 w-4" /> Waking up the server — the first load can take up to a minute…
      </span>
    </div>
  );
}

export function ProtectedRoute({ children }) {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) return <PageLoader />;
  if (!user) return <Navigate to={`/login?next=${encodeURIComponent(location.pathname + location.search)}`} replace />;
  return children;
}

export function AdminRoute({ children }) {
  const { user, loading } = useAuth();
  if (loading) return <PageLoader />;
  if (!user) return <Navigate to="/login?next=/admin" replace />;
  if (user.role !== 'admin') return <Navigate to="/" replace />;
  return children;
}

export function Pagination({ page, pages, onChange }) {
  if (pages <= 1) return null;
  return (
    <nav className="mt-8 flex items-center justify-center gap-2" aria-label="Pagination">
      <button className="btn-secondary" disabled={page <= 1} onClick={() => onChange(page - 1)}>← Previous</button>
      <span className="px-3 text-sm text-zinc-400">Page {page} of {pages}</span>
      <button className="btn-secondary" disabled={page >= pages} onClick={() => onChange(page + 1)}>Next →</button>
    </nav>
  );
}

export function BackLink({ to, children }) {
  return (
    <Link to={to} className="mb-4 inline-flex items-center gap-1 text-sm font-medium text-zinc-400 hover:text-brand-400">
      ← {children}
    </Link>
  );
}
