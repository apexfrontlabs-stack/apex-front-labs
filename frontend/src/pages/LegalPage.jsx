import { Link } from 'react-router-dom';
import { AlertTriangle } from 'lucide-react';
import SeoHead from '../components/SeoHead';
import Breadcrumbs from '../components/Breadcrumbs';

const LEGAL_DOCS = {
  terms: {
    title: 'Terms of Service',
    updated: 'Draft — Requires Legal Review',
    sections: [
      {
        heading: '1. Overview',
        body: 'These Terms of Service govern your access to the ApexFrontLabs storefront, digital template downloads, buyer account portal, and custom backend engineering services. Customize this draft with your registered business entity, jurisdiction, and contact address before accepting live payments.',
      },
      {
        heading: '2. Digital Products & Delivery',
        body: 'Templates are delivered digitally as downloadable .zip source archives together with setup documentation. Access is linked to your buyer account email and issued license key.',
      },
      {
        heading: '3. Acceptable Use',
        body: 'You may not attempt to bypass license checks, probe non-public endpoints, redistribute source archives as competing templates, or upload malicious files through project inquiry forms.',
      },
      {
        heading: '4. Custom Engineering Engagements',
        body: 'Custom backend services such as Template Setup & Deploy, Node.js + PostgreSQL API development, and SaaS MVPs are delivered under a separate written statement of work defining milestones, revisions, and ownership.',
      },
    ],
  },
  privacy: {
    title: 'Privacy Policy',
    updated: 'Draft — Requires Legal Review',
    sections: [
      {
        heading: '1. Data We Collect',
        body: 'In live API deployments, ApexFrontLabs stores account email addresses, role assignments, order snapshots, issued license keys, and service inquiry submissions required to deliver templates and support.',
      },
      {
        heading: '2. Demo Mode Storage',
        body: 'When running in standalone demo mode without a configured VITE_API_URL backend, all data is stored locally inside your browser using localStorage (under the afl:v1:* prefix) and IndexedDB. Nothing is sent to external servers.',
      },
      {
        heading: '3. Authentication Cookies & Tokens',
        body: 'In API mode, short-lived access tokens remain strictly in browser memory, while refresh sessions use httpOnly, Secure cookies sent over HTTPS.',
      },
      {
        heading: '4. Data Retention & Requests',
        body: 'Add your formal data retention schedule, GDPR/CCPA contact email, and sub-processor list (such as your payment processor and hosting provider) before production launch.',
      },
    ],
  },
  refund: {
    title: 'Refund Policy',
    updated: 'Draft — Requires Legal Review',
    sections: [
      {
        heading: '1. Digital Source Code Policy',
        body: 'Because downloadable .zip source archives cannot be physically returned once accessed, refunds are generally evaluated only if the archive is materially defective, corrupted, or fails to match its published technical specification.',
      },
      {
        heading: '2. Request Window',
        body: 'Specify your official refund window (for example, 14 days from purchase) and verification process with your payment processor before launching commercially.',
      },
      {
        heading: '3. Support Before Refund',
        body: 'If you run into setup or build difficulties with a purchased release, contact ApexFrontLabs support with your license key and environment details so we can troubleshoot the issue first.',
      },
    ],
  },
  license: {
    title: 'License Agreement',
    updated: 'Draft — Requires Legal Review',
    sections: [
      {
        heading: '1. Standard License (1 Project)',
        body: 'Grants a non-exclusive, non-transferable right to use one ApexFrontLabs template to build a single end-product for yourself or one paying client.',
      },
      {
        heading: '2. Agency Extended License (Unlimited Projects)',
        body: 'Grants a non-exclusive, non-transferable right to use the template across unlimited commercial and client end-products built by your organization.',
      },
      {
        heading: '3. Restrictions',
        body: 'Under both licenses, you may not resell, redistribute, sublicense, or publish the raw source code or modified starter as a competing template, UI kit, theme, or boilerplate marketplace product.',
      },
      {
        heading: '4. Updates & Versioning',
        body: 'Your license grants access to the versioned source archive and setup documentation purchased at checkout. Major future version upgrades are not guaranteed as free lifetime updates unless explicitly specified in a written agreement.',
      },
    ],
  },
};

export default function LegalPage({ docKey = 'terms' }) {
  const doc = LEGAL_DOCS[docKey] || LEGAL_DOCS.terms;

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 lg:px-8">
      <SeoHead title={doc.title} description={`${doc.title} for ApexFrontLabs (draft pending legal review).`} />
      <Breadcrumbs items={[{ label: 'Home', to: '/' }, { label: 'Legal' }, { label: doc.title }]} />

      <div className="rounded-lg border border-amber-200 dark:border-amber-900/60 bg-amber-50 dark:bg-amber-950/30 p-4 text-sm text-amber-900 dark:text-amber-200">
        <div className="flex items-start gap-2.5">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <p>
            <strong>Draft notice:</strong> This document is a starter template and requires review
            by qualified legal counsel before commercial launch.
          </p>
        </div>
      </div>

      <article className="mt-8 rounded-xl border border-line bg-surface p-6 shadow-[var(--shadow-card)] sm:p-10">
        <p className="font-mono text-xs uppercase tracking-wider text-ink-muted">{doc.updated}</p>
        <h1 className="mt-2 font-display text-3xl font-bold text-ink">{doc.title}</h1>

        <div className="mt-8 space-y-8">
          {doc.sections.map((section) => (
            <section key={section.heading}>
              <h2 className="font-display text-lg font-semibold text-ink">{section.heading}</h2>
              <p className="mt-2 text-[15px] leading-relaxed text-ink-muted">{section.body}</p>
            </section>
          ))}
        </div>

        <div className="mt-10 flex flex-wrap gap-4 border-t border-line pt-6 text-xs text-ink-muted">
          <Link to="/terms" className="hover:text-ink underline underline-offset-4">
            Terms of Service
          </Link>
          <Link to="/privacy" className="hover:text-ink underline underline-offset-4">
            Privacy Policy
          </Link>
          <Link to="/refund-policy" className="hover:text-ink underline underline-offset-4">
            Refund Policy
          </Link>
          <Link to="/license" className="hover:text-ink underline underline-offset-4">
            License Agreement
          </Link>
        </div>
      </article>
    </div>
  );
}
