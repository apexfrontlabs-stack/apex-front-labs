import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, Copy, ArrowRight } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { useToast } from '../context/ToastContext';
import { isSafeHttpUrl, sanitizeHref } from '../utils/validation';

export default function OfferStrip({ previewStrip = null }) {
  const { offerStrip } = useStore();
  const { pushToast } = useToast();
  const [copied, setCopied] = useState(false);

  const strip = previewStrip || offerStrip;
  if (!strip?.isActive) return null;

  const handleCopy = async () => {
    if (!strip.couponCode) return;
    try {
      await navigator.clipboard.writeText(strip.couponCode);
      setCopied(true);
      pushToast(`Coupon ${strip.couponCode} copied to clipboard.`, 'success');
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      pushToast(`Copy code manually: ${strip.couponCode}`, 'info');
    }
  };

  const safeLinkUrl = sanitizeHref(strip.linkUrl, { allowRelative: true, fallback: '/templates' });
  const isExternal = isSafeHttpUrl(strip.linkUrl, { allowRelative: false });

  return (
    <div className="border-b border-line bg-brand-soft text-brand-soft-ink">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-center gap-x-3 gap-y-1.5 px-4 py-2 text-xs sm:text-[13px]">
        {strip.badge && (
          <span className="font-mono text-[11px] font-semibold tracking-wider uppercase text-brand">
            {strip.badge}
          </span>
        )}
        <span className="text-center font-medium text-ink dark:text-slate-100">{strip.text}</span>
        {strip.couponCode && (
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1 rounded border border-brand/30 bg-surface px-2 py-0.5 font-mono text-[11px] font-semibold text-brand transition-colors hover:bg-surface-alt whitespace-nowrap shrink-0"
            title={`Copy coupon code ${strip.couponCode}`}
          >
            {strip.couponCode}
            {copied ? (
              <Check className="h-3 w-3" aria-hidden="true" />
            ) : (
              <Copy className="h-3 w-3" aria-hidden="true" />
            )}
            <span className="sr-only">{copied ? 'Copied' : 'Copy code'}</span>
          </button>
        )}
        {strip.linkText &&
          (isExternal ? (
            <a
              href={safeLinkUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 font-semibold text-brand underline-offset-4 hover:underline whitespace-nowrap shrink-0"
            >
              {strip.linkText}
              <ArrowRight className="h-3 w-3" aria-hidden="true" />
            </a>
          ) : (
            <Link
              to={safeLinkUrl}
              className="inline-flex items-center gap-1 font-semibold text-brand underline-offset-4 hover:underline whitespace-nowrap shrink-0"
            >
              {strip.linkText}
              <ArrowRight className="h-3 w-3" aria-hidden="true" />
            </Link>
          ))}
      </div>
    </div>
  );
}
