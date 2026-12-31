import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  Lock,
  LogIn,
  Mail,
  Shield,
  User,
} from 'lucide-react';
import SeoHead from '../components/SeoHead';
import BrandLogo from '../components/BrandLogo';
import { useStore } from '../context/StoreContext';
import { useToast } from '../context/ToastContext';
import { DEMO_ACCOUNTS } from '../utils/constants';
import { normalizeError } from '../services/api';

function safeReturnTo(raw) {
  const val = String(raw ?? '').trim();
  if (val.startsWith('/') && !val.startsWith('//')) return val;
  return '';
}

export default function LoginPage() {
  const { login, isDemoMode, user } = useStore();
  const { pushToast } = useToast();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const returnTo = safeReturnTo(searchParams.get('returnTo'));
  const verifiedStatus = searchParams.get('verified');

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [errMsg, setErrMsg] = useState('');

  const completeLogin = async (payload) => {
    setBusy(true);
    setErrMsg('');
    try {
      const signedInUser = await login(payload);
      pushToast(`Welcome back, ${signedInUser.name || signedInUser.email}!`, 'success');
      if (returnTo) {
        navigate(returnTo, { replace: true });
      } else if (signedInUser.role === 'ADMIN') {
        navigate('/admin', { replace: true });
      } else {
        navigate('/account/downloads', { replace: true });
      }
    } catch (err) {
      setErrMsg(normalizeError(err).message);
    } finally {
      setBusy(false);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    completeLogin({ email, password });
  };
  return (
    <div className="relative flex min-h-[calc(100vh-4rem)] flex-col justify-center px-4 py-12 sm:px-6 lg:px-8">
      <SeoHead
        title="Sign In"
        description="Sign in to access your ApexFrontLabs downloads vault or admin dashboard."
        noIndex
      />

      <div className="mx-auto w-full max-w-md">
        <div className="overflow-hidden rounded-2xl border border-line bg-surface shadow-[var(--shadow-card)]">
          <div className="h-1.5 w-full bg-gradient-to-r from-brand via-brand-hover to-brand" />

          <div className="p-6 sm:p-8">
            <div className="flex items-center justify-between">
              <Link to="/" className="inline-block">
                <BrandLogo />
              </Link>
              <span className="inline-flex items-center gap-1 rounded-full border border-line bg-surface-alt px-2.5 py-1 text-[11px] font-medium text-ink-muted">
                <Shield className="h-3 w-3 text-brand" aria-hidden="true" />
                Vault Access
              </span>
            </div>

            <h1 className="mt-6 font-display text-2xl font-bold tracking-tight text-ink">
              Welcome back
            </h1>
            <p className="mt-1.5 text-sm leading-relaxed text-ink-muted">
              {returnTo
                ? 'Sign in to continue to your requested page.'
                : 'Sign in to access your licensed templates, .zip source archives, and invoices.'}
            </p>

            {verifiedStatus === 'true' && (
              <div
                role="status"
                className="mt-4 flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-900 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-200"
              >
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                <p>
                  <strong>Email verified!</strong> Any templates purchased with this email have
                  been linked to your vault. Sign in below.
                </p>
              </div>
            )}

            {verifiedStatus === 'false' && (
              <div
                role="alert"
                className="mt-4 flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <p>Verification link is invalid or expired. Please sign in to request a new one.</p>
              </div>
            )}

            {user && (
              <div className="mt-4 rounded-xl border border-line bg-surface-alt px-3.5 py-2.5 text-xs text-ink-muted">
                Currently signed in as <span className="font-semibold text-ink">{user.email}</span> (
                {user.role}).
              </div>
            )}

            {isDemoMode && (
              <div className="mt-5 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-200">
                <div className="flex items-start gap-2">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  <p>
                    <strong>Demo mode:</strong> Quick-login with local browser simulation.
                  </p>
                </div>
                <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => completeLogin({ demoRole: 'ADMIN' })}
                    className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-amber-300 bg-surface px-3 py-2 text-xs font-semibold text-ink transition-colors hover:bg-surface-alt disabled:opacity-50 dark:border-amber-700"
                  >
                    <Shield className="h-3.5 w-3.5 text-brand" aria-hidden="true" />
                    Demo Admin
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => completeLogin({ demoRole: 'BUYER' })}
                    className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-amber-300 bg-surface px-3 py-2 text-xs font-semibold text-ink transition-colors hover:bg-surface-alt disabled:opacity-50 dark:border-amber-700"
                  >
                    <User className="h-3.5 w-3.5 text-brand" aria-hidden="true" />
                    Demo Buyer
                  </button>
                </div>
                <p className="mt-2 font-mono text-[11px] opacity-80">
                  {DEMO_ACCOUNTS.admin.email} · {DEMO_ACCOUNTS.buyer.email}
                </p>
              </div>
            )}

            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              <div>
                <label htmlFor="login-email" className="block text-xs font-semibold text-ink">
                  Email address
                </label>
                <div className="relative mt-1.5">
                  <Mail
                    className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted"
                    aria-hidden="true"
                  />
                  <input
                    id="login-email"
                    type="email"
                    autoComplete="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@company.com"
                    className="h-11 w-full rounded-xl border border-line bg-canvas pl-10 pr-3.5 text-sm text-ink transition-colors placeholder:text-ink-muted/60 focus:border-brand focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="login-password" className="block text-xs font-semibold text-ink">
                  Password
                </label>
                <div className="relative mt-1.5">
                  <Lock
                    className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted"
                    aria-hidden="true"
                  />
                  <input
                    id="login-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={isDemoMode ? 'Any password in demo mode' : 'Enter your password'}
                    className="h-11 w-full rounded-xl border border-line bg-canvas pl-10 pr-10 text-sm text-ink transition-colors placeholder:text-ink-muted/60 focus:border-brand focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-ink-muted transition-colors hover:text-ink"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              {errMsg && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{errMsg}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={busy}
                className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-brand px-4 text-sm font-semibold text-brand-ink shadow-sm transition-all hover:bg-brand-hover disabled:opacity-60"
              >
                <LogIn className="h-4 w-4" aria-hidden="true" />
                {busy ? 'Signing in...' : 'Sign In to Vault'}
              </button>
            </form>

            <div className="mt-6 border-t border-line pt-5 text-center text-xs text-ink-muted">
              Purchased a template or need a buyer account?{' '}
              <Link
                to={returnTo ? `/register?returnTo=${encodeURIComponent(returnTo)}` : '/register'}
                className="font-semibold text-brand transition-colors hover:underline"
              >
                Create an account
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
