import { AlertTriangle, X } from 'lucide-react';
import OfferStrip from './OfferStrip';
import Header from './Header';
import Footer from './Footer';
import { useStore } from '../context/StoreContext';

export default function StorefrontLayout({ children }) {
  const { storageWarning, dismissStorageWarning, isDemoMode } = useStore();

  return (
    <div className="flex min-h-screen flex-col bg-canvas text-ink">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded-lg focus:bg-brand focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-brand-ink"
      >
        Skip to main content
      </a>

      <OfferStrip />
      <Header />

      {storageWarning && (
        <div
          role="alert"
          className="border-b border-amber-200 dark:border-amber-900/60 bg-amber-50 dark:bg-amber-950/30 px-4 py-2.5 text-xs text-amber-900 dark:text-amber-200"
        >
          <div className="mx-auto flex max-w-7xl items-center justify-between gap-3">
            <span className="inline-flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
              {storageWarning}
            </span>
            <button
              type="button"
              onClick={dismissStorageWarning}
              className="rounded p-1 hover:bg-amber-200/50 dark:hover:bg-amber-800/40"
              aria-label="Dismiss storage warning"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      <main id="main-content" className="flex-1">
        {children}
      </main>

      {isDemoMode && (
        <div className="border-t border-line bg-surface-alt px-4 py-2 text-center text-xs text-ink-muted">
          Running in local Demo Mode — login, checkout, licenses, and route guards are client-side
          simulations stored in this browser and are not secure.
        </div>
      )}
      <Footer />
    </div>
  );
}
