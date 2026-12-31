import { useState } from 'react';
import { Package, Pencil, Plus, Trash2 } from 'lucide-react';
import SeoHead from '../../components/SeoHead';
import Modal from '../../components/Modal';
import ConfirmDialog from '../../components/ConfirmDialog';
import { EmptyState } from '../../components/States';
import { useStore } from '../../context/StoreContext';
import { useToast } from '../../context/ToastContext';
import { formatCurrency } from '../../utils/format';
import { normalizeError } from '../../services/api';

function emptyBundleForm() {
  return {
    name: '',
    description: '',
    templateIds: [],
    price: 49,
    isActive: true,
  };
}

export default function AdminBundlesPage() {
  const { bundles, templates, createBundle, updateBundle, deleteBundle } = useStore();
  const { pushToast } = useToast();

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(emptyBundleForm);
  const [busy, setBusy] = useState(false);
  const [errMsg, setErrMsg] = useState('');
  const [deleteTarget, setDeleteTarget] = useState(null);

  const openCreate = () => {
    setEditingId(null);
    setForm(emptyBundleForm());
    setErrMsg('');
    setModalOpen(true);
  };

  const openEdit = (bundle) => {
    setEditingId(bundle.id);
    setForm({
      name: bundle.name || '',
      description: bundle.description || '',
      templateIds: Array.isArray(bundle.templateIds) ? [...bundle.templateIds] : [],
      price: Number(bundle.price ?? 0),
      isActive: Boolean(bundle.isActive),
    });
    setErrMsg('');
    setModalOpen(true);
  };

  const toggleTemplate = (id) => {
    setForm((prev) => ({
      ...prev,
      templateIds: prev.templateIds.includes(id)
        ? prev.templateIds.filter((x) => x !== id)
        : [...prev.templateIds, id],
    }));
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setErrMsg('');
    setBusy(true);
    try {
      if (editingId) {
        await updateBundle(editingId, form);
        pushToast('Bundle updated.', 'success');
      } else {
        await createBundle(form);
        pushToast('Bundle created.', 'success');
      }
      setModalOpen(false);
    } catch (err) {
      setErrMsg(normalizeError(err).message);
    } finally {
      setBusy(false);
    }
  };

  const handleToggleActive = async (bundle) => {
    try {
      await updateBundle(bundle.id, { isActive: !bundle.isActive });
      pushToast(`Bundle marked ${!bundle.isActive ? 'active' : 'inactive'}.`, 'info');
    } catch (err) {
      pushToast(normalizeError(err).message, 'error');
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteBundle(deleteTarget.id);
      pushToast('Bundle deleted.', 'info');
      setDeleteTarget(null);
    } catch (err) {
      pushToast(normalizeError(err).message, 'error');
    }
  };

  return (
    <div className="space-y-6">
      <SeoHead title="Bundles — Admin" noIndex />

      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-ink sm:text-3xl">Bundles</h1>
          <p className="mt-1 text-sm text-ink-muted">
            Group multiple templates into a discounted package.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-2 rounded-lg bg-brand px-4 py-2.5 text-sm font-semibold text-brand-ink transition-colors hover:bg-brand-hover"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          New Bundle
        </button>
      </div>

      {bundles.length === 0 ? (
        <EmptyState
          icon={Package}
          title="No bundles created yet"
          description="Combine two or more templates with one bundle price and toggle visibility on the storefront."
          actionLabel="Create First Bundle"
          onAction={openCreate}
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {bundles.map((bundle) => {
            const included = templates.filter((t) => (bundle.templateIds || []).includes(t.id));
            return (
              <div
                key={bundle.id}
                className="flex flex-col rounded-xl border border-line bg-surface p-5 shadow-[var(--shadow-card)]"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h2 className="font-display text-lg font-semibold text-ink">{bundle.name}</h2>
                    <p className="mt-0.5 text-xs text-ink-muted tabular-nums">
                      {formatCurrency(bundle.price, { allowFreeLabel: true })} · {included.length}{' '}
                      templates
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleToggleActive(bundle)}
                    className={`rounded-lg border px-2.5 py-1 text-xs font-medium ${
                      bundle.isActive
                        ? 'border-emerald-300 dark:border-emerald-800 text-emerald-700 dark:text-emerald-400'
                        : 'border-line text-ink-muted'
                    }`}
                  >
                    {bundle.isActive ? 'Active' : 'Inactive'}
                  </button>
                </div>

                {bundle.description && (
                  <p className="mt-2.5 text-sm text-ink-muted">{bundle.description}</p>
                )}

                <p className="mt-3 text-xs text-ink-muted">
                  Includes:{' '}
                  {included.length > 0
                    ? included.map((t) => t.title).join(', ')
                    : 'No templates linked'}
                </p>

                <div className="mt-auto flex justify-end gap-2 border-t border-line pt-4 mt-4">
                  <button
                    type="button"
                    onClick={() => openEdit(bundle)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-line px-3 py-1.5 text-xs font-medium text-ink hover:bg-surface-alt"
                  >
                    <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(bundle)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-line px-3 py-1.5 text-xs font-medium text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    Delete
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingId ? 'Edit Bundle' : 'Create Bundle'}
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label htmlFor="bnd-name" className="block text-xs font-medium text-ink-muted">
              Bundle name *
            </label>
            <input
              id="bnd-name"
              type="text"
              required
              value={form.name}
              onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
              placeholder="Complete Arabic RTL SaaS Pack"
              className="mt-1 h-10 w-full rounded-lg border border-line bg-canvas px-3 text-sm text-ink focus:border-brand focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="bnd-desc" className="block text-xs font-medium text-ink-muted">
              Description
            </label>
            <textarea
              id="bnd-desc"
              rows={3}
              value={form.description}
              onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
              className="mt-1 w-full rounded-lg border border-line bg-canvas px-3 py-2 text-sm text-ink focus:border-brand focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="bnd-price" className="block text-xs font-medium text-ink-muted">
                Bundle price (USD)
              </label>
              <input
                id="bnd-price"
                type="number"
                min="0"
                step="0.01"
                value={form.price}
                onChange={(e) => setForm((p) => ({ ...p, price: e.target.value }))}
                className="mt-1 h-10 w-full rounded-lg border border-line bg-canvas px-3 font-mono text-sm text-ink tabular-nums focus:border-brand focus:outline-none"
              />
            </div>
            <label className="mt-5 flex cursor-pointer items-center justify-between rounded-lg border border-line bg-canvas px-3.5 py-2 text-xs font-medium text-ink">
              <span>Active on storefront</span>
              <input
                type="checkbox"
                checked={form.isActive}
                onChange={(e) => setForm((p) => ({ ...p, isActive: e.target.checked }))}
                className="h-4 w-4 accent-blue-600"
              />
            </label>
          </div>

          <div>
            <p className="text-xs font-medium text-ink-muted">Select templates *</p>
            {templates.length === 0 ? (
              <p className="mt-2 text-xs text-amber-700 dark:text-amber-300">
                Add at least one template in Templates before creating a bundle.
              </p>
            ) : (
              <div className="mt-2 max-h-48 space-y-1.5 overflow-y-auto rounded-lg border border-line bg-canvas p-2.5">
                {templates.map((tpl) => {
                  const checked = form.templateIds.includes(tpl.id);
                  return (
                    <label
                      key={tpl.id}
                      className="flex cursor-pointer items-center justify-between gap-2 rounded px-2 py-1.5 text-sm hover:bg-surface-alt"
                    >
                      <span className="flex items-center gap-2 text-ink">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleTemplate(tpl.id)}
                          className="h-4 w-4 accent-blue-600"
                        />
                        <span>{tpl.title}</span>
                      </span>
                      <span className="text-xs text-ink-muted tabular-nums">
                        {formatCurrency(tpl.priceStandard, { allowFreeLabel: true })}
                      </span>
                    </label>
                  );
                })}
              </div>
            )}
          </div>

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
              disabled={busy || templates.length === 0}
              className="rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-brand-ink hover:bg-brand-hover disabled:opacity-60"
            >
              {busy ? 'Saving...' : editingId ? 'Save Bundle' : 'Create Bundle'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        destructive
        title="Delete bundle?"
        message={`Delete bundle "${deleteTarget?.name}"? Individual templates and past orders are unaffected.`}
        confirmLabel="Delete Bundle"
      />
    </div>
  );
}
