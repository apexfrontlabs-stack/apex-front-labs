import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Check, CheckCircle2, Send } from 'lucide-react';
import SeoHead from '../components/SeoHead';
import Breadcrumbs from '../components/Breadcrumbs';
import { useStore } from '../context/StoreContext';
import { useToast } from '../context/ToastContext';
import { SERVICE_TIERS } from '../utils/constants';
import { normalizeError } from '../services/api';

const LOCALIZATION = 'Custom Language & RTL Localization ($100)';
const TIERS = [
  ...SERVICE_TIERS,
  {
    id: 'localization',
    name: 'Custom Language & RTL Localization',
    value: LOCALIZATION,
    priceLabel: '$100',
    priceNote: 'Fixed price per template',
    summary: 'Translate and adapt any English-only or existing ApexFrontLabs template into your target language.',
    deliverables: [
      'Arabic with full RTL mirroring',
      'Spanish, French, German, Urdu and more',
      'Translation dictionary setup',
      'Responsive QA',
    ],
  },
];
const DEFAULT_BUDGET = '$500 – $1,000';
const FIELD =
  'mt-1 w-full rounded-lg border border-line bg-canvas px-3 text-sm text-ink focus:border-brand focus:outline-none';

export default function ServicesPage() {
  const { user, submitLead, templates } = useStore();
  const { pushToast } = useToast();
  const [params] = useSearchParams();
  const slug = params.get('template');
  const wantsLocalization = params.get('tier') === 'localization' || Boolean(slug);

  const emptyForm = () => ({
    name: user?.name || '',
    email: user?.email || '',
    company: '',
    serviceTier: SERVICE_TIERS[1].name,
    budget: DEFAULT_BUDGET,
    message: '',
  });
  const [form, setForm] = useState(emptyForm);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [submitted, setSubmitted] = useState(false);

  const selectTier = (serviceTier) =>
    setForm((prev) => ({
      ...prev,
      serviceTier,
      budget:
        serviceTier === LOCALIZATION ? '$100' : prev.budget === '$100' ? DEFAULT_BUDGET : prev.budget,
    }));

  const scrollToForm = () =>
    document.getElementById('service-inquiry-form')?.scrollIntoView({ behavior: 'smooth', block: 'start' });

  useEffect(() => {
    if (!wantsLocalization) return;
    selectTier(LOCALIZATION);
    scrollToForm();
  }, [wantsLocalization, slug]);

  const handleSelectTier = (tierName) => {
    selectTier(tierName);
    scrollToForm();
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setBusy(true);
    try {
      const template = slug ? templates.find((t) => t.slug === slug) : null;
      await submitLead({
        ...form,
        ...(template && { templateSlug: template.slug, templateTitle: template.title }),
      });
      setSubmitted(true);
      pushToast('Inquiry received. We added your request to our project queue.', 'success');
      setForm(emptyForm());
    } catch (err) {
      setErrorMsg(normalizeError(err).message);
    } finally {
      setBusy(false);
    }
  };

  const field = (key, label, props = {}) => (
    <div>
      <label htmlFor={`lead-${key}`} className="block text-xs font-medium text-ink-muted">{label}</label>
      <input
        id={`lead-${key}`}
        value={form[key]}
        onChange={(e) => setForm((p) => ({ ...p, [key]: e.target.value }))}
        className={`${FIELD} h-10`}
        {...props}
      />
    </div>
  );

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <SeoHead
        title="Custom Backend Services"
        description="Hire ApexFrontLabs for template deployment, Node.js + PostgreSQL REST APIs, localization, and custom multilingual SaaS MVPs."
      />
      <Breadcrumbs items={[{ label: 'Home', to: '/' }, { label: 'Backend Services' }]} />

      <div className="max-w-3xl">
        <p className="font-mono text-xs font-medium uppercase tracking-wider text-brand">Custom Engineering</p>
        <h1 className="mt-2 font-display text-3xl font-bold text-ink sm:text-4xl">
          Custom Node.js + PostgreSQL Backend Services
        </h1>
        <p className="mt-3 text-base leading-relaxed text-ink-muted">
          Pair any ApexFrontLabs frontend template with a production backend, secure auth, database
          migrations, verified payment webhooks, and deployment support.
        </p>
      </div>

      <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-4">
        {TIERS.map((tier, idx) => (
          <div
            key={tier.id}
            className={`flex flex-col rounded-xl border bg-surface p-6 shadow-[var(--shadow-card)] ${
              idx === 1 ? 'border-brand' : 'border-line'
            }`}
          >
            <h2 className="font-display text-lg font-bold text-ink">{tier.name}</h2>
            <p className="mt-3 font-display text-3xl font-bold text-ink tabular-nums">{tier.priceLabel}</p>
            <p className="mt-1 text-xs text-ink-muted">{tier.priceNote}</p>
            <p className="mt-4 text-sm leading-relaxed text-ink-muted">{tier.summary}</p>
            <ul className="mt-5 flex-1 space-y-2.5 border-t border-line pt-5 text-sm text-ink-muted">
              {tier.deliverables.map((item) => (
                <li key={item} className="flex items-start gap-2">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-brand" aria-hidden="true" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
            <button
              type="button"
              onClick={() => handleSelectTier(tier.value || tier.name)}
              className={`mt-6 w-full rounded-lg px-4 py-2.5 text-sm font-semibold transition-colors ${
                idx === 1
                  ? 'bg-brand text-brand-ink hover:bg-brand-hover'
                  : 'border border-line bg-surface-alt text-ink hover:border-brand'
              }`}
            >
              {tier.value ? 'Request Localization' : 'Inquire About This Package'}
            </button>
          </div>
        ))}
      </div>

      <section
        id="service-inquiry-form"
        className="mt-16 scroll-mt-24 rounded-xl border border-line bg-surface p-6 shadow-[var(--shadow-card)] sm:p-8 lg:max-w-3xl"
      >
        <h2 className="font-display text-2xl font-bold text-ink">Start a Service Inquiry</h2>
        <p className="mt-1.5 text-sm text-ink-muted">
          Submit your scope below. Every inquiry is saved as a lead inside the Admin Service Leads queue.
        </p>

        {submitted && (
          <div className="mt-5 flex items-start gap-3 rounded-lg border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50 dark:bg-emerald-950/30 p-4 text-sm text-ink">
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
            <div>
              <p className="font-semibold">Inquiry submitted successfully</p>
              <p className="mt-0.5 text-ink-muted">
                Thank you for reaching out. We will review your project brief and reply by email.
              </p>
            </div>
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {field('name', 'Full name *', { required: true })}
            {field('email', 'Work email *', { type: 'email', required: true })}
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            {field('company', 'Company (optional)')}
            <div>
              <label htmlFor="lead-tier" className="block text-xs font-medium text-ink-muted">Package</label>
              <select id="lead-tier" value={form.serviceTier} onChange={(e) => selectTier(e.target.value)} className={`${FIELD} h-10`}>
                {SERVICE_TIERS.map((tier) => (
                  <option key={tier.id} value={tier.name}>
                    {tier.name} ({tier.priceLabel})
                  </option>
                ))}
                <option value={LOCALIZATION}>{LOCALIZATION}</option>
                <option value="Custom Backend Inquiry">Custom Scope</option>
              </select>
            </div>
            <div>
              <label htmlFor="lead-budget" className="block text-xs font-medium text-ink-muted">Estimated budget</label>
              <select
                id="lead-budget"
                value={form.budget}
                onChange={(e) => setForm((p) => ({ ...p, budget: e.target.value }))}
                className={`${FIELD} h-10`}
              >
                {['$100', 'Under $300', DEFAULT_BUDGET, '$1,200 – $3,000', '$3,000+'].map((b) => (
                  <option key={b} value={b}>{b}</option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="lead-message" className="block text-xs font-medium text-ink-muted">Project details *</label>
            <textarea
              id="lead-message"
              required
              rows={5}
              value={form.message}
              onChange={(e) => setForm((p) => ({ ...p, message: e.target.value }))}
              placeholder="Share which template you plan to use, target language or backend needs, and timeline."
              className={`${FIELD} py-2`}
            />
          </div>

          {errorMsg && <p role="alert" className="text-sm text-red-600 dark:text-red-400">{errorMsg}</p>}

          <button
            type="submit"
            disabled={busy}
            className="inline-flex items-center gap-2 rounded-lg bg-brand px-5 py-2.5 text-sm font-semibold text-brand-ink transition-colors hover:bg-brand-hover disabled:opacity-60"
          >
            <Send className="h-4 w-4" aria-hidden="true" />
            {busy ? 'Submitting...' : 'Submit Inquiry'}
          </button>
        </form>
      </section>
    </div>
  );
}