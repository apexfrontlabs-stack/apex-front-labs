import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  ChevronDown,
  Globe,
  Code2,
  FileArchive,
  Search,
  Layers,
  Server,
  ShieldCheck,
  BookOpen,
} from 'lucide-react';
import SeoHead from '../components/SeoHead';
import TemplateCard from '../components/TemplateCard';
import { EmptyState, ErrorState, LoadingState } from '../components/States';
import { useStore } from '../context/StoreContext';
import { FAQ_ITEMS } from '../utils/constants';
import { formatCurrency } from '../utils/format';

const WHY_ITEMS = [
  {
    icon: BookOpen,
    title: 'Instant Source & Setup Docs',
    text: 'Every purchased license unlocks a clean .zip repository with environment templates, deployment notes, and clear setup instructions for your versioned release.',
  },
  {
    icon: Globe,
    title: 'English, RTL & Custom Languages',
    text: 'Choose from ready-to-use English or multilingual templates, or request our +$100 localization service to adapt any template to your target language.',
  },
  {
    icon: ShieldCheck,
    title: 'Clean API Contract Ready',
    text: 'Decoupled adapter architecture keeps UI components independent from storage so you can connect your Node.js + PostgreSQL backend cleanly using API_CONTRACT.md.',
  },
];

const LANGS = [
  { code: 'en', dir: 'ltr', label: 'English', brand: 'Nova Studio', nav: ['Home', 'Work', 'Contact'], title: 'Design that speaks your language', text: 'One template, ready for customers everywhere.', cta: 'Get started', cards: ['Projects', 'Clients'] },
  { code: 'ar', dir: 'rtl', label: 'العربية', brand: 'استوديو نوفا', nav: ['الرئيسية', 'أعمالنا', 'تواصل'], title: 'تصميم يتحدث لغتك', text: 'قالب واحد، جاهز لعملائك في كل مكان.', cta: 'ابدأ الآن', cards: ['المشاريع', 'العملاء'] },
  { code: 'es', dir: 'ltr', label: 'Español', brand: 'Nova Studio', nav: ['Inicio', 'Trabajo', 'Contacto'], title: 'Diseño que habla tu idioma', text: 'Una plantilla, lista para clientes de todo el mundo.', cta: 'Empezar', cards: ['Proyectos', 'Clientes'] },
  { code: 'fr', dir: 'ltr', label: 'Français', brand: 'Nova Studio', nav: ['Accueil', 'Projets', 'Contact'], title: 'Un design qui parle votre langue', text: 'Un seul modèle, prêt pour vos clients partout.', cta: 'Commencer', cards: ['Projets', 'Clients'] },
];

