import { Link } from 'react-router-dom';
import { MessageSquare } from 'lucide-react';
import BrandLogo from './BrandLogo';
import { getWhatsAppHref } from '../utils/validation';

const COLUMNS = [
  {
    title: 'Storefront',
    links: [
      ['All Templates', '/templates'],
      ['Free Starters', '/templates?feature=free'],
      ['Bundles', '/bundles'],
      ['Backend Services', '/services'],
      ['My Downloads', '/account/downloads'],
    ],
  },
  {
    title: 'Legal',
    links: [
      ['Terms of Service', '/terms'],
      ['Privacy Policy', '/privacy'],
      ['Refund Policy', '/refund-policy'],
      ['License & Anti-Piracy Policy', '/license'],
    ],
  },
];

export default function Footer() {
  const whatsAppHref = getWhatsAppHref();

  return (
    <footer className="mt-auto border-t border-line bg-surface">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-10 md:grid-cols-4">
          <div className="md:col-span-2">
            <Link to="/" className="inline-block">
              <BrandLogo />
            </Link>
            <p className="mt-4 max-w-md text-sm leading-relaxed text-ink-muted">
              Production-grade multilingual and Arabic RTL React + Tailwind CSS templates with
              instant .zip source access, setup documentation, and custom Node.js + PostgreSQL
              backend engineering.
            </p>
            {whatsAppHref && (
              <a
                href={whatsAppHref}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-5 inline-flex items-center gap-2 rounded-lg border border-line bg-surface-alt px-4 py-2 text-sm font-medium text-ink transition-colors hover:border-brand hover:text-brand"
              >
                <MessageSquare className="h-4 w-4 shrink-0" aria-hidden="true" />
                Chat on WhatsApp (Custom Backend Projects)
              </a>
            )}
          </div>

          {COLUMNS.map((column) => (
            <div key={column.title}>
              <h3 className="font-display text-sm font-semibold text-ink">{column.title}</h3>
              <ul className="mt-3 space-y-2.5 text-sm text-ink-muted">
                {column.links.map(([label, to]) => (
                  <li key={to}>
                    <Link to={to} className="transition-colors hover:text-ink">
                      {label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="mt-10 border-t border-line pt-6 text-xs leading-relaxed text-ink-muted">
          <p>
            &copy; {new Date().getFullYear()} ApexFrontLabs. All rights reserved. Every template is
            licensed strictly for client or personal web development only. Redistribution,
            reselling, sublicensing, or uploading source code to any template marketplace, public
            GitHub repository, or file-sharing site is strictly prohibited and monitored.
          </p>
        </div>
      </div>
    </footer>
  );
}
