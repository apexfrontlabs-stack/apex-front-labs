import { Check, X } from 'lucide-react';
import SeoHead from '../components/SeoHead';
import Breadcrumbs from '../components/Breadcrumbs';

const ALLOWED = [
  'Standard License: build 1 website or app for yourself or for 1 client.',
  'Agency Extended License: build unlimited client websites.',
  'Customize the code, design and content inside your licensed end-products.',
];

const PROHIBITED = [
  'Reselling or sublicensing templates, either as-is or modified.',
  'Sharing .zip archives or source files with unlicensed people.',
  'Uploading source code to public repositories, template marketplaces or file-sharing sites.',
  'Removing copyright headers from source files.',
];

function RuleList({ title, items, icon: Icon, tone }) {
  return (
    <section className="rounded-xl border border-line bg-surface p-6 shadow-[var(--shadow-card)]">
      <h2 className="font-display text-lg font-bold text-ink">{title}</h2>
      <ul className="mt-4 space-y-3 text-sm leading-relaxed text-ink-muted">
        {items.map((item) => (
          <li key={item} className="flex items-start gap-2.5">
            <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${tone}`} aria-hidden="true" />
            <span>{item}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

export default function LicensePage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 lg:px-8">
      <SeoHead title="License & Anti-Piracy Policy" description="Allowed and prohibited use of ApexFrontLabs templates." />
      <Breadcrumbs items={[{ label: 'Home', to: '/' }, { label: 'Legal' }, { label: 'License' }]} />

      <p className="font-mono text-xs uppercase tracking-wider text-ink-muted">Draft — Requires Legal Review</p>
      <h1 className="mt-2 font-display text-3xl font-bold text-ink">License &amp; Anti-Piracy Policy</h1>

      <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-2">
        <RuleList title="Allowed Use" items={ALLOWED} icon={Check} tone="text-emerald-600 dark:text-emerald-400" />
        <RuleList title="Strictly Prohibited Use" items={PROHIBITED} icon={X} tone="text-red-600 dark:text-red-400" />
      </div>

      <p className="mt-6 rounded-xl border border-brand bg-brand-soft p-5 text-sm font-semibold leading-relaxed text-ink">
        All purchases are bound to a unique{' '}
        <span className="font-mono">AFL-XXXX-XXXX-XXXX</span> License Key and buyer email.
        Unauthorized redistribution results in immediate license revocation and DMCA takedown.
      </p>
    </div>
  );
}