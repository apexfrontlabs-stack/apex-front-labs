import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  Eye,
  EyeOff,
  Lock,
  Mail,
  ShieldCheck,
  User,
  UserPlus,
} from 'lucide-react';
import SeoHead from '../components/SeoHead';
import BrandLogo from '../components/BrandLogo';
import { useStore } from '../context/StoreContext';
import { useToast } from '../context/ToastContext';
import { normalizeError } from '../services/api';

function safeReturnTo(raw) {
  const val = String(raw ?? '').trim();
  if (val.startsWith('/') && !val.startsWith('//')) return val;
  return '';
}

export default function RegisterPage() {
  const { register, isDemoMode } = useStore();
  const { pushToast } = useToast();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const returnTo = safeReturnTo(searchParams.get('returnTo'));

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [errMsg, setErrMsg] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});

  const handleSubmit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setErrMsg('');
    setFieldErrors({});

    try {
      const createdUser = await register({ name, email, password });
      pushToast(
        `Account created for ${createdUser.email}! Check your inbox to verify your email.`,
        'success'
      );
      navigate(returnTo || '/account/downloads', { replace: true });
    } catch (err) {
      const normalized = normalizeError(err);
      setErrMsg(normalized.message);
      if (normalized.fieldErrors) {
        setFieldErrors(normalized.fieldErrors);
      }
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="relative flex min-h-[calc(100vh-4rem)] flex-col justify-center px-4 py-12 sm:px-6 lg:px-8">
      <SeoHead
        title="Create Account"
        description="Create an ApexFrontLabs buyer account to access and manage your licensed templates."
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
                <ShieldCheck className="h-3 w-3 text-brand" aria-hidden="true" />
                Buyer Vault
              </span>
            </div>

            <h1 className="mt-6 font-display text-2xl font-bold tracking-tight text-ink">
              Create your account
            </h1>
            <p className="mt-1.5 text-sm leading-relaxed text-ink-muted">
              Use the same email you used at checkout to automatically link your purchased
              templates after verification.
            </p>

            {isDemoMode && (
              <div className="mt-4 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-200">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <p>
                  <strong>Demo mode:</strong> Account registration requires the live API server.
                </p>
              </div>
            )}

            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              {/* Full Name */}
              <div>
                <label htmlFor="reg-name" className="block text-xs font-semibold text-ink">
                  Full name
                </label>
                <div className="relative mt-1.5">
                  <User
                    className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted"
                    aria-hidden="true"
                  />
                  <input
                    id="reg-name"
                    type="text"
                    autoComplete="name"
                    required
                    minLength={2}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Ali Raza"
                    className="h-11 w-full rounded-xl border border-line bg-canvas pl-10 pr-3.5 text-sm text-ink transition-colors placeholder:text-ink-muted/60 focus:border-brand focus:outline-none"
                  />
                </div>
                {fieldErrors.name && (
                  <p className="mt-1 text-xs text-red-600 dark:text-red-400">{fieldErrors.name}</p>
                )}
              </div>

              {/* Email */}
              <div>
                <label htmlFor="reg-email" className="block text-xs font-semibold text-ink">
                  Email address
                </label>
                <div className="relative mt-1.5">
                  <Mail
                    className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted"
                    aria-hidden="true"
                  />
                  <input
                    id="reg-email"
                    type="email"
                    autoComplete="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@company.com"
                    className="h-11 w-full rounded-xl border border-line bg-canvas pl-10 pr-3.5 text-sm text-ink transition-colors placeholder:text-ink-muted/60 focus:border-brand focus:outline-none"
                  />
                </div>
                {fieldErrors.email && (
                  <p className="mt-1 text-xs text-red-600 dark:text-red-400">
                    {fieldErrors.email}
                  </p>
                )}
              </div>

              {/* Password */}
              <div>
                <label htmlFor="reg-password" className="block text-xs font-semibold text-ink">
                  Password
                </label>
                <div className="relative mt-1.5">
                  <Lock
                    className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted"
                    aria-hidden="true"
                  />
                  <input
                    id="reg-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    required
                    minLength={8}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Minimum 8 characters"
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
                {fieldErrors.password && (
                  <p className="mt-1 text-xs text-red-600 dark:text-red-400">
                    {fieldErrors.password}
                  </p>
                )}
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
                <UserPlus className="h-4 w-4" aria-hidden="true" />
                {busy ? 'Creating account...' : 'Create Buyer Account'}
              </button>
            </form>

            <div className="mt-6 border-t border-line pt-5 text-center text-xs text-ink-muted">
              Already have an account?{' '}
              <Link
                to={returnTo ? `/login?returnTo=${encodeURIComponent(returnTo)}` : '/login'}
                className="font-semibold text-brand transition-colors hover:underline"
              >
                Sign in
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
