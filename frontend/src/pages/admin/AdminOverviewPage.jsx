import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { DollarSign, Inbox, RotateCcw, ShoppingBag, Users } from 'lucide-react';
import SeoHead from '../../components/SeoHead';
import ConfirmDialog from '../../components/ConfirmDialog';
import { useStore } from '../../context/StoreContext';
import { useToast } from '../../context/ToastContext';
import { formatCurrency, formatDateTime } from '../../utils/format';
import { normalizeError } from '../../services/api';

function RevenueSvgChart({ series }) {
  const maxVal = Math.max(10, ...series.map((d) => d.revenue));
  const width = 640;
  const height = 210;
  const padLeft = 52;
  const padRight = 18;
  const padTop = 18;
  const padBottom = 34;
  const chartW = width - padLeft - padRight;
  const chartH = height - padTop - padBottom;

  const barStep = chartW / Math.max(1, series.length);
  const barWidth = Math.min(44, Math.max(14, barStep * 0.56));

  const ticks = [0, 0.5, 1].map((ratio) => Math.round(maxVal * ratio));

  return (
    <div className="w-full overflow-x-auto">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="h-52 w-full min-w-[440px]"
        role="img"
        aria-label="Revenue trend chart across the last 7 days"
      >
        {ticks.map((tick) => {
          const y = padTop + chartH - (tick / maxVal) * chartH;
          return (
            <g key={tick}>
              <line
                x1={padLeft}
                x2={width - padRight}
                y1={y}
                y2={y}
                className="stroke-line"
                strokeWidth="1"
                strokeDasharray={tick === 0 ? '' : '3 3'}
              />
              <text
                x={padLeft - 8}
                y={y + 4}
                textAnchor="end"
                fontSize="11"
                className="fill-ink-muted font-mono"
              >
                ${tick}
              </text>
            </g>
          );
        })}

        {series.map((point, idx) => {
          const barH = point.revenue > 0 ? Math.max(4, (point.revenue / maxVal) * chartH) : 2;
          const x = padLeft + idx * barStep + (barStep - barWidth) / 2;
          const y = padTop + chartH - barH;
          return (
            <g key={point.key}>
              <title>
                {point.label}: {formatCurrency(point.revenue)} ({point.count} orders)
              </title>
              <rect
                x={x}
                y={y}
                width={barWidth}
                height={barH}
                rx="4"
                className={point.revenue > 0 ? 'fill-brand' : 'fill-line'}
              />
              <text
                x={x + barWidth / 2}
                y={height - 12}
                textAnchor="middle"
                fontSize="11"
                className="fill-ink-muted"
              >
                {point.label}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

export default function AdminOverviewPage() {
  const { orders, licenses, leads, templates, isDemoMode, resetStoreData } = useStore();
  const { pushToast } = useToast();
  const [confirmReset, setConfirmReset] = useState(false);
  const [resetBusy, setResetBusy] = useState(false);

  const metrics = useMemo(() => {
    const revenue = orders.reduce((sum, o) => sum + Number(o.totalPaid ?? 0), 0);
    const soldCount = orders.filter((o) => o.status === 'paid' || o.status === 'granted').length;
    const uniqueBuyers = new Set(
      [...orders.map((o) => o.buyerEmail), ...licenses.map((l) => l.buyerEmail)]
        .filter(Boolean)
        .map((e) => e.toLowerCase())
    ).size;
    const openLeads = leads.filter((l) =>
      ['New', 'Contacted', 'In Progress'].includes(l.status)
    ).length;

    return { revenue, soldCount, uniqueBuyers, openLeads };
  }, [orders, licenses, leads]);

  const revenueSeries = useMemo(() => {
    const days = [];
    const now = new Date();
    for (let i = 6; i >= 0; i--) {
      const d = new Date(now);
      d.setHours(0, 0, 0, 0);
      d.setDate(d.getDate() - i);
      const key = d.toISOString().slice(0, 10);
      const label = d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
      const dayOrders = orders.filter((o) => (o.createdAt || '').slice(0, 10) === key);
      const revenue = dayOrders.reduce((sum, o) => sum + Number(o.totalPaid ?? 0), 0);
      days.push({ key, label, revenue, count: dayOrders.length });
    }
    return days;
  }, [orders]);

  const recentActivity = useMemo(() => {
    const items = [
      ...orders.map((o) => ({
        id: `ord-${o.id}`,
        title: `Order: ${o.productName}`,
        subtitle: `${o.buyerEmail} · ${formatCurrency(o.totalPaid, { allowFreeLabel: true })}`,
        timestamp: o.createdAt,
        to: '/admin/orders',
      })),
      ...leads.map((l) => ({
        id: `lead-${l.id}`,
        title: `Lead: ${l.name}`,
        subtitle: `${l.serviceTier} · ${l.status}`,
        timestamp: l.createdAt,
        to: '/admin/leads',
      })),
      ...templates.map((t) => ({
        id: `tpl-${t.id}`,
        title: `Template: ${t.title}`,
        subtitle: t.isPublished ? 'Published' : 'Draft',
        timestamp: t.updatedAt || t.createdAt,
        to: '/admin/templates',
      })),
    ];
    return items
      .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
      .slice(0, 8);
  }, [orders, leads, templates]);

  const handleReset = async () => {
    setResetBusy(true);
    try {
      await resetStoreData();
      pushToast('ApexFrontLabs demo data reset to fresh defaults.', 'success');
      setConfirmReset(false);
    } catch (err) {
      pushToast(normalizeError(err).message, 'error');
    } finally {
      setResetBusy(false);
    }
  };

  return (
    <div className="space-y-8">
      <SeoHead title="Admin Overview" noIndex />

      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-ink sm:text-3xl">Overview</h1>
          <p className="mt-1 text-sm text-ink-muted">
            Live storefront totals computed from your orders, licenses, leads, and catalog.
          </p>
        </div>

        {isDemoMode && (
          <button
            type="button"
            onClick={() => setConfirmReset(true)}
            className="inline-flex items-center gap-2 rounded-lg border border-red-200 dark:border-red-900/70 bg-surface px-3.5 py-2 text-xs font-semibold text-red-700 dark:text-red-400 transition-colors hover:bg-red-50 dark:hover:bg-red-950/30"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            Reset Store Data
          </button>
        )}
      </div>

      {/* KPI Grid */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { label: 'Revenue (USD)', value: formatCurrency(metrics.revenue), icon: DollarSign },
          { label: 'Templates Sold', value: String(metrics.soldCount), icon: ShoppingBag },
          { label: 'Active Buyers', value: String(metrics.uniqueBuyers), icon: Users },
          { label: 'Open Leads', value: String(metrics.openLeads), icon: Inbox },
        ].map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              className="rounded-xl border border-line bg-surface p-5 shadow-[var(--shadow-card)]"
            >
              <div className="flex items-center justify-between gap-3 text-xs font-medium text-ink-muted">
                <span>{card.label}</span>
                <Icon className="h-4 w-4 text-brand" aria-hidden="true" />
              </div>
              <p className="mt-2 font-display text-3xl font-bold text-ink tabular-nums">
                {card.value}
              </p>
            </div>
          );
        })}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* SVG Revenue Chart */}
        <section className="rounded-xl border border-line bg-surface p-6 shadow-[var(--shadow-card)] lg:col-span-7">
          <div className="mb-4 flex items-baseline justify-between gap-3">
            <div>
              <h2 className="font-display text-base font-semibold text-ink">
                7-Day Revenue (USD)
              </h2>
              <p className="text-xs text-ink-muted">Daily total from recorded orders</p>
            </div>
            <span className="font-mono text-xs text-ink-muted tabular-nums">
              Total {formatCurrency(metrics.revenue)}
            </span>
          </div>
          <RevenueSvgChart series={revenueSeries} />
        </section>

        {/* Recent Activity */}
        <section className="rounded-xl border border-line bg-surface p-6 shadow-[var(--shadow-card)] lg:col-span-5">
          <h2 className="font-display text-base font-semibold text-ink">Recent Activity</h2>
          {recentActivity.length === 0 ? (
            <div className="py-10 text-center">
              <p className="text-sm text-ink-muted">No activity recorded yet.</p>
              <Link
                to="/admin/templates"
                className="mt-3 inline-flex rounded-lg bg-brand px-3.5 py-2 text-xs font-semibold text-brand-ink hover:bg-brand-hover"
              >
                Add First Template
              </Link>
            </div>
          ) : (
            <ul className="mt-4 divide-y divide-line">
              {recentActivity.map((item) => (
                <li key={item.id} className="py-3">
                  <Link to={item.to} className="group block">
                    <div className="flex items-baseline justify-between gap-3">
                      <span className="truncate text-sm font-medium text-ink group-hover:text-brand">
                        {item.title}
                      </span>
                      <span className="shrink-0 text-[11px] text-ink-muted tabular-nums">
                        {formatDateTime(item.timestamp)}
                      </span>
                    </div>
                    <p className="mt-0.5 truncate text-xs text-ink-muted">{item.subtitle}</p>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <ConfirmDialog
        isOpen={confirmReset}
        onClose={() => setConfirmReset(false)}
        onConfirm={handleReset}
        destructive
        busy={resetBusy}
        title="Reset ApexFrontLabs Store Data?"
        message="This removes all templates, bundles, orders, licenses, leads, uploaded images, and .zip archives stored by ApexFrontLabs in this browser, and restores only the default Offer Strip and LAUNCH25 coupon. Other apps and unrelated browser data are not affected."
        confirmLabel="Reset Store Data"
      />
    </div>
  );
}
