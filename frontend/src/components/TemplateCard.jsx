import { Link } from 'react-router-dom';
import SafeImage from './SafeImage';
import { formatCurrency } from '../utils/format';

export default function TemplateCard({ template }) {
  const images = Array.isArray(template.images) ? template.images : [];
  const cover = images.find((img) => img.id === template.coverImageId) || images[0];
  const standardPrice = Number(template.priceStandard ?? 0);
  const hasRtl = (template.languages || []).some((l) => l.toLowerCase().includes('rtl'));
  const langCount = (template.languages || []).length;

  return (
    <Link
      to={`/templates/${template.slug}`}
      className="group flex flex-col overflow-hidden rounded-xl border border-line bg-surface shadow-[var(--shadow-card)] transition-transform duration-150 hover:-translate-y-0.5 hover:border-brand/50"
    >
      <div className="aspect-[16/10] w-full overflow-hidden border-b border-line bg-surface-alt">
        <SafeImage
          src={cover?.url}
          alt={cover?.alt || `${template.title} preview screenshot`}
          fallbackTitle={template.title}
          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
        />
      </div>

      <div className="flex flex-1 flex-col p-5">
        <div className="flex items-center gap-2 text-xs text-ink-muted">
          <span>{template.category}</span>
          {hasRtl && (
            <>
              <span aria-hidden="true">·</span>
              <span>Arabic RTL</span>
            </>
          )}
          {langCount > 1 && (
            <>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">{langCount} Languages</span>
            </>
          )}
        </div>

        <h3 className="mt-2 font-display text-base font-semibold text-ink transition-colors group-hover:text-brand">
          {template.title}
        </h3>
        <p className="mt-1.5 line-clamp-2 text-sm leading-relaxed text-ink-muted">
          {template.tagline}
        </p>

        <div className="mt-auto flex items-baseline justify-between gap-3 border-t border-line/70 pt-4 mt-5">
          <span className="font-mono text-xs text-ink-muted tabular-nums">
            v{template.version || '1.0.0'}
          </span>
          <span className="font-display text-base font-bold text-ink tabular-nums">
            {standardPrice === 0 ? 'Free' : formatCurrency(standardPrice)}
          </span>
        </div>
      </div>
    </Link>
  );
}
