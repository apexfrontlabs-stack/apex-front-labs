import { AlertTriangle, RefreshCw } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useStore } from '../context/StoreContext';

export function LoadingState({ label = 'Loading...' }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex flex-col items-center justify-center rounded-xl border border-line bg-surface px-6 py-16 text-center shadow-[var(--shadow-card)]"
    >
      <div className="h-7 w-7 animate-spin rounded-full border-2 border-line border-t-brand" />
      <p className="mt-3 text-sm text-ink-muted">{label}</p>
    </div>
  );
}

export function ErrorState({ title = 'Something went wrong', message, onRetry }) {
  return (
    <div
      role="alert"
      className="flex flex-col items-center justify-center rounded-xl border border-red-200 dark:border-red-900/60 bg-surface px-6 py-14 text-center shadow-[var(--shadow-card)]"
    >
      <AlertTriangle className="h-7 w-7 text-red-600 dark:text-red-400" aria-hidden="true" />
      <h3 className="mt-3 font-display text-base font-semibold text-ink">{title}</h3>
      {message && <p className="mt-1.5 max-w-md text-sm text-ink-muted">{message}</p>}
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="mt-5 inline-flex items-center gap-2 rounded-lg bg-brand px-4 py-2 text-sm font-medium text-brand-ink transition-colors hover:bg-brand-hover"
        >
          <RefreshCw className="h-4 w-4" aria-hidden="true" />
          Retry
        </button>
      )}
    </div>
  );
}

export function EmptyState({
  icon: Icon,
  title,
  description,
  actionLabel,
  actionTo,
  onAction,
  showAdminShortcut = false,
}) {
  const { isAdmin } = useStore();
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-line bg-surface px-6 py-14 text-center shadow-[var(--shadow-card)]">
      {Icon && (
        <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-lg bg-surface-alt text-ink-muted">
          <Icon className="h-5 w-5" aria-hidden="true" />
        </div>
      )}
      <h3 className="font-display text-base font-semibold text-ink">{title}</h3>
      {description && <p className="mt-1.5 max-w-md text-sm leading-relaxed text-ink-muted">{description}</p>}
      <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
        {actionLabel && actionTo && (
          <Link
            to={actionTo}
            className="inline-flex items-center justify-center rounded-lg bg-brand px-4 py-2 text-sm font-medium text-brand-ink transition-colors hover:bg-brand-hover"
          >
            {actionLabel}
          </Link>
        )}
        {actionLabel && onAction && !actionTo && (
          <button
            type="button"
            onClick={onAction}
            className="inline-flex items-center justify-center rounded-lg bg-brand px-4 py-2 text-sm font-medium text-brand-ink transition-colors hover:bg-brand-hover"
          >
            {actionLabel}
          </button>
        )}
        {showAdminShortcut && isAdmin && (
          <Link
            to="/admin/templates"
            className="inline-flex items-center justify-center rounded-lg border border-line bg-surface px-4 py-2 text-sm font-medium text-ink transition-colors hover:bg-surface-alt"
          >
            Add Your First Template in Admin Panel
          </Link>
        )}
      </div>
    </div>
  );
}
