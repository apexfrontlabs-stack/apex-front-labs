import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, Copy, Download, KeyRound } from 'lucide-react';
import SeoHead from '../components/SeoHead';
import Breadcrumbs from '../components/Breadcrumbs';
import { EmptyState, ErrorState, LoadingState } from '../components/States';
import { useStore } from '../context/StoreContext';
import { useToast } from '../context/ToastContext';
import { formatDate } from '../utils/format';
import { normalizeError } from '../services/api';
import { isSafeHttpUrl } from '../utils/validation';

export default function DownloadsPage() {
  const { user, myLicenses, loading, error, refreshAll, getTemplateDownload } = useStore();
  const { pushToast } = useToast();
  const [copiedId, setCopiedId] = useState(null);
  const [downloadingId, setDownloadingId] = useState(null);

  const handleCopyKey = async (lic) => {
    try {
      await navigator.clipboard.writeText(lic.key);
      setCopiedId(lic.id);
      pushToast('License key copied.', 'success');
      window.setTimeout(() => setCopiedId(null), 1800);
    } catch {
      pushToast(`License key: ${lic.key}`, 'info');
    }
  };

  const handleDownload = async (lic) => {
    setDownloadingId(lic.id);
    try {
      const file = await getTemplateDownload(lic.id);
      if (!file?.url) {
        throw new Error('Download link unavailable.');
      }
      if (!file.url.startsWith('blob:') && !isSafeHttpUrl(file.url)) {
        throw new Error('Refused unsafe download URL.');
      }
      const a = document.createElement('a');
      a.href = file.url;
      a.download = file.filename || `${lic.productSlug || 'template'}.zip`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      if (file.revokeAfter) {
        window.setTimeout(() => URL.revokeObjectURL(file.url), 10000);
      }
      pushToast(`Downloading ${file.filename || 'template archive'}...`, 'success');
    } catch (err) {
      pushToast(normalizeError(err).message, 'error');
    } finally {
      setDownloadingId(null);
    }
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
      <SeoHead title="My Downloads" description="Access your purchased ApexFrontLabs licenses and source .zip archives." noIndex />
      <Breadcrumbs
        items={[{ label: 'Home', to: '/' }, { label: 'Account' }, { label: 'My Downloads' }]}
      />

      <nav aria-label="Account" className="mb-6 flex gap-6 border-b border-line text-sm font-semibold">
        <span aria-current="page" className="border-b-2 border-brand pb-3 text-ink">My Downloads</span>
        <Link to="/account/profile" className="pb-3 text-ink-muted hover:text-ink">Profile Settings</Link>
      </nav>

      <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-3xl font-bold text-ink">My Downloads Vault</h1>
          <p className="mt-1 text-sm text-ink-muted">
            Showing licenses and source archives assigned to{' '}
            <span className="font-medium text-ink">{user?.email}</span>.
          </p>
        </div>
        <span className="text-sm text-ink-muted tabular-nums">
          {myLicenses.length} {myLicenses.length === 1 ? 'license' : 'licenses'}
        </span>
      </div>

      <div className="mt-8">
        {loading ? (
          <LoadingState label="Loading your licenses..." />
        ) : error ? (
          <ErrorState message={error} onRetry={() => refreshAll()} />
        ) : myLicenses.length === 0 ? (
          <EmptyState
            icon={KeyRound}
            title="No downloads yet"
            description="When you purchase a template, unlock a free starter, or receive a manual license grant, your key and .zip download will appear here."
            actionLabel="Browse Templates"
            actionTo="/templates"
            showAdminShortcut
          />
        ) : (
          <div className="space-y-4">
            {myLicenses.map((lic) => (
              <div
                key={lic.id}
                className="flex flex-col gap-4 rounded-xl border border-line bg-surface p-5 shadow-[var(--shadow-card)] sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-ink-muted">
                    <span>{lic.licenseType === 'extended' ? 'Agency Extended' : 'Standard License'}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">v{lic.version || '1.0.0'}</span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">Issued {formatDate(lic.createdAt)}</span>
                  </div>

                  <h2 className="font-display text-lg font-semibold text-ink">
                    {lic.productSlug ? (
                      <Link to={`/templates/${lic.productSlug}`} className="hover:text-brand hover:underline underline-offset-4">
                        {lic.productName}
                      </Link>
                    ) : (
                      lic.productName
                    )}
                  </h2>

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <span className="text-xs text-ink-muted">License key:</span>
                    <code className="rounded border border-line bg-surface-alt px-2.5 py-1 font-mono text-xs font-semibold text-ink tabular-nums">
                      {lic.key}
                    </code>
                    <button
                      type="button"
                      onClick={() => handleCopyKey(lic)}
                      className="inline-flex items-center gap-1 rounded px-2 py-1 text-xs font-medium text-brand hover:bg-brand-soft"
                      aria-label={`Copy license key for ${lic.productName}`}
                    >
                      {copiedId === lic.id ? (
                        <>
                          <Check className="h-3.5 w-3.5" aria-hidden="true" />
                          Copied
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                          Copy
                        </>
                      )}
                    </button>
                  </div>
                </div>

                <div className="shrink-0 sm:max-w-xs sm:text-right">
                  <button
                    type="button"
                    onClick={() => handleDownload(lic)}
                    disabled={downloadingId === lic.id}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-brand px-4 py-2.5 text-sm font-semibold text-brand-ink transition-colors hover:bg-brand-hover disabled:opacity-60 sm:w-auto"
                  >
                    <Download className="h-4 w-4" aria-hidden="true" />
                    {downloadingId === lic.id ? 'Preparing...' : 'Download .ZIP'}
                  </button>
                  <p className="mt-2 break-words text-xs leading-relaxed text-ink-muted">
                    Licensed strictly to {lic.buyerEmail} under key{' '}
                    <span className="font-mono">{lic.key}</span> for development use only.
                    Redistribution or resale is prohibited.
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}