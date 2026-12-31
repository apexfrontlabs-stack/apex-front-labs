import { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, Save } from 'lucide-react';
import SeoHead from '../../components/SeoHead';
import OfferStrip from '../../components/OfferStrip';
import { useStore } from '../../context/StoreContext';
import { useToast } from '../../context/ToastContext';
import { isCouponExhausted, isCouponExpired } from '../../utils/validation';
import { normalizeError } from '../../services/api';

export default function AdminOfferBannerPage() {
  const { offerStrip, coupons, updateOfferStrip } = useStore();
  const { pushToast } = useToast();

  const [form, setForm] = useState({
    isActive: true,
    badge: '',
    text: '',
    couponCode: '',
    linkText: '',
    linkUrl: '/templates',
  });
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (offerStrip) {
      setForm({
        isActive: Boolean(offerStrip.isActive),
        badge: offerStrip.badge || '',
        text: offerStrip.text || '',
        couponCode: offerStrip.couponCode || '',
        linkText: offerStrip.linkText || '',
        linkUrl: offerStrip.linkUrl || '/templates',
      });
    }
  }, [offerStrip]);

  const couponWarning = useMemo(() => {
    const code = form.couponCode.trim().toUpperCase();
    if (!code) return null;
    const match = coupons.find((c) => c.code.toUpperCase() === code);
    if (!match) return `Coupon code "${code}" does not exist in Coupons.`;
    if (!match.isActive) return `Coupon code "${code}" is currently disabled.`;
    if (isCouponExpired(match)) return `Coupon code "${code}" has expired.`;
    if (isCouponExhausted(match)) return `Coupon code "${code}" has reached its maximum uses.`;
    return null;
  }, [coupons, form.couponCode]);

  const handleSave = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await updateOfferStrip(form);
      pushToast('Offer strip updated.', 'success');
    } catch (err) {
      pushToast(normalizeError(err).message, 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-8">
      <SeoHead title="Offer Strip — Admin" noIndex />

      <div>
        <h1 className="font-display text-2xl font-bold text-ink sm:text-3xl">Offer Strip</h1>
        <p className="mt-1 text-sm text-ink-muted">
          Configure the top promotional banner displayed across the storefront.
        </p>
      </div>

      {/* Live Preview */}
      <section className="overflow-hidden rounded-xl border border-line bg-surface shadow-[var(--shadow-card)]">
        <div className="border-b border-line px-5 py-3 text-xs font-semibold uppercase tracking-wide text-ink-muted">
          Live Preview
        </div>
        {form.isActive ? (
          <OfferStrip previewStrip={form} />
        ) : (
          <div className="px-5 py-6 text-center text-sm text-ink-muted">
            Offer strip is currently hidden. Toggle “Show on storefront” to preview and enable it.
          </div>
        )}
      </section>

      {couponWarning && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-amber-200 dark:border-amber-900/60 bg-amber-50 dark:bg-amber-950/30 p-4 text-sm text-amber-900 dark:text-amber-200"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{couponWarning}</span>
        </div>
      )}

      <form
        onSubmit={handleSave}
        className="space-y-5 rounded-xl border border-line bg-surface p-6 shadow-[var(--shadow-card)]"
      >
        <label className="flex cursor-pointer items-center justify-between gap-4 rounded-lg border border-line bg-canvas p-4">
          <div>
            <p className="text-sm font-semibold text-ink">Show on storefront</p>
            <p className="text-xs text-ink-muted">
              Displays the banner above the sticky header on all public pages.
            </p>
          </div>
          <input
            type="checkbox"
            checked={form.isActive}
            onChange={(e) => setForm((p) => ({ ...p, isActive: e.target.checked }))}
            className="h-5 w-5 accent-blue-600"
          />
        </label>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="offer-badge" className="block text-xs font-medium text-ink-muted">
              Badge label
            </label>
            <input
              id="offer-badge"
              type="text"
              value={form.badge}
              onChange={(e) => setForm((p) => ({ ...p, badge: e.target.value }))}
              placeholder="NEW LAUNCH"
              className="mt-1 h-10 w-full rounded-lg border border-line bg-canvas px-3 text-sm text-ink focus:border-brand focus:outline-none"
            />
          </div>
          <div>
            <label htmlFor="offer-coupon" className="block text-xs font-medium text-ink-muted">
              Coupon code
            </label>
            <input
              id="offer-coupon"
              type="text"
              value={form.couponCode}
              onChange={(e) =>
                setForm((p) => ({ ...p, couponCode: e.target.value.toUpperCase() }))
              }
              placeholder="LAUNCH25"
              className="mt-1 h-10 w-full rounded-lg border border-line bg-canvas px-3 font-mono text-sm uppercase text-ink focus:border-brand focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label htmlFor="offer-text" className="block text-xs font-medium text-ink-muted">
            Announcement text
          </label>
          <input
            id="offer-text"
            type="text"
            value={form.text}
            onChange={(e) => setForm((p) => ({ ...p, text: e.target.value }))}
            placeholder="Get 25% OFF any multilingual React + Tailwind template — Use code LAUNCH25"
            className="mt-1 h-10 w-full rounded-lg border border-line bg-canvas px-3 text-sm text-ink focus:border-brand focus:outline-none"
          />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="offer-link-text" className="block text-xs font-medium text-ink-muted">
              Link label
            </label>
            <input
              id="offer-link-text"
              type="text"
              value={form.linkText}
              onChange={(e) => setForm((p) => ({ ...p, linkText: e.target.value }))}
              placeholder="View Deals"
              className="mt-1 h-10 w-full rounded-lg border border-line bg-canvas px-3 text-sm text-ink focus:border-brand focus:outline-none"
            />
          </div>
          <div>
            <label htmlFor="offer-link-url" className="block text-xs font-medium text-ink-muted">
              Link URL (relative path or https://)
            </label>
            <input
              id="offer-link-url"
              type="text"
              value={form.linkUrl}
              onChange={(e) => setForm((p) => ({ ...p, linkUrl: e.target.value }))}
              placeholder="/templates"
              className="mt-1 h-10 w-full rounded-lg border border-line bg-canvas px-3 font-mono text-sm text-ink focus:border-brand focus:outline-none"
            />
          </div>
        </div>

        <div className="flex justify-end pt-2">
          <button
            type="submit"
            disabled={busy}
            className="inline-flex items-center gap-2 rounded-lg bg-brand px-5 py-2.5 text-sm font-semibold text-brand-ink transition-colors hover:bg-brand-hover disabled:opacity-60"
          >
            <Save className="h-4 w-4" aria-hidden="true" />
            {busy ? 'Saving...' : 'Save Offer Strip'}
          </button>
        </div>
      </form>
    </div>
  );
}
