import { Link } from 'react-router-dom';
import { useId } from 'react';
import SeoHead from '../components/SeoHead';

export default function NotFoundPage() {
  const gradId = useId();
  return (
    <div className="mx-auto flex max-w-2xl flex-col items-center justify-center px-4 py-20 text-center sm:px-6">
      <SeoHead title="Page Not Found" noIndex />
      <svg
        width="240"
        height="130"
        viewBox="0 0 240 130"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="w-60 max-w-full"
      >
        <defs>
          <linearGradient id={gradId} x1="20" y1="110" x2="220" y2="20" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#06B6D4" />
            <stop offset="50%" stopColor="#3B82F6" />
            <stop offset="100%" stopColor="#8B5CF6" />
          </linearGradient>
        </defs>
        <rect
          x="10"
          y="10"
          width="220"
          height="110"
          rx="14"
          className="stroke-line fill-surface"
          strokeWidth="1.5"
        />
        <path
          d="M36 90L72 90M168 90L204 90"
          stroke={`url(#${gradId})`}
          strokeWidth="1.5"
          strokeDasharray="4 4"
        />
        <text
          x="120"
          y="78"
          textAnchor="middle"
          fontFamily="Plus Jakarta Sans, sans-serif"
          fontWeight="700"
          fontSize="56"
          fill={`url(#${gradId})`}
        >
          404
        </text>
        <circle cx="72" cy="90" r="3" fill="#06B6D4" />
        <circle cx="168" cy="90" r="3" fill="#8B5CF6" />
      </svg>

      <h1 className="mt-6 font-display text-3xl font-bold text-ink">Page not found</h1>
      <p className="mt-2 max-w-md text-sm leading-relaxed text-ink-muted">
        The route you requested does not exist or may have moved. Head back to the storefront or
        browse our template catalog.
      </p>
      <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
        <Link
          to="/"
          className="rounded-lg bg-brand px-5 py-2.5 text-sm font-semibold text-brand-ink transition-colors hover:bg-brand-hover"
        >
          Back to Home
        </Link>
        <Link
          to="/templates"
          className="rounded-lg border border-line bg-surface px-5 py-2.5 text-sm font-semibold text-ink transition-colors hover:bg-surface-alt"
        >
          Browse Templates
        </Link>
      </div>
    </div>
  );
}
