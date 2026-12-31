import { useEffect, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { Menu, Moon, Sun, X, Download, Shield, LogOut, User } from 'lucide-react';
import BrandLogo from './BrandLogo';
import { useTheme } from '../context/ThemeContext';
import { useStore } from '../context/StoreContext';
import { useToast } from '../context/ToastContext';

const NAV_LINKS = [
  { label: 'Templates', to: '/templates' },
  { label: 'Bundles', to: '/bundles' },
  { label: 'Backend Services', to: '/services' },
  { label: 'Free Starters', to: '/templates?feature=free' },
];

export default function Header() {
  const { isDark, toggleTheme } = useTheme();
  const { user, isAdmin, logout } = useStore();
  const { pushToast } = useToast();
  const [mobileOpen, setMobileOpen] = useState(false);
  const location = useLocation();

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname, location.search]);

  const handleLogout = async () => {
    await logout();
    pushToast('You have been signed out.', 'info');
  };

  const isFreeActive =
    location.pathname === '/templates' &&
    new URLSearchParams(location.search).get('feature') === 'free';

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-surface/85 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <Link to="/" aria-label="ApexFrontLabs Home" className="shrink-0">
          <BrandLogo />
        </Link>

        {/* Desktop navigation */}
        <nav aria-label="Primary" className="hidden lg:flex items-center gap-6">
          {NAV_LINKS.map((item) => {
            const isFreeItem = item.label === 'Free Starters';
            return (
              <NavLink
                key={item.label}
                to={item.to}
                className={({ isActive }) => {
                  const active = isFreeItem
                    ? isFreeActive
                    : item.to === '/templates'
                      ? isActive && !isFreeActive
                      : isActive;
                  return `text-sm font-medium transition-colors whitespace-nowrap shrink-0 underline-offset-8 ${
                    active
                      ? 'text-ink underline decoration-brand decoration-2'
                      : 'text-ink-muted hover:text-ink'
                  }`;
                }}
              >
                {item.label}
              </NavLink>
            );
          })}
        </nav>

        {/* Desktop actions */}
        <div className="hidden lg:flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={toggleTheme}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-line bg-surface text-ink-muted transition-colors hover:bg-surface-alt hover:text-ink shrink-0"
            aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
            title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
          >
            {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>

          <Link
            to="/account/downloads"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-line bg-surface px-3 text-sm font-medium text-ink transition-colors hover:bg-surface-alt whitespace-nowrap shrink-0"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            My Downloads
          </Link>

          {user && (
            <Link
              to="/account/profile"
              className="inline-flex h-9 items-center gap-1.5 px-2 text-sm font-medium text-ink-muted hover:text-ink whitespace-nowrap shrink-0"
            >
              <User className="h-3.5 w-3.5" aria-hidden="true" />
              Profile
            </Link>
          )}

          {isAdmin ? (
            <Link
              to="/admin"
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-brand px-3.5 text-sm font-medium text-brand-ink transition-colors hover:bg-brand-hover whitespace-nowrap shrink-0"
            >
              <Shield className="h-3.5 w-3.5" aria-hidden="true" />
              Admin Panel
            </Link>
          ) : user ? (
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-surface-alt px-3.5 text-sm font-medium text-ink transition-colors hover:opacity-90 whitespace-nowrap shrink-0"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              Sign Out
            </button>
          ) : (
            <Link
              to="/login"
              className="inline-flex h-9 items-center justify-center rounded-lg bg-brand px-4 text-sm font-medium text-brand-ink transition-colors hover:bg-brand-hover whitespace-nowrap shrink-0"
            >
              Sign In
            </Link>
          )}
        </div>

        {/* Mobile controls */}
        <div className="flex items-center gap-2 lg:hidden shrink-0">
          <button
            type="button"
            onClick={toggleTheme}
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-line bg-surface text-ink-muted hover:text-ink"
            aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
          >
            {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
          <button
            type="button"
            onClick={() => setMobileOpen((o) => !o)}
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-line bg-surface text-ink hover:bg-surface-alt"
            aria-expanded={mobileOpen}
            aria-controls="mobile-nav-panel"
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile menu panel */}
      {mobileOpen && (
        <div id="mobile-nav-panel" className="border-t border-line bg-surface px-4 py-4 lg:hidden">
          <nav aria-label="Mobile" className="flex flex-col gap-1">
            {NAV_LINKS.map((item) => (
              <Link
                key={item.label}
                to={item.to}
                className="rounded-lg px-3 py-2.5 text-sm font-medium text-ink transition-colors hover:bg-surface-alt"
              >
                {item.label}
              </Link>
            ))}
            <div className="my-2 border-t border-line" />
            <Link
              to="/account/downloads"
              className="flex items-center gap-2 rounded-lg px-3 py-2.5 text-sm font-medium text-ink hover:bg-surface-alt"
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              My Downloads
            </Link>
            {user && (
              <Link
                to="/account/profile"
                className="flex items-center gap-2 rounded-lg px-3 py-2.5 text-sm font-medium text-ink hover:bg-surface-alt"
              >
                <User className="h-4 w-4" aria-hidden="true" />
                Profile
              </Link>
            )}
            {isAdmin ? (
              <Link
                to="/admin"
                className="mt-1 flex items-center justify-center gap-2 rounded-lg bg-brand px-4 py-2.5 text-sm font-medium text-brand-ink"
              >
                <Shield className="h-4 w-4" aria-hidden="true" />
                Admin Panel
              </Link>
            ) : user ? (
              <button
                type="button"
                onClick={handleLogout}
                className="mt-1 flex items-center justify-center gap-2 rounded-lg border border-line px-4 py-2.5 text-sm font-medium text-ink hover:bg-surface-alt"
              >
                <LogOut className="h-4 w-4" aria-hidden="true" />
                Sign Out ({user.email})
              </button>
            ) : (
              <Link
                to="/login"
                className="mt-1 flex items-center justify-center rounded-lg bg-brand px-4 py-2.5 text-sm font-medium text-brand-ink"
              >
                Sign In
              </Link>
            )}
          </nav>
        </div>
      )}
    </header>
  );
}