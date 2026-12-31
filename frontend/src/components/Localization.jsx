import { useState } from 'react';
import { Globe } from 'lucide-react';
import Modal from './Modal';
import { useStore } from '../context/StoreContext';
import { useToast } from '../context/ToastContext';
import { normalizeError } from '../services/api';

const TIER = 'Custom Language & RTL Localization ($100)';
const INPUT =
  'mt-1 w-full rounded-lg border border-line bg-canvas px-3 py-2 text-sm text-ink focus:border-brand focus:outline-none';

export function LanguageBadges({ languages }) {
  if (!languages?.length) return null;
  return (
    <ul className="mt-4 flex flex-wrap gap-2" aria-label="Supported languages">
      {languages.map((lang) => (
        <li key={lang} className="rounded-full border border-line bg-brand-soft px-3 py-1 text-xs font-semibold text-brand">
          {/^arabic$/i.test(lang) ? 'Arabic RTL' : lang}
        </li>
      ))}
    </ul>
  );
}

export function LocalizationCard({ template }) {
  const { user, submitLead } = useStore();
  const { pushToast } = useToast();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ name: '', email: '', message: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const openModal = () => {
    setForm({ name: user?.name || '', email: user?.email || '', message: `Please localize "${template.title}" into: ` });
    setError('');
    setOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      await submitLead({
        ...form,
        company: '',
        serviceTier: TIER,
        budget: '$100',
        templateSlug: template.slug,
        templateTitle: template.title,
      });
      pushToast('Localization request sent. We will reply by email.', 'success');
      setOpen(false);
    } catch (err) {
      setError(normalizeError(err).message);
    } finally {
      setBusy(false);
    }
  };

  const set = (key) => (e) => setForm((p) => ({ ...p, [key]: e.target.value }));

  return (
    <div className="rounded-xl border border-line bg-surface p-5 shadow-[var(--shadow-card)]">
      <h3 className="flex items-center gap-2 font-display text-base font-semibold text-ink">
        <Globe className="h-4 w-4 text-brand" aria-hidden="true" />
        Need a Custom Language? (+$100)
      </h3>
      <p className="mt-2 text-xs leading-relaxed text-ink-muted">
        Want this template translated and adapted into Arabic RTL, Spanish, French, German, or
        another language? Add our $100 localization service.
      </p>
      <button
        type="button"
        onClick={openModal}
        className="mt-4 w-full rounded-lg border border-brand px-4 py-2.5 text-sm font-semibold text-brand transition-colors hover:bg-brand-soft"
      >
        Request Custom Language ($100)
      </button>

      <Modal
        isOpen={open}
        onClose={() => setOpen(false)}
        title="Request Custom Language ($100)"
        description={`Localization for ${template.title}.`}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <label className="block text-xs font-medium text-ink-muted">
            Your name *
            <input required value={form.name} onChange={set('name')} className={INPUT} />
          </label>
          <label className="block text-xs font-medium text-ink-muted">
            Email address *
            <input required type="email" value={form.email} onChange={set('email')} className={INPUT} />
          </label>
          <label className="block text-xs font-medium text-ink-muted">
            Target language and notes *
            <textarea required rows={3} value={form.message} onChange={set('message')} className={INPUT} />
          </label>
          {error && <p role="alert" className="text-sm text-red-600 dark:text-red-400">{error}</p>}
          <button
            type="submit"
            disabled={busy}
            className="w-full rounded-lg bg-brand px-4 py-2.5 text-sm font-semibold text-brand-ink hover:bg-brand-hover disabled:opacity-60"
          >
            {busy ? 'Sending...' : 'Send Request'}
          </button>
        </form>
      </Modal>
    </div>
  );
}