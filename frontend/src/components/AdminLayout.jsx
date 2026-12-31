import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import {
  ArrowLeft,
  Inbox,
  LayoutDashboard,
  Layers,
  Megaphone,
  Menu,
  Moon,
  Package,
  Receipt,
  Sun,
  Tag,
  X,
  LogOut,
  AlertTriangle,
} from 'lucide-react';
import BrandLogo from './BrandLogo';
import { useTheme } from '../context/ThemeContext';
import { useStore } from '../context/StoreContext';
import { useToast } from '../context/ToastContext';

const ADMIN_NAV = [
  { label: 'Overview', to: '/admin', icon: LayoutDashboard, end: true },
  { label: 'Offer Strip', to: '/admin/offer-banner', icon: Megaphone },
  { label: 'Templates', to: '/admin/templates', icon: Layers },
  { label: 'Bundles', to: '/admin/bundles', icon: Package },
  { label: 'Orders & Licenses', to: '/admin/orders', icon: Receipt },
  { label: 'Service Leads', to: '/admin/leads', icon: Inbox },
  { label: 'Coupons', to: '/admin/coupons', icon: Tag },
];

export default function AdminLayout() {
  const { isDark, toggleTheme } = useTheme();
  const { user, logout, isDemoMode, storageWarning, dismissStorageWarning } = useStore();
  const { pushToast } = useToast();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const location = useLocation();

  useEffect(() => {
    setSidebarOpen(false);
  }, [location.pathname]);

  const handleLogout = async () => {
    await logout();
    pushToast('Signed out of Admin Panel.', 'info');
  };

  const renderNavLinks = () => (
    <nav aria-label="Admin navigation" className="flex flex-1 flex-col gap-1 px-3 py-4">
      {ADMIN_NAV.map((item) => {
        const Icon = item.icon;
        return (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            className={({ isActive }) =>
              `flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors whitespace-nowrap ${
                isActive
                  ? 'bg-brand-soft text-brand-soft-ink'
                  : 'text-ink-muted hover:bg-surface-alt hover:text-ink'
              }`
            }
          >
            <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{item.label}</span>
          </NavLink>
        );
      })}

      <div className="my-3 border-t border-line" />

      <Link
        to="/"
        className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium text-ink-muted transition-colors hover:bg-surface-alt hover:text-ink"
      >
        <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span>Back to Storefront</span>
      </Link>
    </nav>
  );

  return (
    <div className="flex min-h-screen bg-canvas text-ink">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 flex-col border-r border-line bg-surface lg:flex">
        <div className="flex h-16 items-center border-b border-line px-5">
          <Link to="/admin" aria-label="ApexFrontLabs Admin">
            <BrandLogo />
          </Link>
        </div>
        {renderNavLinks()}
        <div className="border-t border-line p-4">
          <p className="truncate text-xs font-medium text-ink">{user?.name || 'Administrator'}</p>
          <p className="truncate text-xs text-ink-muted">{user?.email}</p>
          <button
            type="button"
            onClick={handleLogout}
            className="mt-3 flex w-full items-center justify-center gap-2 rounded-lg border border-line bg-surface-alt px-3 py-1.5 text-xs font-medium text-ink transition-colors hover:border-brand"
          >
            <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Mobile Sidebar Overlay */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-950/60"
            onClick={() => setSidebarOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 flex w-64 flex-col border-r border-line bg-surface shadow-2xl">
            <div className="flex h-16 items-center justify-between border-b border-line px-5">
              <BrandLogo />
              <button
                type="button"
                onClick={() => setSidebarOpen(false)}
                className="rounded-lg p-1.5 text-ink-muted hover:bg-surface-alt hover:text-ink"
                aria-label="Close sidebar"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            {renderNavLinks()}
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-line bg-surface/90 px-4 backdrop-blur-md sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-line bg-surface text-ink lg:hidden"
              aria-label="Open admin menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <span className="font-display text-sm font-semibold text-ink sm:text-base">
              Admin Dashboard
            </span>
            {isDemoMode && (
              <span className="hidden text-xs text-amber-700 dark:text-amber-300 sm:inline">
                Demo mode (local browser storage)
              </span>
            )}
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={toggleTheme}
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-line bg-surface text-ink-muted transition-colors hover:bg-surface-alt hover:text-ink"
              aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
            >
              {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
            <Link
              to="/"
              className="hidden rounded-lg border border-line bg-surface px-3 py-1.5 text-xs font-medium text-ink transition-colors hover:bg-surface-alt sm:inline-flex whitespace-nowrap"
            >
              View Storefront
            </Link>
          </div>
        </header>

        {storageWarning && (
          <div
            role="alert"
            className="flex items-center justify-between gap-3 border-b border-amber-200 dark:border-amber-900/60 bg-amber-50 dark:bg-amber-950/30 px-4 py-2 text-xs text-amber-900 dark:text-amber-200 sm:px-6 lg:px-8"
          >
            <span className="inline-flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
              {storageWarning}
            </span>
            <button
              type="button"
              onClick={dismissStorageWarning}
              className="rounded p-1 hover:bg-amber-200/40"
              aria-label="Dismiss warning"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        <main className="flex-1 p-4 sm:p-6 lg:p-8">
          <div className="mx-auto max-w-6xl">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}
