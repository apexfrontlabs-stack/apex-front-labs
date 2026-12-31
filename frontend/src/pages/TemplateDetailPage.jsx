import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Check, ExternalLink, FileArchive, Maximize2, Package, Server, Tag } from 'lucide-react';
import SeoHead from '../components/SeoHead';
import Breadcrumbs from '../components/Breadcrumbs';
import SafeImage from '../components/SafeImage';
import Lightbox from '../components/Lightbox';
import Modal from '../components/Modal';
import CheckoutModal from '../components/CheckoutModal';
import { LanguageBadges, LocalizationCard } from '../components/Localization';
import { EmptyState, LoadingState } from '../components/States';
import { useStore } from '../context/StoreContext';
import { useToast } from '../context/ToastContext';
import { formatCurrency, formatFileSize } from '../utils/format';
import { isSafeHttpUrl } from '../utils/validation';
import { LICENSE_TYPES } from '../utils/constants';
import { normalizeError } from '../services/api';

const INPUT =
  'mt-1 w-full rounded-lg border border-line bg-canvas px-3 py-2 text-sm text-ink focus:border-brand focus:outline-none';

export default function TemplateDetailPage() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const { pushToast } = useToast();
  const { templates, activeBundles, user, isAdmin, loading, validateCoupon, submitLead } = useStore();

  const template = useMemo(() => {
    const found = templates.find((t) => t.slug === slug);
    if (!found) return null;
    if (!found.isPublished && !isAdmin) return null;
    return found;
  }, [templates, slug, isAdmin]);

  const orderedImages = useMemo(() => {
    if (!template) return [];
    const list = Array.isArray(template.images) ? [...template.images] : [];
    const coverIdx = list.findIndex((i) => i.id === template.coverImageId);
    if (coverIdx > 0) {
      const [cover] = list.splice(coverIdx, 1);
      list.unshift(cover);
    }
    return list;
  }, [template]);

  const matchingBundle = useMemo(() => {
    if (!template) return null;
    return activeBundles.find((b) => (b.templateIds || []).includes(template.id)) || null;
  }, [activeBundles, template]);

  const [activeImageIdx, setActiveImageIdx] = useState(0);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [licenseType, setLicenseType] = useState('standard');

  // Coupon state
  const [couponInput, setCouponInput] = useState('');
  const [couponLoading, setCouponLoading] = useState(false);
  const [couponError, setCouponError] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState(null);

  // Checkout state
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [checkoutBundle, setCheckoutBundle] = useState(null);

  // Quote modal state
  const [quoteOpen, setQuoteOpen] = useState(false);
  const [quoteForm, setQuoteForm] = useState({ name: '', email: '', company: '', message: '' });
  const [quoteBusy, setQuoteBusy] = useState(false);
  const [quoteError, setQuoteError] = useState('');

  if (loading) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <LoadingState label="Loading template details..." />
      </div>
    );
  }

  if (!template) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-16 sm:px-6 lg:px-8">
        <SeoHead title="Template Not Found" noIndex />
        <Breadcrumbs
          items={[{ label: 'Home', to: '/' }, { label: 'Templates', to: '/templates' }, { label: 'Not Found' }]}
        />
        <EmptyState
          icon={FileArchive}
          title="Template not found"
          description="This template may be unpublished, renamed, or removed."
          actionLabel="Browse All Templates"
          actionTo="/templates"
        />
      </div>
    );
  }

  const subtotal = Number(licenseType === 'extended' ? template.priceExtended : template.priceStandard);
  const isFree = subtotal === 0;
  const effectiveDiscount = !isFree && appliedCoupon?.valid ? appliedCoupon.discountAmount : 0;
  const finalPrice = Math.max(0, Math.round((subtotal - effectiveDiscount) * 100) / 100);
  const hasSafeDemoUrl = isSafeHttpUrl(template.demoUrl);
  const currentImage = orderedImages[activeImageIdx] || orderedImages[0];

  const handleApplyCoupon = async (e) => {
    e.preventDefault();
    setCouponError('');
    if (isFree) {
      setCouponError('No coupon needed for free templates.');
      return;
    }
    setCouponLoading(true);
    try {
      const res = await validateCoupon({ code: couponInput, subtotal });
      if (!res?.valid) {
        setAppliedCoupon(null);
        setCouponError(res?.error || 'Coupon code is not valid.');
      } else {
        setAppliedCoupon(res);
        pushToast(`Applied ${res.coupon.code} (${res.discountPercent}% off).`, 'success');
      }
    } catch (err) {
      setAppliedCoupon(null);
      setCouponError(normalizeError(err).message);
    } finally {
      setCouponLoading(false);
    }
  };

  const handleLicenseChange = (nextType) => {
    setLicenseType(nextType);
    // Re-evaluate coupon amount against new subtotal
    if (appliedCoupon?.coupon) {
      const nextSub = Number(nextType === 'extended' ? template.priceExtended : template.priceStandard);
      if (nextSub === 0) {
        setAppliedCoupon(null);
      } else {
        const discountAmount =
          Math.round(nextSub * (Number(appliedCoupon.discountPercent) / 100) * 100) / 100;
        setAppliedCoupon({
          ...appliedCoupon,
          discountAmount,
          total: Math.max(0, Math.round((nextSub - discountAmount) * 100) / 100),
        });
      }
    }
  };

  const handleBuyClick = (targetBundle = null) => {
    if (!user) {
      const returnTo = `/templates/${template.slug}`;
      pushToast('Please sign in to complete your order.', 'info');
      navigate(`/login?returnTo=${encodeURIComponent(returnTo)}`);
      return;
    }
    setCheckoutBundle(targetBundle);
    setCheckoutOpen(true);
  };

  const openQuote = () => {
    setQuoteForm({
      name: user?.name || '',
      email: user?.email || '',
      company: '',
      message: `Interested in a Node.js + PostgreSQL backend for "${template.title}".`,
    });
    setQuoteOpen(true);
  };

  const setQuote = (key) => (e) => setQuoteForm((p) => ({ ...p, [key]: e.target.value }));

  const handleQuoteSubmit = async (e) => {
    e.preventDefault();
    setQuoteError('');
    setQuoteBusy(true);
    try {
      await submitLead({
        ...quoteForm,
        serviceTier: 'Template Backend Quote',
        templateSlug: template.slug,
        templateTitle: template.title,
      });
      pushToast('Backend quote request sent. Our team will follow up by email.', 'success');
      setQuoteOpen(false);
      setQuoteForm({ name: '', email: '', company: '', message: '' });
    } catch (err) {
      setQuoteError(normalizeError(err).message);
    } finally {
      setQuoteBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <SeoHead
        title={template.title}
        description={template.tagline}
        keywords={`${template.category}, ${(template.stack || []).join(', ')}, ApexFrontLabs`}
        ogType="product"
      />

      <Breadcrumbs
        items={[{ label: 'Home', to: '/' }, { label: 'Templates', to: '/templates' }, { label: template.title }]}
      />

      {!template.isPublished && (
        <div className="mb-6 rounded-lg border border-amber-200 dark:border-amber-900/60 bg-amber-50 dark:bg-amber-950/30 px-4 py-2.5 text-sm text-amber-900 dark:text-amber-200">
          Draft preview — visible only to administrators until published.
        </div>
      )}

      <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
        {/* Left: Gallery & details */}
        <div className="lg:col-span-8">
          <div className="flex flex-wrap items-center gap-2 text-xs text-ink-muted">
            <span>{template.category}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">v{template.version || '1.0.0'}</span>
            {template.slug && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-mono">{template.slug}</span>
              </>
            )}
          </div>

          <h1 className="mt-2 font-display text-3xl font-bold text-ink sm:text-4xl">{template.title}</h1>
          <p className="mt-3 text-base leading-relaxed text-ink-muted sm:text-lg">{template.tagline}</p>
          <LanguageBadges languages={template.languages} />

          {/* Main preview image */}
          <div className="mt-6 overflow-hidden rounded-xl border border-line bg-surface shadow-[var(--shadow-card)]">
            <div className="relative aspect-[16/10] w-full bg-surface-alt">
              <SafeImage
                src={currentImage?.url}
                alt={currentImage?.alt || `${template.title} screenshot`}
                fallbackTitle={template.title}
                className="h-full w-full object-cover"
                loading="eager"
              />
              {orderedImages.length > 0 && (
                <button
                  type="button"
                  onClick={() => setLightboxOpen(true)}
                  className="absolute bottom-3 right-3 inline-flex items-center gap-1.5 rounded-lg border border-slate-700/80 bg-slate-950/80 px-3 py-1.5 text-xs font-medium text-white backdrop-blur-sm transition-colors hover:bg-slate-900"
                  aria-label="Open screenshot gallery fullscreen"
                >
                  <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Expand ({activeImageIdx + 1}/{orderedImages.length})
                </button>
              )}
            </div>

            {orderedImages.length > 1 && (
              <div className="flex gap-2 overflow-x-auto border-t border-line bg-surface p-3">
                {orderedImages.map((img, idx) => (
                  <button
                    key={img.id || idx}
                    type="button"
                    onClick={() => setActiveImageIdx(idx)}
                    aria-label={`Show screenshot ${idx + 1}`}
                    aria-current={idx === activeImageIdx ? 'true' : undefined}
                    className={`h-16 w-24 shrink-0 overflow-hidden rounded-lg border transition-all ${
                      idx === activeImageIdx
                        ? 'border-brand ring-2 ring-brand/25'
                        : 'border-line opacity-75 hover:opacity-100'
                    }`}
                  >
                    <SafeImage src={img.url} alt="" fallbackTitle="" className="h-full w-full object-cover" />
                  </button>
                ))}
              </div>
            )}
          </div>

          {hasSafeDemoUrl && (
            <div className="mt-4">
              <a
                href={template.demoUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-lg border border-line bg-surface px-4 py-2 text-sm font-semibold text-ink transition-colors hover:border-brand hover:text-brand"
              >
                <ExternalLink className="h-4 w-4" aria-hidden="true" />
                Live Preview (opens in new tab)
              </a>
            </div>
          )}

          {/* Description rendered strictly as text */}
          <section className="mt-10 border-t border-line pt-8">
            <h2 className="font-display text-xl font-semibold text-ink">Overview</h2>
            <p className="mt-3 whitespace-pre-wrap text-[15px] leading-relaxed text-ink-muted">
              {template.description || template.tagline}
            </p>
          </section>

          {/* Specs */}
          <section className="mt-10 grid grid-cols-1 gap-6 border-t border-line pt-8 sm:grid-cols-2">
            {[
              ['Included Stack', template.stack],
              ['Languages & Direction', template.languages],
            ].map(([heading, items]) => (
              <div key={heading}>
                <h3 className="font-display text-sm font-semibold text-ink">{heading}</h3>
                <ul className="mt-3 space-y-2 text-sm text-ink-muted">
                  {(items || []).map((item) => (
                    <li key={item} className="flex items-center gap-2">
                      <Check className="h-4 w-4 shrink-0 text-brand" aria-hidden="true" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </section>

          {template.zipFile && (
            <section className="mt-8 border-t border-line pt-6 text-sm text-ink-muted">
              <div className="flex flex-wrap items-center gap-2">
                <FileArchive className="h-4 w-4 text-brand" aria-hidden="true" />
                <span>Archive included:</span>
                <span className="font-mono text-ink">{template.zipFile.name}</span>
                {template.zipFile.size > 0 && (
                  <span className="tabular-nums">({formatFileSize(template.zipFile.size)})</span>
                )}
              </div>
            </section>
          )}
        </div>

        {/* Right: Sticky Purchase Card */}
        <aside className="lg:col-span-4">
          <div className="space-y-5 lg:sticky lg:top-24 lg:max-h-[calc(100vh-7rem)] lg:overflow-y-auto">
            <div className="rounded-xl border border-line bg-surface p-6 shadow-[var(--shadow-card)]">
              <div className="flex items-baseline justify-between gap-3">
                <span className="text-xs font-semibold uppercase tracking-wide text-ink-muted">Choose License</span>
                <span className="font-display text-3xl font-bold text-ink tabular-nums">
                  {isFree ? 'Free' : formatCurrency(finalPrice)}
                </span>
              </div>

              {effectiveDiscount > 0 && !isFree && (
                <p className="mt-1 text-right text-xs text-ink-muted tabular-nums">
                  <span className="line-through">{formatCurrency(subtotal)}</span>{' '}
                  <span className="font-medium text-emerald-700 dark:text-emerald-400">
                    Save {formatCurrency(effectiveDiscount)}
                  </span>
                </p>
              )}

              {/* License selector */}
              <div className="mt-5 space-y-2.5" role="radiogroup" aria-label="License tier">
                {['standard', 'extended'].map((tierKey) => {
                  const tier = LICENSE_TYPES[tierKey];
                  const tierPrice = tierKey === 'extended' ? template.priceExtended : template.priceStandard;
                  const active = licenseType === tierKey;
                  return (
                    <button
                      key={tierKey}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      onClick={() => handleLicenseChange(tierKey)}
                      className={`flex w-full items-start justify-between gap-3 rounded-lg border p-3.5 text-left transition-colors ${
                        active ? 'border-brand bg-brand-soft' : 'border-line bg-canvas hover:border-brand/50'
                      }`}
                    >
                      <div>
                        <p className="text-sm font-semibold text-ink">{tier.label}</p>
                        <p className="mt-0.5 text-xs text-ink-muted">{tier.subtitle}</p>
                      </div>
                      <span className="font-display text-sm font-bold text-ink tabular-nums">
                        {formatCurrency(tierPrice, { allowFreeLabel: true })}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Coupon form */}
              {!isFree && (
                <form onSubmit={handleApplyCoupon} className="mt-5">
                  <label htmlFor="detail-coupon" className="block text-xs font-medium text-ink-muted">
                    Coupon code
                  </label>
                  <div className="mt-1.5 flex gap-2">
                    <div className="relative flex-1">
                      <Tag
                        className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-muted"
                        aria-hidden="true"
                      />
                      <input
                        id="detail-coupon"
                        type="text"
                        value={couponInput}
                        onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                        placeholder="LAUNCH25"
                        className="h-9 w-full rounded-lg border border-line bg-canvas pl-8 pr-3 font-mono text-xs uppercase text-ink placeholder:text-ink-muted/60 focus:border-brand focus:outline-none"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={couponLoading}
                      className="h-9 shrink-0 rounded-lg border border-line bg-surface-alt px-3.5 text-xs font-semibold text-ink transition-colors hover:border-brand disabled:opacity-60"
                    >
                      {couponLoading ? '...' : 'Apply'}
                    </button>
                  </div>
                  {couponError && (
                    <p role="alert" className="mt-1.5 text-xs text-red-600 dark:text-red-400">{couponError}</p>
                  )}
                  {appliedCoupon?.valid && (
                    <p className="mt-1.5 text-xs text-emerald-700 dark:text-emerald-400">
                      Applied {appliedCoupon.coupon.code} — {appliedCoupon.discountPercent}% off
                    </p>
                  )}
                </form>
              )}

              <button
                type="button"
                onClick={() => handleBuyClick(null)}
                className="mt-5 w-full rounded-lg bg-brand px-4 py-3 text-sm font-semibold text-brand-ink transition-colors hover:bg-brand-hover"
              >
                {isFree ? 'Get Free Template' : `Buy Now — ${formatCurrency(finalPrice)}`}
              </button>

              <p className="mt-3 text-center text-xs text-ink-muted">
                Instant .zip source download and setup documentation after checkout.
              </p>

              <button
                type="button"
                onClick={openQuote}
                className="mt-4 flex w-full items-center justify-center gap-2 rounded-lg border border-line bg-surface px-4 py-2.5 text-sm font-medium text-ink transition-colors hover:bg-surface-alt"
              >
                <Server className="h-4 w-4" aria-hidden="true" />
                Request Custom Backend Quote
              </button>
            </div>

            <LocalizationCard template={template} />

            {/* Matching Bundle card */}
            {matchingBundle && (
              <div className="rounded-xl border border-line bg-surface p-5 shadow-[var(--shadow-card)]">
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-brand">
                  <Package className="h-4 w-4" aria-hidden="true" />
                  Included in Bundle
                </div>
                <h3 className="mt-2 font-display text-base font-semibold text-ink">{matchingBundle.name}</h3>
                {matchingBundle.description && (
                  <p className="mt-1 text-xs leading-relaxed text-ink-muted">{matchingBundle.description}</p>
                )}
                <div className="mt-4 flex items-center justify-between gap-3">
                  <span className="font-display text-lg font-bold text-ink tabular-nums">
                    {formatCurrency(matchingBundle.price, { allowFreeLabel: true })}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleBuyClick(matchingBundle)}
                    className="rounded-lg border border-brand px-3 py-1.5 text-xs font-semibold text-brand transition-colors hover:bg-brand-soft"
                  >
                    Buy Bundle
                  </button>
                </div>
              </div>
            )}

            <p className="text-center text-xs text-ink-muted">
              <Link to="/license" className="underline underline-offset-4 hover:text-ink">
                Read license summary
              </Link>
            </p>
          </div>
        </aside>
      </div>

      {/* Lightbox */}
      <Lightbox
        images={orderedImages}
        currentIndex={activeImageIdx}
        isOpen={lightboxOpen}
        onClose={() => setLightboxOpen(false)}
        onChangeIndex={setActiveImageIdx}
      />

      {/* Checkout Modal */}
      <CheckoutModal
        isOpen={checkoutOpen}
        onClose={() => {
          setCheckoutOpen(false);
          setCheckoutBundle(null);
        }}
        itemType={checkoutBundle ? 'bundle' : 'template'}
        item={checkoutBundle || template}
        licenseType={checkoutBundle ? 'standard' : licenseType}
        subtotal={checkoutBundle ? Number(checkoutBundle.price ?? 0) : subtotal}
        appliedCoupon={checkoutBundle ? null : appliedCoupon}
      />

      {/* Backend Quote Modal */}
      <Modal
        isOpen={quoteOpen}
        onClose={() => setQuoteOpen(false)}
        title="Request Custom Backend Quote"
        description={`Tell us what API, database, or auth workflows you need paired with ${template.title}.`}
      >
        <form onSubmit={handleQuoteSubmit} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <label className="block text-xs font-medium text-ink-muted">
              Your name *
              <input type="text" required value={quoteForm.name} onChange={setQuote('name')} className={INPUT} />
            </label>
            <label className="block text-xs font-medium text-ink-muted">
              Email address *
              <input type="email" required value={quoteForm.email} onChange={setQuote('email')} className={INPUT} />
            </label>
          </div>
          <label className="block text-xs font-medium text-ink-muted">
            Company / Project (optional)
            <input type="text" value={quoteForm.company} onChange={setQuote('company')} className={INPUT} />
          </label>
          <label className="block text-xs font-medium text-ink-muted">
            Backend requirements *
            <textarea
              required
              rows={4}
              value={quoteForm.message}
              onChange={setQuote('message')}
              placeholder="Auth roles, PostgreSQL tables, Stripe/Lemon Squeezy webhooks, deployment target..."
              className={INPUT}
            />
          </label>

          {quoteError && (
            <p role="alert" className="text-sm text-red-600 dark:text-red-400">{quoteError}</p>
          )}

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setQuoteOpen(false)}
              className="rounded-lg border border-line bg-surface px-4 py-2 text-sm font-medium text-ink hover:bg-surface-alt"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={quoteBusy}
              className="rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-brand-ink transition-colors hover:bg-brand-hover disabled:opacity-60"
            >
              {quoteBusy ? 'Sending...' : 'Send Quote Request'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}