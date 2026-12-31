import { useState, useEffect, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { PolarEmbedCheckout } from '@polar-sh/checkout/embed';
import { CheckCircle2, CreditCard, Lock, AlertCircle, ArrowRight } from 'lucide-react';
import Modal from './Modal';
import { useStore } from '../context/StoreContext';
import { useToast } from '../context/ToastContext';
import { formatCurrency } from '../utils/format';
import { normalizeError } from '../services/api';
import { isSafeHttpUrl } from '../utils/validation';

export default function CheckoutModal({
  isOpen,
  onClose,
  itemType = 'template',
  item,
  licenseType = 'standard',
  subtotal = 0,
  appliedCoupon = null,
}) {
  const { user, isDemoMode, completeDemoCheckout, createCheckoutSession } = useStore();
  const { pushToast } = useToast();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [errMsg, setErrMsg] = useState('');
  const [result, setResult] = useState(null);
  const embedRef = useRef(null);

  useEffect(() => {
    PolarEmbedCheckout.init();
    return () => {
      if (embedRef.current) {
        embedRef.current.close();
        embedRef.current = null;
      }
    };
  }, []);

  if (!isOpen || !item) return null;

  const discountAmount = appliedCoupon?.discountAmount || 0;
  const total = Math.max(0, Math.round((subtotal - discountAmount) * 100) / 100);
  const isFree = total === 0;

  const handleClose = () => {
    setErrMsg('');
    setResult(null);
    onClose();
  };

  const handleCompleteDemo = async () => {
    setBusy(true);
    setErrMsg('');
    try {
      const res = await completeDemoCheckout({
        itemType,
        itemId: item.id,
        licenseType,
        couponCode: appliedCoupon?.coupon?.code || '',
      });
      setResult(res);
      pushToast(
        isFree
          ? 'Template unlocked and added to My Downloads.'
          : 'Simulated order completed. License added to My Downloads.',
        'success'
      );
    } catch (err) {
      setErrMsg(normalizeError(err).message);
    } finally {
      setBusy(false);
    }
  };

  const handleStartApiCheckout = async () => {
    setBusy(true);
    setErrMsg('');
    try {
      const session = await createCheckoutSession({
        itemType,
        itemId: item.id,
        licenseType,
        couponCode: appliedCoupon?.coupon?.code || '',
      });
      if (session?.status === 'unlocked') {
        setResult({ order: session.order, licenses: session.licenses || [] });
        pushToast('Free template unlocked by server.', 'success');
      } else if (session?.checkoutUrl && isSafeHttpUrl(session.checkoutUrl)) {
        const theme = document.documentElement.classList.contains('dark') ? 'dark' : 'light';
        const checkout = await PolarEmbedCheckout.create(session.checkoutUrl, { theme });
        embedRef.current = checkout;

        onClose();

        checkout.addEventListener('success', () => {
          pushToast('Payment received! Unlocking your download...', 'success');
          navigate('/account/downloads');
        });

        checkout.addEventListener('close', () => {
          embedRef.current = null;
        });
      } else {
        setErrMsg(
          'Payment session created. Waiting for server webhook confirmation before unlocking downloads.'
        );
      }
    } catch (err) {
      setErrMsg(normalizeError(err).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      title={
        result
          ? 'Order Confirmed'
          : isFree
            ? 'Unlock Free Template'
            : isDemoMode
              ? 'Demo Checkout Simulation'
              : 'Secure Checkout'
      }
      description={
        result
          ? 'Your license key and archive are ready inside My Downloads.'
          : isDemoMode
            ? 'Simulated checkout for demonstration only. No real card is charged.'
            : 'Prices, coupons, and license activation are verified on the server.'
      }
      size="md"
    >
      {result ? (
        <div className="space-y-5">
          <div className="flex items-start gap-3 rounded-lg border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50 dark:bg-emerald-950/30 p-4">
            <CheckCircle2
              className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-400"
              aria-hidden="true"
            />
            <div className="text-sm">
              <p className="font-semibold text-ink">
                {result.order?.productName || item.title || item.name}
              </p>
              <p className="mt-0.5 text-ink-muted tabular-nums">
                Total: {formatCurrency(result.order?.totalPaid ?? total, { allowFreeLabel: true })}
              </p>
            </div>
          </div>

          {Array.isArray(result.licenses) && result.licenses.length > 0 && (
            <div className="space-y-2.5">
              <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">
                Issued License {result.licenses.length > 1 ? 'Keys' : 'Key'}
              </p>
              {result.licenses.map((lic) => (
                <div
                  key={lic.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-line bg-surface-alt px-3.5 py-2.5"
                >
                  <span className="text-sm font-medium text-ink">{lic.productName}</span>
                  <code className="font-mono text-xs font-semibold text-brand tabular-nums">
                    {lic.key}
                  </code>
                </div>
              ))}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={handleClose}
              className="rounded-lg border border-line bg-surface px-4 py-2 text-sm font-medium text-ink transition-colors hover:bg-surface-alt"
            >
              Stay Here
            </button>
            <Link
              to="/account/downloads"
              onClick={handleClose}
              className="inline-flex items-center gap-1.5 rounded-lg bg-brand px-4 py-2 text-sm font-medium text-brand-ink transition-colors hover:bg-brand-hover"
            >
              Open My Downloads
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        </div>
      ) : (
        <div className="space-y-5">
          {isDemoMode && !isFree && (
            <div className="flex items-start gap-2.5 rounded-lg border border-amber-200 dark:border-amber-900/60 bg-amber-50 dark:bg-amber-950/30 p-3 text-xs text-amber-900 dark:text-amber-200">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                <strong>Demo mode only:</strong> This simulated checkout stores a demo order in your
                browser. It is not connected to a payment processor and is not secure.
              </span>
            </div>
          )}

          <div className="rounded-lg border border-line bg-surface-alt p-4 space-y-2.5 text-sm">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="font-semibold text-ink">{item.title || item.name}</p>
                <p className="text-xs text-ink-muted">
                  {itemType === 'bundle'
                    ? 'Bundle · Standard license per template'
                    : licenseType === 'extended'
                      ? 'Agency Extended License (Unlimited projects)'
                      : 'Standard License (1 project)'}
                </p>
              </div>
              <span className="font-medium text-ink tabular-nums">
                {formatCurrency(subtotal, { allowFreeLabel: true })}
              </span>
            </div>

            {discountAmount > 0 && appliedCoupon?.coupon && (
              <div className="flex items-center justify-between text-emerald-700 dark:text-emerald-400">
                <span className="text-xs">
                  Discount ({appliedCoupon.coupon.code} · {appliedCoupon.discountPercent}% off)
                </span>
                <span className="font-mono text-xs font-medium tabular-nums">
                  −{formatCurrency(discountAmount)}
                </span>
              </div>
            )}

            <div className="flex items-center justify-between border-t border-line pt-2.5 font-semibold text-ink">
              <span>Total due</span>
              <span className="font-display text-lg tabular-nums">
                {isFree ? 'Free ($0)' : formatCurrency(total)}
              </span>
            </div>
          </div>

          <div className="text-xs text-ink-muted">
            Delivering license and download link to{' '}
            <span className="font-medium text-ink">{user?.email}</span>.
          </div>

          {errMsg && (
            <div
              role="alert"
              className="rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/30 p-3 text-sm text-red-700 dark:text-red-300"
            >
              {errMsg}
            </div>
          )}

          {isDemoMode ? (
            <button
              type="button"
              onClick={handleCompleteDemo}
              disabled={busy}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-brand px-4 py-3 text-sm font-semibold text-brand-ink transition-colors hover:bg-brand-hover disabled:opacity-60"
            >
              {isFree ? (
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              ) : (
                <CreditCard className="h-4 w-4" aria-hidden="true" />
              )}
              {busy
                ? 'Processing...'
                : isFree
                  ? 'Unlock Free Template Now'
                  : `Complete Simulated Payment (${formatCurrency(total)})`}
            </button>
          ) : (
            <div className="space-y-3">
              <button
                type="button"
                onClick={handleStartApiCheckout}
                disabled={busy}
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-brand px-4 py-3 text-sm font-semibold text-brand-ink transition-colors hover:bg-brand-hover disabled:opacity-60"
              >
                <Lock className="h-4 w-4" aria-hidden="true" />
                {busy
                  ? 'Opening Secure Checkout...'
                  : isFree
                    ? 'Claim Free License'
                    : `Pay Now (${formatCurrency(total)})`}
              </button>
              <p className="text-center text-xs text-ink-muted">
                Downloads unlock immediately after server-verified payment confirmation.
              </p>
            </div>
          )}
        </div>
      )}
    </Modal>
  );
}
