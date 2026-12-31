import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Check, Package } from 'lucide-react';
import SeoHead from '../components/SeoHead';
import Breadcrumbs from '../components/Breadcrumbs';
import CheckoutModal from '../components/CheckoutModal';
import { EmptyState, ErrorState, LoadingState } from '../components/States';
import { useStore } from '../context/StoreContext';
import { useToast } from '../context/ToastContext';
import { formatCurrency } from '../utils/format';

export default function BundlesPage() {
  const { activeBundles, templates, user, loading, error, refreshAll } = useStore();
  const { pushToast } = useToast();
  const navigate = useNavigate();
  const [selectedBundle, setSelectedBundle] = useState(null);

  const handleBuyBundle = (bundle) => {
    if (!user) {
      pushToast('Please sign in to purchase a bundle.', 'info');
      navigate('/login?returnTo=/bundles');
      return;
    }
    setSelectedBundle(bundle);
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <SeoHead
        title="Template Bundles"
        description="Save when you purchase curated bundles of ApexFrontLabs React + Tailwind templates."
      />
      <Breadcrumbs items={[{ label: 'Home', to: '/' }, { label: 'Bundles' }]} />

      <div className="max-w-2xl">
        <h1 className="font-display text-3xl font-bold text-ink">Template Bundles</h1>
        <p className="mt-2 text-sm text-ink-muted sm:text-base">
          Combine multiple ApexFrontLabs templates in one order and receive individual license keys
          plus instant .zip access for every included template.
        </p>
      </div>

      <div className="mt-8">
        {loading ? (
          <LoadingState label="Loading bundles..." />
        ) : error ? (
          <ErrorState message={error} onRetry={() => refreshAll()} />
        ) : activeBundles.length === 0 ? (
          <EmptyState
            icon={Package}
            title="No bundles available yet"
            description="Bundles combine two or more published templates at a discounted price. Check back soon or create one in the admin panel."
            actionLabel="Browse Individual Templates"
            actionTo="/templates"
            showAdminShortcut
          />
        ) : (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            {activeBundles.map((bundle) => {
              const included = templates.filter((t) =>
                (bundle.templateIds || []).includes(t.id)
              );
              const regularTotal = included.reduce(
                (sum, t) => sum + Number(t.priceStandard ?? 0),
                0
              );
              const savings = Math.max(0, regularTotal - Number(bundle.price ?? 0));

              return (
                <div
                  key={bundle.id}
                  className="flex flex-col rounded-xl border border-line bg-surface p-6 shadow-[var(--shadow-card)]"
                >
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <h2 className="font-display text-xl font-bold text-ink">{bundle.name}</h2>
                      <p className="mt-1 text-xs text-ink-muted tabular-nums">
                        {included.length} {included.length === 1 ? 'template' : 'templates'} included
                      </p>
                    </div>
                    <div className="text-right">
                      <span className="font-display text-2xl font-bold text-ink tabular-nums">
                        {formatCurrency(bundle.price, { allowFreeLabel: true })}
                      </span>
                      {savings > 0 && (
                        <p className="text-xs text-emerald-700 dark:text-emerald-400 tabular-nums">
                          Save {formatCurrency(savings)}
                        </p>
                      )}
                    </div>
                  </div>

                  {bundle.description && (
                    <p className="mt-3 text-sm leading-relaxed text-ink-muted">
                      {bundle.description}
                    </p>
                  )}

                  <ul className="mt-5 space-y-2 border-t border-line pt-4">
                    {included.map((tpl) => (
                      <li key={tpl.id} className="flex items-center justify-between gap-3 text-sm">
                        <span className="flex items-center gap-2 text-ink">
                          <Check className="h-4 w-4 shrink-0 text-brand" aria-hidden="true" />
                          <Link
                            to={`/templates/${tpl.slug}`}
                            className="hover:text-brand hover:underline underline-offset-4"
                          >
                            {tpl.title}
                          </Link>
                        </span>
                        <span className="text-xs text-ink-muted tabular-nums">
                          {formatCurrency(tpl.priceStandard, { allowFreeLabel: true })}
                        </span>
                      </li>
                    ))}
                  </ul>

                  <button
                    type="button"
                    onClick={() => handleBuyBundle(bundle)}
                    disabled={included.length === 0}
                    className="mt-6 w-full rounded-lg bg-brand px-4 py-2.5 text-sm font-semibold text-brand-ink transition-colors hover:bg-brand-hover disabled:opacity-50"
                  >
                    Buy Bundle — {formatCurrency(bundle.price, { allowFreeLabel: true })}
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <CheckoutModal
        isOpen={Boolean(selectedBundle)}
        onClose={() => setSelectedBundle(null)}
        itemType="bundle"
        item={selectedBundle}
        licenseType="standard"
        subtotal={Number(selectedBundle?.price ?? 0)}
      />
    </div>
  );
}
