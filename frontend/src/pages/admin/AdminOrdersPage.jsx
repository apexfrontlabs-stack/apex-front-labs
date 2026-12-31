import { useMemo, useState } from 'react';
import { Gift, Receipt } from 'lucide-react';
import SeoHead from '../../components/SeoHead';
import Modal from '../../components/Modal';
import { EmptyState } from '../../components/States';
import { useStore } from '../../context/StoreContext';
import { useToast } from '../../context/ToastContext';
import { formatCurrency, formatDateTime } from '../../utils/format';
import { normalizeError } from '../../services/api';

export default function AdminOrdersPage() {
  const { orders, licenses, templates, grantManualAccess } = useStore();
  const { pushToast } = useToast();

  const [grantOpen, setGrantOpen] = useState(false);
  const [form, setForm] = useState({
    email: '',
    templateId: '',
    licenseType: 'standard',
    notes: '',
  });
  const [busy, setBusy] = useState(false);
  const [errMsg, setErrMsg] = useState('');

  const licenseByOrderId = useMemo(() => {
    const map = new Map();
    licenses.forEach((lic) => {
      const list = map.get(lic.orderId) || [];
      list.push(lic);
      map.set(lic.orderId, list);
    });
    return map;
  }, [licenses]);

  const openGrant = () => {
    setForm({
      email: '',
      templateId: templates[0]?.id || '',
      licenseType: 'standard',
      notes: '',
    });
    setErrMsg('');
    setGrantOpen(true);
  };

  const handleGrant = async (e) => {
    e.preventDefault();
    setErrMsg('');
    setBusy(true);
    try {
      const res = await grantManualAccess(form);
      pushToast(
        `Granted access to ${form.email} (${res.license?.key || 'license issued'}).`,
        'success'
      );
      setGrantOpen(false);
    } catch (err) {
      setErrMsg(normalizeError(err).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <SeoHead title="Orders & Licenses — Admin" noIndex />

      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-ink sm:text-3xl">
            Orders &amp; Licenses
          </h1>
          <p className="mt-1 text-sm text-ink-muted">
            Past orders preserve their product name and price snapshots even if a template changes
            later.
          </p>
        </div>

        <button
          type="button"
          onClick={openGrant}
          className="inline-flex items-center gap-2 rounded-lg bg-brand px-4 py-2.5 text-sm font-semibold text-brand-ink transition-colors hover:bg-brand-hover"
        >
          <Gift className="h-4 w-4" aria-hidden="true" />
          Grant Manual Access
        </button>
      </div>

      {orders.length === 0 ? (
        <EmptyState
          icon={Receipt}
          title="No orders recorded yet"
          description="Completed checkouts and manual license grants will appear here with issued keys."
          actionLabel="Grant Manual Access"
          onAction={openGrant}
        />
      ) : (
        <div className="overflow-hidden rounded-xl border border-line bg-surface shadow-[var(--shadow-card)]">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead className="border-b border-line bg-surface-alt text-xs font-semibold uppercase tracking-wide text-ink-muted">
                <tr>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3">Buyer</th>
                  <th className="px-4 py-3">Product Snapshot</th>
                  <th className="px-4 py-3">License Key(s)</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {orders.map((ord) => {
                  const ordLicenses = licenseByOrderId.get(ord.id) || [];
                  return (
                    <tr key={ord.id} className="hover:bg-surface-alt/50">
                      <td className="px-4 py-3 text-xs text-ink-muted tabular-nums whitespace-nowrap">
                        {formatDateTime(ord.createdAt)}
                      </td>
                      <td className="px-4 py-3 text-ink">{ord.buyerEmail}</td>
                      <td className="px-4 py-3">
                        <p className="font-medium text-ink">{ord.productName}</p>
                        <p className="text-xs text-ink-muted">
                          {ord.itemType === 'bundle'
                            ? 'Bundle'
                            : ord.licenseType === 'extended'
                              ? 'Agency Extended'
                              : 'Standard License'}
                          {ord.couponCode ? ` · ${ord.couponCode}` : ''}
                        </p>
                      </td>
                      <td className="px-4 py-3">
                        {ordLicenses.length === 0 ? (
                          <span className="text-xs text-ink-muted">—</span>
                        ) : (
                          <div className="space-y-1">
                            {ordLicenses.map((lic) => (
                              <code
                                key={lic.id}
                                className="block font-mono text-xs text-brand tabular-nums"
                              >
                                {lic.key}
                              </code>
                            ))}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3 text-xs capitalize text-ink-muted">
                        {ord.status === 'granted' ? 'Manual grant' : ord.status}
                      </td>
                      <td className="px-4 py-3 text-right font-semibold text-ink tabular-nums">
                        {formatCurrency(ord.totalPaid, { allowFreeLabel: true })}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <Modal
        isOpen={grantOpen}
        onClose={() => setGrantOpen(false)}
        title="Grant Manual Access"
        description="Issue a license key directly to a buyer email address without payment."
      >
        <form onSubmit={handleGrant} className="space-y-4">
          <div>
            <label htmlFor="grant-email" className="block text-xs font-medium text-ink-muted">
              Buyer email *
            </label>
            <input
              id="grant-email"
              type="email"
              required
              value={form.email}
              onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))}
              placeholder="buyer@example.com"
              className="mt-1 h-10 w-full rounded-lg border border-line bg-canvas px-3 text-sm text-ink focus:border-brand focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="grant-tpl" className="block text-xs font-medium text-ink-muted">
              Template *
            </label>
            <select
              id="grant-tpl"
              required
              value={form.templateId}
              onChange={(e) => setForm((p) => ({ ...p, templateId: e.target.value }))}
              className="mt-1 h-10 w-full rounded-lg border border-line bg-canvas px-3 text-sm text-ink focus:border-brand focus:outline-none"
            >
              {templates.length === 0 ? (
                <option value="">No templates available</option>
              ) : (
                templates.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.title} ({t.isPublished ? 'Published' : 'Draft'})
                  </option>
                ))
              )}
            </select>
          </div>

          <div>
            <label htmlFor="grant-tier" className="block text-xs font-medium text-ink-muted">
              License tier
            </label>
            <select
              id="grant-tier"
              value={form.licenseType}
              onChange={(e) => setForm((p) => ({ ...p, licenseType: e.target.value }))}
              className="mt-1 h-10 w-full rounded-lg border border-line bg-canvas px-3 text-sm text-ink focus:border-brand focus:outline-none"
            >
              <option value="standard">Standard License (1 project)</option>
              <option value="extended">Agency Extended (unlimited projects)</option>
            </select>
          </div>

          <div>
            <label htmlFor="grant-notes" className="block text-xs font-medium text-ink-muted">
              Internal note (optional)
            </label>
            <input
              id="grant-notes"
              type="text"
              value={form.notes}
              onChange={(e) => setForm((p) => ({ ...p, notes: e.target.value }))}
              placeholder="e.g. Support replacement or partner comp"
              className="mt-1 h-10 w-full rounded-lg border border-line bg-canvas px-3 text-sm text-ink focus:border-brand focus:outline-none"
            />
          </div>

          {errMsg && (
            <p role="alert" className="text-sm text-red-600 dark:text-red-400">
              {errMsg}
            </p>
          )}

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setGrantOpen(false)}
              className="rounded-lg border border-line px-4 py-2 text-sm font-medium text-ink hover:bg-surface-alt"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={busy || templates.length === 0}
              className="rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-brand-ink hover:bg-brand-hover disabled:opacity-60"
            >
              {busy ? 'Issuing...' : 'Issue License'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
