import { useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Layers, Search, X } from 'lucide-react';
import SeoHead from '../components/SeoHead';
import Breadcrumbs from '../components/Breadcrumbs';
import TemplateCard from '../components/TemplateCard';
import { EmptyState, ErrorState, LoadingState } from '../components/States';
import { useStore } from '../context/StoreContext';
import { CATEGORIES } from '../utils/constants';
import { getTemplateFeatures } from '../utils/validation';

const FEATURE_FILTERS = [
  { id: 'rtl', label: 'RTL Ready' },
  { id: '5lang', label: '5 Languages' },
  { id: 'dark', label: 'Dark Mode' },
  { id: 'free', label: 'Free' },
];

const STACK_FILTERS = ['All', 'JavaScript', 'TypeScript'];

const SORT_OPTIONS = [
  { id: 'featured', label: 'Featured' },
  { id: 'newest', label: 'Newest' },
  { id: 'price-asc', label: 'Price: Low to High' },
  { id: 'price-desc', label: 'Price: High to Low' },
];

export default function CatalogPage() {
  const { publishedTemplates, loading, error, refreshAll } = useStore();
  const [searchParams, setSearchParams] = useSearchParams();

  const query = searchParams.get('q') || '';
  const category = searchParams.get('category') || 'All';
  const stack = searchParams.get('stack') || 'All';
  const feature = searchParams.get('feature') || '';
  const sort = searchParams.get('sort') || 'featured';

  const updateParam = (key, value) => {
    const next = new URLSearchParams(searchParams);
    if (!value || value === 'All' || (key === 'sort' && value === 'featured')) {
      next.delete(key);
    } else {
      next.set(key, value);
    }
    setSearchParams(next, { replace: true });
  };

  const clearFilters = () => {
    setSearchParams({}, { replace: true });
  };

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    let list = publishedTemplates.filter((tpl) => {
      if (category !== 'All' && tpl.category !== category) return false;
      if (stack !== 'All') {
        const hasStack = (tpl.stack || []).some(
          (s) => s.toLowerCase() === stack.toLowerCase()
        );
        if (!hasStack) return false;
      }
      if (feature) {
        const features = getTemplateFeatures(tpl);
        if (!features.includes(feature)) return false;
      }
      if (q) {
        const haystack = [
          tpl.title,
          tpl.tagline,
          tpl.description,
          tpl.category,
          ...(tpl.stack || []),
          ...(tpl.languages || []),
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });

    if (sort === 'newest') {
      list = [...list].sort(
        (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );
    } else if (sort === 'price-asc') {
      list = [...list].sort(
        (a, b) => Number(a.priceStandard ?? 0) - Number(b.priceStandard ?? 0)
      );
    } else if (sort === 'price-desc') {
      list = [...list].sort(
        (a, b) => Number(b.priceStandard ?? 0) - Number(a.priceStandard ?? 0)
      );
    } else {
      list = [...list].sort(
        (a, b) =>
          Number(Boolean(b.isFeatured)) - Number(Boolean(a.isFeatured)) ||
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );
    }
    return list;
  }, [publishedTemplates, query, category, stack, feature, sort]);

  const hasActiveFilters = Boolean(query || category !== 'All' || stack !== 'All' || feature);

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <SeoHead
        title="Template Catalog"
        description="Browse multilingual, Arabic RTL, JavaScript, and TypeScript React + Tailwind templates from ApexFrontLabs."
      />

      <Breadcrumbs items={[{ label: 'Home', to: '/' }, { label: 'Templates' }]} />

      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-3xl font-bold text-ink">
            {feature === 'free' ? 'Free Starter Templates' : 'Template Catalog'}
          </h1>
          <p className="mt-1 text-sm text-ink-muted">
            Production-ready React + Tailwind source archives with instant .zip downloads.
          </p>
        </div>
        <p className="text-sm text-ink-muted tabular-nums">
          {filtered.length} {filtered.length === 1 ? 'template' : 'templates'}
        </p>
      </div>

      {/* Filter toolbar */}
      <div className="mt-8 rounded-xl border border-line bg-surface p-4 shadow-[var(--shadow-card)] sm:p-5">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-12">
          <div className="relative md:col-span-5">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted"
              aria-hidden="true"
            />
            <label htmlFor="catalog-search" className="sr-only">
              Search templates
            </label>
            <input
              id="catalog-search"
              type="search"
              value={query}
              onChange={(e) => updateParam('q', e.target.value)}
              placeholder="Search title, category, stack, language..."
              className="h-10 w-full rounded-lg border border-line bg-canvas pl-9 pr-3 text-sm text-ink placeholder:text-ink-muted/70 focus:border-brand focus:outline-none"
            />
          </div>

          <div className="md:col-span-3">
            <label htmlFor="catalog-category" className="sr-only">
              Category
            </label>
            <select
              id="catalog-category"
              value={category}
              onChange={(e) => updateParam('category', e.target.value)}
              className="h-10 w-full rounded-lg border border-line bg-canvas px-3 text-sm text-ink focus:border-brand focus:outline-none"
            >
              <option value="All">All Categories</option>
              {CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2">
            <label htmlFor="catalog-stack" className="sr-only">
              Stack
            </label>
            <select
              id="catalog-stack"
              value={stack}
              onChange={(e) => updateParam('stack', e.target.value)}
              className="h-10 w-full rounded-lg border border-line bg-canvas px-3 text-sm text-ink focus:border-brand focus:outline-none"
            >
              {STACK_FILTERS.map((st) => (
                <option key={st} value={st}>
                  {st === 'All' ? 'All Stacks' : st}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2">
            <label htmlFor="catalog-sort" className="sr-only">
              Sort templates
            </label>
            <select
              id="catalog-sort"
              value={sort}
              onChange={(e) => updateParam('sort', e.target.value)}
              className="h-10 w-full rounded-lg border border-line bg-canvas px-3 text-sm text-ink focus:border-brand focus:outline-none"
            >
              {SORT_OPTIONS.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Interactive feature filter buttons */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
          <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Feature filters">
            {FEATURE_FILTERS.map((f) => {
              const active = feature === f.id;
              return (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => updateParam('feature', active ? '' : f.id)}
                  aria-pressed={active}
                  className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                    active
                      ? 'border-brand bg-brand text-brand-ink'
                      : 'border-line bg-canvas text-ink-muted hover:border-brand/50 hover:text-ink'
                  }`}
                >
                  {f.label}
                </button>
              );
            })}
          </div>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={clearFilters}
              className="inline-flex items-center gap-1 text-xs font-medium text-ink-muted hover:text-ink"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
              Clear filters
            </button>
          )}
        </div>
      </div>

      {/* Results grid */}
      <div className="mt-8">
        {loading ? (
          <LoadingState label="Loading templates..." />
        ) : error ? (
          <ErrorState message={error} onRetry={() => refreshAll()} />
        ) : publishedTemplates.length === 0 ? (
          <EmptyState
            icon={Layers}
            title="No templates in the catalog yet"
            description="Once an administrator publishes a template with screenshots and a source .zip archive, it will appear here."
            showAdminShortcut
          />
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={Search}
            title="No templates match your filters"
            description="Try adjusting your search query, category, stack, or feature filters."
            actionLabel="Reset Filters"
            onAction={clearFilters}
          />
        ) : (
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {filtered.map((tpl) => (
              <TemplateCard key={tpl.id} template={tpl} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
