import { Link, Navigate, useLocation } from 'react-router-dom';
import { ShieldAlert } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { LoadingState } from './States';

export function RequireAuth({ children }) {
  const { user, authReady } = useStore();
  const location = useLocation();

  if (!authReady) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-16">
        <LoadingState label="Checking session..." />
      </div>
    );
  }

  if (!user) {
    const returnTo = `${location.pathname}${location.search}`;
    return <Navigate to={`/login?returnTo=${encodeURIComponent(returnTo)}`} replace />;
  }

  return children;
}

export function RequireAdmin({ children }) {
  const { user, isAdmin, authReady, isDemoMode } = useStore();
  const location = useLocation();

  if (!authReady) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-16">
        <LoadingState label="Verifying permissions..." />
      </div>
    );
  }

  if (!user) {
    const returnTo = `${location.pathname}${location.search}`;
    return <Navigate to={`/login?returnTo=${encodeURIComponent(returnTo)}`} replace />;
  }

  if (!isAdmin) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-canvas px-4 py-16">
        <div className="max-w-md rounded-xl border border-line bg-surface p-8 text-center shadow-[var(--shadow-card)]">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-lg bg-red-50 dark:bg-red-950/40 text-red-600 dark:text-red-400">
            <ShieldAlert className="h-6 w-6" aria-hidden="true" />
          </div>
          <h1 className="mt-4 font-display text-xl font-bold text-ink">Admin access required</h1>
          <p className="mt-2 text-sm leading-relaxed text-ink-muted">
            You are signed in as <span className="font-medium text-ink">{user.email}</span> (
            {user.role}). Only administrators can access the ApexFrontLabs dashboard.
          </p>
          {isDemoMode && (
            <p className="mt-3 text-xs text-amber-700 dark:text-amber-300">
              Demo mode note: client-side route guards are for demonstration only and are not
              secure.
            </p>
          )}
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <Link
              to="/"
              className="rounded-lg bg-brand px-4 py-2 text-sm font-medium text-brand-ink transition-colors hover:bg-brand-hover"
            >
              Return to Storefront
            </Link>
            <Link
              to="/account/downloads"
              className="rounded-lg border border-line bg-surface px-4 py-2 text-sm font-medium text-ink transition-colors hover:bg-surface-alt"
            >
              My Downloads
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return children;
}
