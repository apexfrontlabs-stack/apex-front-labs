import { useMemo, useState } from 'react';
import { Inbox, Trash2 } from 'lucide-react';
import SeoHead from '../../components/SeoHead';
import ConfirmDialog from '../../components/ConfirmDialog';
import { EmptyState } from '../../components/States';
import { useStore } from '../../context/StoreContext';
import { useToast } from '../../context/ToastContext';
import { LEAD_STATUSES } from '../../utils/constants';
import { formatDateTime } from '../../utils/format';
import { normalizeError } from '../../services/api';

export default function AdminLeadsPage() {
  const { leads, updateLeadStatus, deleteLead } = useStore();
  const { pushToast } = useToast();
  const [statusFilter, setStatusFilter] = useState('All');
  const [deleteTarget, setDeleteTarget] = useState(null);

  const filtered = useMemo(() => {
    if (statusFilter === 'All') return leads;
    return leads.filter((l) => l.status === statusFilter);
  }, [leads, statusFilter]);

  const handleStatusChange = async (leadId, status) => {
    try {
      await updateLeadStatus(leadId, status);
      pushToast(`Lead status updated to ${status}.`, 'success');
    } catch (err) {
      pushToast(normalizeError(err).message, 'error');
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteLead(deleteTarget.id);
      pushToast('Lead removed.', 'info');
      setDeleteTarget(null);
    } catch (err) {
      pushToast(normalizeError(err).message, 'error');
    }
  };

  return (
    <div className="space-y-6">
      <SeoHead title="Service Leads — Admin" noIndex />

      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-ink sm:text-3xl">Service Leads</h1>
          <p className="mt-1 text-sm text-ink-muted">
            Track backend quote requests from template pages and the Services inquiry form.
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter leads by status">
          {['All', ...LEAD_STATUSES].map((st) => {
            const active = statusFilter === st;
            return (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                aria-pressed={active}
                className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'border-brand bg-brand text-brand-ink'
                    : 'border-line bg-surface text-ink-muted hover:text-ink'
                }`}
              >
                {st}
              </button>
            );
          })}
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={Inbox}
          title={leads.length === 0 ? 'No service leads yet' : 'No leads match this status'}
          description={
            leads.length === 0
              ? 'Inquiries submitted from /services or a template quote modal appear here.'
              : 'Select another status filter to view all leads.'
          }
          actionLabel={statusFilter !== 'All' ? 'Show All Leads' : undefined}
          onAction={statusFilter !== 'All' ? () => setStatusFilter('All') : undefined}
        />
      ) : (
        <div className="space-y-4">
          {filtered.map((lead) => (
            <div
              key={lead.id}
              className="rounded-xl border border-line bg-surface p-5 shadow-[var(--shadow-card)]"
            >
              <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-ink-muted">
                    <span>{lead.serviceTier}</span>
                    {lead.budget && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>{lead.budget}</span>
                      </>
                    )}
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">{formatDateTime(lead.createdAt)}</span>
                  </div>
                  <h2 className="font-display text-base font-semibold text-ink">
                    {lead.name}
                    {lead.company ? ` — ${lead.company}` : ''}
                  </h2>
                  <p className="text-xs text-brand">{lead.email}</p>
                  {lead.templateTitle && (
                    <p className="text-xs text-ink-muted">Template: {lead.templateTitle}</p>
                  )}
                  <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-ink-muted">
                    {lead.message}
                  </p>
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  <label htmlFor={`lead-status-${lead.id}`} className="sr-only">
                    Status for {lead.name}
                  </label>
                  <select
                    id={`lead-status-${lead.id}`}
                    value={lead.status}
                    onChange={(e) => handleStatusChange(lead.id, e.target.value)}
                    className="h-9 rounded-lg border border-line bg-canvas px-2.5 text-xs font-medium text-ink focus:border-brand focus:outline-none"
                  >
                    {LEAD_STATUSES.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(lead)}
                    className="rounded-lg border border-line p-2 text-ink-muted transition-colors hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/30"
                    aria-label={`Delete lead from ${lead.name}`}
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        destructive
        title="Delete lead?"
        message={`Remove the inquiry from "${deleteTarget?.name}"?`}
        confirmLabel="Delete Lead"
      />
    </div>
  );
}