function LanguageShowcase() {
  const [active, setActive] = useState(0);
  const [auto, setAuto] = useState(true);
  const lang = LANGS[active];

  useEffect(() => {
    if (!auto || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;
    const timer = setInterval(() => setActive((i) => (i + 1) % LANGS.length), 3000);
    return () => clearInterval(timer);
  }, [auto]);

  return (
    <div className="relative mx-auto w-full max-w-lg">
      <div aria-hidden="true" className="absolute -inset-4 rounded-full bg-brand/20 blur-3xl" />

      <div className="relative mb-4 flex flex-wrap justify-center gap-2">
        {LANGS.map((l, i) => (
          <button
            key={l.code}
            type="button"
            lang={l.code}
            aria-pressed={i === active}
            onClick={() => { setActive(i); setAuto(false); }}
            className={`rounded-full border px-4 py-1.5 text-sm font-semibold transition-colors ${
              i === active ? 'border-brand bg-brand text-brand-ink' : 'border-line bg-surface text-ink-muted hover:text-ink'
            }`}
          >
            {l.label}
          </button>
        ))}
      </div>

      <div dir={lang.dir} lang={lang.code} className="relative overflow-hidden rounded-2xl border border-line bg-canvas text-start shadow-[var(--shadow-card)]">
        <div className="flex items-center justify-between gap-3 border-b border-line bg-surface px-5 py-3">
          <span className="text-sm font-bold text-ink">{lang.brand}</span>
          <div className="flex gap-3 text-xs text-ink-muted">
            {lang.nav.map((n) => <span key={n}>{n}</span>)}
          </div>
        </div>

        <div className="p-5">
          <h2 className="font-display text-xl font-bold leading-snug text-ink">{lang.title}</h2>
          <p className="mt-1 min-h-[2lh] text-sm text-ink-muted">{lang.text}</p>
          <span className="mt-3 inline-block rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-brand-ink">{lang.cta}</span>

          <div className="mt-4 grid grid-cols-2 gap-3">
            {lang.cards.map((c, i) => (
              <div key={c} className="rounded-xl border border-line bg-surface p-3">
                <p className="text-xs text-ink-muted">{c}</p>
                <div className="mt-2 flex h-8 items-end gap-1.5" aria-hidden="true">
                  {(i === 0 ? [40, 65, 50, 80, 100] : [55, 45, 70, 85, 95]).map((h, n) => (
                    <span key={n} className="flex-1 rounded-sm bg-brand/60" style={{ height: `${h}%` }} />
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

export default function HomePage() {
  const { publishedTemplates, activeBundles, loading, error, refreshAll } = useStore();
  const [searchQuery, setSearchQuery] = useState('');
  const [openFaq, setOpenFaq] = useState(0);
  const navigate = useNavigate();

  const handleSearch = (e) => {
    e.preventDefault();
    const q = searchQuery.trim();
    navigate(q ? `/templates?q=${encodeURIComponent(q)}` : '/templates');
  };

  const previewTemplates = [...publishedTemplates]
    .sort((a, b) => Number(Boolean(b.isFeatured)) - Number(Boolean(a.isFeatured)))
    .slice(0, 6);

  return (
    <>
      <SeoHead
        title="ApexFrontLabs — Production-Grade React + Tailwind Templates & Backend Services"
        description="Production-grade English, Multilingual, and Arabic RTL React + Tailwind CSS templates with instant .zip source access, +$100 custom language localization, and Node.js + PostgreSQL backend services."
      />

      {/* Hero Section */}
      <section className="border-b border-line bg-surface">
        <div className="mx-auto max-w-7xl px-4 pt-8 pb-16 sm:px-6 sm:pt-10 sm:pb-24 lg:px-8">
          <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12">
            {/* Left Column */}
            <div className="text-center md:text-left lg:col-span-7">
              <p className="font-mono text-xs font-medium tracking-wider uppercase text-brand">
                ApexFrontLabs Catalog
              </p>
              <h1 className="mt-3 font-display text-4xl font-bold tracking-tight text-ink sm:text-5xl lg:text-[3.25rem] lg:leading-[1.1]">
                Production-Grade React + Tailwind Templates &amp; UI Kits
              </h1>
              <p className="mx-auto mt-5 max-w-2xl text-base leading-relaxed text-ink-muted md:mx-0 sm:text-lg">
                Clean English &amp; Multilingual/RTL frontend source archives with instant .zip
                access — plus optional{' '}
                <span className="font-semibold text-ink">+$100 custom language localization</span>{' '}
                and full Node.js + PostgreSQL backend engineering.
              </p>

              {/* Search bar */}
              <form
                onSubmit={handleSearch}
                role="search"
                className="mx-auto mt-8 flex max-w-xl flex-col gap-2.5 sm:flex-row md:mx-0"
              >
                <div className="relative flex-1">
                  <Search
                    className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted"
                    aria-hidden="true"
                  />
                  <label htmlFor="hero-search" className="sr-only">
                    Search templates
                  </label>
                  <input
                    id="hero-search"
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search SaaS, dashboards, e-commerce, Arabic RTL..."
                    className="h-11 w-full rounded-lg border border-line bg-canvas pl-10 pr-4 text-sm text-ink placeholder:text-ink-muted/75 focus:border-brand focus:outline-none"
                  />
                </div>
                <button
                  type="submit"
                  className="h-11 shrink-0 rounded-lg bg-brand px-5 text-sm font-semibold text-brand-ink transition-colors hover:bg-brand-hover whitespace-nowrap"
                >
                  Search Catalog
                </button>
              </form>

              {/* Primary CTAs */}
              <div className="mt-6 flex flex-wrap items-center justify-center gap-3 md:justify-start">
                <Link
                  to="/templates"
                  className="inline-flex items-center gap-2 rounded-lg bg-ink px-5 py-2.5 text-sm font-semibold text-canvas transition-opacity hover:opacity-90"
                >
                  Browse Templates
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
                <Link
                  to="/services"
                  className="inline-flex items-center gap-2 rounded-lg border border-line bg-surface px-5 py-2.5 text-sm font-semibold text-ink transition-colors hover:bg-surface-alt"
                >
                  Custom Backend &amp; Language Services
                </Link>
              </div>
            </div>

            {/* Right Column: Multilingual Live Preview */}
            <div className="lg:col-span-5">
              <LanguageShowcase />
            </div>
          </div>

          {/* Trust Strip */}
          <div className="mt-14 grid grid-cols-1 gap-6 border-t border-line pt-8 sm:grid-cols-3">
            <div className="flex items-start gap-3">
              <Globe className="mt-0.5 h-5 w-5 shrink-0 text-brand" aria-hidden="true" />
              <div>
                <h2 className="text-sm font-semibold text-ink">
                  English, RTL &amp; +$100 Custom Languages
                </h2>
                <p className="mt-0.5 text-xs text-ink-muted">
                  Ready-to-ship English &amp; multilingual templates, plus $100 full translation into any language.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Code2 className="mt-0.5 h-5 w-5 shrink-0 text-brand" aria-hidden="true" />
              <div>
                <h2 className="text-sm font-semibold text-ink">JavaScript &amp; TypeScript</h2>
                <p className="mt-0.5 text-xs text-ink-muted">
                  Clean React + Vite + Tailwind source code ready for your team.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <FileArchive className="mt-0.5 h-5 w-5 shrink-0 text-brand" aria-hidden="true" />
              <div>
                <h2 className="text-sm font-semibold text-ink">Instant .ZIP Access</h2>
                <p className="mt-0.5 text-xs text-ink-muted">
                  Download source archives and setup documentation right from your vault.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Catalog Preview */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="mb-8 flex flex-col items-center justify-between gap-4 text-center md:flex-row md:items-end md:text-left">
          <div>
            <h2 className="font-display text-2xl font-bold text-ink sm:text-3xl">
              Featured Templates
            </h2>
            <p className="mt-1.5 text-sm text-ink-muted">
              Every template ships with instant .zip source access and setup documentation.
            </p>
          </div>
          <Link
            to="/templates"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand hover:underline underline-offset-4"
          >
            View full catalog
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>

        {loading ? (
          <LoadingState label="Loading template catalog..." />
        ) : error ? (
          <ErrorState message={error} onRetry={() => refreshAll()} />
        ) : previewTemplates.length === 0 ? (
          <EmptyState
            icon={Layers}
            title="No templates published yet"
            description="The storefront starts empty. Publish your first React + Tailwind template from the admin panel to see it featured here."
            actionLabel="Explore Backend Services"
            actionTo="/services"
            showAdminShortcut
          />
        ) : (
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {previewTemplates.map((tpl) => (
              <TemplateCard key={tpl.id} template={tpl} />
            ))}
          </div>
        )}
      </section>

      {/* Bundles Strip */}
      <section className="border-y border-line bg-surface">
        <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
          <div className="mb-6 flex flex-col items-center justify-between gap-4 text-center md:flex-row md:items-end md:text-left">
            <div>
              <h2 className="font-display text-2xl font-bold text-ink">
                Complete Website + Dashboard Bundles
              </h2>
              <p className="mt-1 text-sm text-ink-muted">
                Matching customer storefronts and admin dashboards priced below buying separately.
              </p>
            </div>
            <Link
              to="/bundles"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand hover:underline underline-offset-4"
            >
              Browse bundles
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>

          {activeBundles.length === 0 ? (
            <p className="text-center text-sm text-ink-muted md:text-left">
              No active bundles yet. Create a bundle in the Admin Panel once you publish two or more
              templates.
            </p>
          ) : (
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
              {activeBundles.slice(0, 3).map((bundle) => (
                <Link
                  key={bundle.id}
                  to="/bundles"
                  className="flex flex-col rounded-xl border border-line bg-canvas p-5 transition-colors hover:border-brand/60"
                >
                  <div className="flex items-center justify-between gap-3 text-xs text-ink-muted">
                    <span className="tabular-nums">
                      {bundle.templateIds?.length || 0} templates included
                    </span>
                    <span className="font-display text-base font-bold text-ink tabular-nums">
                      {formatCurrency(bundle.price, { allowFreeLabel: true })}
                    </span>
                  </div>
                  <h3 className="mt-2 font-display text-base font-semibold text-ink">
                    {bundle.name}
                  </h3>
                  {bundle.description && (
                    <p className="mt-1.5 line-clamp-2 text-sm text-ink-muted">
                      {bundle.description}
                    </p>
                  )}
                </Link>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Backend Services Banner */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="rounded-xl border border-line bg-brand-soft p-8 sm:p-10 lg:flex lg:items-center lg:justify-between lg:gap-10">
          <div className="max-w-2xl text-center md:text-left">
            <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-brand">
              <Server className="h-4 w-4" aria-hidden="true" />
              Custom Engineering &amp; Localization
            </div>
            <h2 className="mt-2 font-display text-2xl font-bold text-ink sm:text-3xl">
              Need a Node.js + PostgreSQL Backend or Custom Language Setup?
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-ink-muted sm:text-base">
              Add custom language localization for +$100 or let ApexFrontLabs build and deploy a
              complete Node.js + PostgreSQL backend with authentication and payment webhooks.
            </p>
          </div>
          <div className="mt-6 flex shrink-0 flex-wrap justify-center gap-3 md:justify-start lg:mt-0">
            <Link
              to="/services"
              className="inline-flex items-center gap-2 rounded-lg bg-brand px-5 py-3 text-sm font-semibold text-brand-ink transition-colors hover:bg-brand-hover whitespace-nowrap"
            >
              View Service Packages
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </section>

      {/* Why ApexFrontLabs */}
      <section className="border-t border-line bg-surface">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
          <div className="max-w-2xl text-center md:text-left">
            <h2 className="font-display text-2xl font-bold text-ink sm:text-3xl">
              Why ApexFrontLabs
            </h2>
            <p className="mt-2 text-sm text-ink-muted">
              Built for teams shipping real software in English, Arabic RTL, and global markets.
            </p>
          </div>

          <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-3">
            {WHY_ITEMS.map(({ icon: Icon, title, text }) => (
              <div key={title} className="rounded-xl border border-line bg-canvas p-5">
                <Icon className="h-5 w-5 text-brand" aria-hidden="true" />
                <h3 className="mt-3 font-display text-base font-semibold text-ink">{title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-ink-muted">{text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section className="mx-auto max-w-3xl px-4 py-16 sm:px-6 lg:px-8">
        <h2 className="text-center font-display text-2xl font-bold text-ink sm:text-3xl">
          Frequently Asked Questions
        </h2>

        <div className="mt-8 divide-y divide-line overflow-hidden rounded-xl border border-line bg-surface">
          {FAQ_ITEMS.map((item, idx) => {
            const isOpen = openFaq === idx;
            return (
              <div key={item.q}>
                <button
                  type="button"
                  onClick={() => setOpenFaq(isOpen ? -1 : idx)}
                  aria-expanded={isOpen}
                  className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left text-sm font-semibold text-ink transition-colors hover:bg-surface-alt sm:px-6 sm:text-[15px]"
                >
                  {item.q}
                  <ChevronDown
                    className={`h-4 w-4 shrink-0 text-ink-muted transition-transform duration-150 ${
                      isOpen ? 'rotate-180' : ''
                    }`}
                    aria-hidden="true"
                  />
                </button>
                {isOpen && (
                  <p className="px-5 pb-4 text-sm leading-relaxed text-ink-muted sm:px-6">
                    {item.a}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </>
  );
}