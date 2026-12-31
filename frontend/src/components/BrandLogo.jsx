import { useId } from 'react';

export default function BrandLogo({ className = '' }) {
  const gradId = useId();
  return (
    <span
      className={`inline-flex items-center gap-2.5 whitespace-nowrap shrink-0 select-none ${className}`}
    >
      <svg
        width="28"
        height="28"
        viewBox="0 0 32 32"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="h-7 w-7 shrink-0"
      >
        <defs>
          <linearGradient
            id={gradId}
            x1="4"
            y1="28"
            x2="28"
            y2="4"
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0%" stopColor="#06B6D4" />
            <stop offset="52%" stopColor="#3B82F6" />
            <stop offset="100%" stopColor="#8B5CF6" />
          </linearGradient>
        </defs>
        {/* Outer geometric triangular A */}
        <path
          d="M16 3.2L28.2 27.2H22.8L16 13.6L9.2 27.2H3.8L16 3.2Z"
          stroke={`url(#${gradId})`}
          strokeWidth="2.1"
          strokeLinejoin="round"
        />
        {/* Inner circuit crossbar and nodes */}
        <path
          d="M11.6 21.8H20.4"
          stroke={`url(#${gradId})`}
          strokeWidth="2"
          strokeLinecap="round"
        />
        <path
          d="M16 13.6V21.8"
          stroke={`url(#${gradId})`}
          strokeWidth="1.5"
          strokeLinecap="round"
        />
        <circle cx="16" cy="13.6" r="2.1" fill={`url(#${gradId})`} />
        <circle cx="11.6" cy="21.8" r="1.8" fill="#06B6D4" />
        <circle cx="20.4" cy="21.8" r="1.8" fill="#8B5CF6" />
      </svg>
      <span className="font-display text-[1.15rem] tracking-[-0.025em] leading-none">
        <span className="font-bold text-ink">Apex</span>
        <span className="font-medium text-ink-muted">FrontLabs</span>
      </span>
    </span>
  );
}
