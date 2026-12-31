import { useState } from 'react';
import { Pencil, Plus, Tag, Trash2 } from 'lucide-react';
import SeoHead from '../../components/SeoHead';
import Modal from '../../components/Modal';
import ConfirmDialog from '../../components/ConfirmDialog';
import { EmptyState } from '../../components/States';
import { useStore } from '../../context/StoreContext';
import { useToast } from '../../context/ToastContext';
import { formatDate } from '../../utils/format';
import { isCouponExhausted, isCouponExpired } from '../../utils/validation';
import { normalizeError } from '../../services/api';

function emptyCouponForm() {
  return {
    code: '',
    discountPercent: 20,
    expiresAt: '',
    maxUses: '',
    isActive: true,
  };
}

export default function AdminCouponsPage() {
  const { coupons, createCoupon, updateCoupon, deleteCoupon } = useStore();
  const { pushToast } = useToast();

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(emptyCouponForm);
  const [busy, setBusy] = useState(false);
  const [errMsg, setErrMsg] = useState('');
  const [deleteTarget, setDeleteTarget] = useState(null);

  const openCreate = () => {
    setEditingId(null);
    setForm(emptyCouponForm());
    setErrMsg('');
    setModalOpen(true);
  };

  const openEdit = (coupon) => {
    setEditingId(coupon.id);
    setForm({
      code: coupon.code || '',
      discountPercent: Number(coupon.discountPercent ?? 10),
      expiresAt: coupon.expiresAt ? String(coupon.expiresAt).slice(0, 10) : '',
      maxUses: coupon.maxUses == null ? '' : String(coupon.maxUses),
      isActive: Boolean(coupon.isActive),
    });
    setErrMsg('');
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setErrMsg('');
    setBusy(true);
    try {
      const payload = {
        code: form.code.trim().toUpperCase(),
        discountPercent: Number(form.discountPercent),
        expiresAt: form.expiresAt || null,
        maxUses: form.maxUses === '' ? null : Number(form.maxUses),
        isActive: form.isActive,
      };
      if (editingId) {
        await updateCoupon(editingId, payload);
        pushToast('Coupon updated.', 'success');
      } else {
        await createCoupon(payload);
        pushToast(`Coupon ${payload.code} created.`, 'success');
      }
      setModalOpen(false);
    } catch (err) {
      setErrMsg(normalizeError(err).message);
    } finally {
      setBusy(false);
    }
  };

  const handleToggle = async (coupon) => {
    try {
      await updateCoupon(coupon.id, { isActive: !coupon.isActive });
      pushToast(`Coupon ${coupon.code} ${!coupon.isActive ? 'enabled' : 'disabled'}.`, 'info');
    } catch (err) {
      pushToast(normalizeError(err).message, 'error');
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteCoupon(deleteTarget.id);
      pushToast(`Deleted coupon ${deleteTarget.code}.`, 'info');
      setDeleteTarget(null);
    } catch (err) {
      pushToast(normalizeError(err).message, 'error');
    }
  };

  return (
    <div className="space-y-6">
      <SeoHead title="Coupons — Admin" noIndex />

      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-ink sm:text-3xl">Coupons</h1>
          <p className="mt-1 text-sm text-ink-muted">
            Expired or exhausted codes are rejected automatically during checkout validation.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-2 rounded-lg bg-brand px-4 py-2.5 text-sm font-semibold text-brand-ink transition-colors hover:bg-brand-hover"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          New Coupon
        </button>
      </div>

      {coupons.length === 0 ? (
        <EmptyState
          icon={Tag}
          title="No coupons configured"
          description="Create percentage discount codes with optional expiry date and usage cap."
          actionLabel="Create Coupon"
          onAction={openCreate}
        />
      ) : (
        <div className="overflow-hidden rounded-xl border border-line bg-surface shadow-[var(--shadow-card)]">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] text-left text-sm">
              <thead className="border-b border-line bg-surface-alt text-xs font-semibold uppercase tracking-wide text-ink-muted">
                <tr>
                  <th className="px-4 py-3">Code</th>
                  <th className="px-4 py-3 text-right">Discount</th>
                  <th className="px-4 py-3">Expires</th>
                  <th className="px-4 py-3 text-right">Usage</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {coupons.map((cpn) => {
                  const expired = isCouponExpired(cpn);
                  const exhausted = isCouponExhausted(cpn);
                  const statusLabel = !cpn.isActive
                    ? 'Inactive'
                    : expired
                      ? 'Expired'
                      : exhausted
                        ? 'Used up'
                        : 'Active';
                  return (
                    <tr key={cpn.id} className="hover:bg-surface-alt/50">
                      <td className="px-4 py-3 font-mono font-semibold text-ink">{cpn.code}</td>
                      <td className="px-4 py-3 text-right font-medium text-ink tabular-nums">
                        {cpn.discountPercent}%
                      </td>
                      <td className="px-4 py-3 text-xs text-ink-muted tabular-nums">
                        {cpn.expiresAt ? formatDate(cpn.expiresAt) : 'No expiry'}
                      </td>
                      <td className="px-4 py-3 text-right text-xs text-ink-muted tabular-nums">
                        {cpn.usedCount || 0} / {cpn.maxUses == null ? '∞' : cpn.maxUses}
                      </td>
                      <td className="px-4 py-3">
                        <button
                          type="button"
                          onClick={() => handleToggle(cpn)}
                          className={`rounded-lg border px-2.5 py-1 text-xs font-medium ${
                            statusLabel === 'Active'
                              ? 'border-emerald-300 dark:border-emerald-800 text-emerald-700 dark:text-emerald-400'
                              : statusLabel === 'Expired' || statusLabel === 'Used up'
                                ? 'border-amber-300 dark:border-amber-800 text-amber-700 dark:text-amber-300'
                                : 'border-line text-ink-muted'
                          }`}
                        >
                          {statusLabel}
                        </button>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => openEdit(cpn)}
                            className="rounded-lg p-1.5 text-ink-muted hover:bg-surface-alt hover:text-ink"
                            aria-label={`Edit coupon ${cpn.code}`}
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(cpn)}
                            className="rounded-lg p-1.5 text-ink-muted hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/30"
                            aria-label={`Delete coupon ${cpn.code}`}
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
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
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingId ? 'Edit Coupon' : 'Create Coupon'}
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="cpn-code" className="block text-xs font-medium text-ink-muted">
                Code *
              </label>
              <input
                id="cpn-code"
                type="text"
                required
                value={form.code}
                onChange={(e) => setForm((p) => ({ ...p, code: e.target.value.toUpperCase() }))}
                placeholder="SPRING20"
                className="mt-1 h-10 w-full rounded-lg border border-line bg-canvas px-3 font-mono text-sm uppercase text-ink focus:border-brand focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="cpn-pct" className="block text-xs font-medium text-ink-muted">
                Discount percent (1–100) *
              </label>
              <input
                id="cpn-pct"
                type="number"
                required
                min="1"
                max="100"
                value={form.discountPercent}
                onChange={(e) => setForm((p) => ({ ...p, discountPercent: e.target.value }))}
                className="mt-1 h-10 w-full rounded-lg border border-line bg-canvas px-3 font-mono text-sm text-ink tabular-nums focus:border-brand focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="cpn-exp" className="block text-xs font-medium text-ink-muted">
                Expiry date (optional)
              </label>
              <input
                id="cpn-exp"
                type="date"
                value={form.expiresAt}
                onChange={(e) => setForm((p) => ({ ...p, expiresAt: e.target.value }))}
                className="mt-1 h-10 w-full rounded-lg border border-line bg-canvas px-3 text-sm text-ink focus:border-brand focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="cpn-max" className="block text-xs font-medium text-ink-muted">
                Max uses (optional)
              </label>
              <input
                id="cpn-max"
                type="number"
                min="1"
                value={form.maxUses}
                onChange={(e) => setForm((p) => ({ ...p, maxUses: e.target.value }))}
                placeholder="Unlimited"
                className="mt-1 h-10 w-full rounded-lg border border-line bg-canvas px-3 font-mono text-sm text-ink tabular-nums focus:border-brand focus:outline-none"
              />
            </div>
          </div>

          <label className="flex cursor-pointer items-center justify-between rounded-lg border border-line bg-canvas px-3.5 py-2.5 text-xs font-medium text-ink">
            <span>Active</span>
            <input
              type="checkbox"
              checked={form.isActive}
              onChange={(e) => setForm((p) => ({ ...p, isActive: e.target.checked }))}
              className="h-4 w-4 accent-blue-600"
            />
          </label>

          {errMsg && (
            <p role="alert" className="text-sm text-red-600 dark:text-red-400">
              {errMsg}
            </p>
          )}

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="rounded-lg border border-line px-4 py-2 text-sm font-medium text-ink hover:bg-surface-alt"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={busy}
              className="rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-brand-ink hover:bg-brand-hover disabled:opacity-60"
            >
              {busy ? 'Saving...' : editingId ? 'Save Coupon' : 'Create Coupon'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        destructive
        title="Delete coupon?"
        message={`Delete coupon "${deleteTarget?.code}"? Past orders keep their recorded discount snapshot.`}
        confirmLabel="Delete Coupon"
      />
    </div>
  );
}
