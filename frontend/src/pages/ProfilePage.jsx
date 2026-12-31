import { useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import SeoHead from '../components/SeoHead';
import { LoadingState } from '../components/States';
import { useStore } from '../context/StoreContext';
import { normalizeError } from '../services/api';

// Apne "My Downloads" route se match karein
const DOWNLOADS_PATH = '/account/downloads';
const INPUT =
  'mt-1 h-10 w-full rounded-lg border border-line bg-canvas px-3 text-sm text-ink focus:border-brand focus:outline-none';

function ProfileForm({ user }) {
  const store = useStore();
  const [name, setName] = useState(user.name || '');
  const [currentPassword, setCurrent] = useState('');
  const [newPassword, setNew] = useState('');
  const [busy, setBusy] = useState(false);
  const [notes, setNotes] = useState([]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setBusy(true);
    const results = [];
    const run = async (label, method, payload) => {
      if (typeof store[method] !== 'function') {
        results.push({ ok: false, text: `${label} was not saved: this feature is not available yet.` });
        return false;
      }
      try {
        await store[method](payload);
        results.push({ ok: true, text: `${label} updated.` });
        return true;
      } catch (err) {
        results.push({ ok: false, text: `${label} was not saved: ${normalizeError(err).message}` });
        return false;
      }
    };
    if (name.trim() && name.trim() !== user.name) {
      await run('Name', 'updateProfile', { name: name.trim() });
    }
    if (newPassword) {
      if (await run('Password', 'changePassword', { currentPassword, newPassword })) {
        setCurrent('');
        setNew('');
      }
    }
    setNotes(results.length ? results : [{ ok: false, text: 'No changes to save.' }]);
    setBusy(false);
  };

  return (
    <form onSubmit={handleSubmit} className="mt-6 space-y-4 rounded-xl border border-line bg-surface p-6">
      <label className="block text-xs font-medium text-ink-muted">
        Display name
        <input required value={name} onChange={(e) => setName(e.target.value)} className={INPUT} />
      </label>
      <label className="block text-xs font-medium text-ink-muted">
        Current password
        <input type="password" autoComplete="current-password" required={Boolean(newPassword)} value={currentPassword} onChange={(e) => setCurrent(e.target.value)} className={INPUT} />
      </label>
      <label className="block text-xs font-medium text-ink-muted">
        New password (min 8 characters)
        <input type="password" autoComplete="new-password" minLength={8} value={newPassword} onChange={(e) => setNew(e.target.value)} className={INPUT} />
      </label>
      {notes.map((n) => (
        <p key={n.text} role="status" className={`text-sm ${n.ok ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'}`}>
          {n.text}
        </p>
      ))}
      <button type="submit" disabled={busy} className="rounded-lg bg-brand px-5 py-2.5 text-sm font-semibold text-brand-ink hover:bg-brand-hover disabled:opacity-60">
        {busy ? 'Saving...' : 'Save Changes'}
      </button>
    </form>
  );
}

export default function ProfilePage() {
  const { user, loading } = useStore();
  if (loading) return <LoadingState label="Loading profile..." />;
  if (!user) return <Navigate to="/login?returnTo=%2Faccount%2Fprofile" replace />;

  return (
    <div className="mx-auto max-w-2xl px-4 py-10 sm:px-6">
      <SeoHead title="Profile Settings" noIndex />
      <nav className="flex gap-6 border-b border-line text-sm font-semibold">
        <Link to={DOWNLOADS_PATH} className="pb-3 text-ink-muted hover:text-ink">My Downloads</Link>
        <span aria-current="page" className="border-b-2 border-brand pb-3 text-ink">Profile Settings</span>
      </nav>

      <div className="mt-6 rounded-xl border border-line bg-surface p-6">
        <h1 className="font-display text-2xl font-bold text-ink">{user.name}</h1>
        <p className="mt-1 text-sm text-ink-muted">{user.email}</p>
        <div className="mt-3 flex gap-2 text-xs font-semibold">
          <span className="rounded-full bg-brand-soft px-3 py-1 font-mono text-brand">{user.role}</span>
          <span className="rounded-full border border-line px-3 py-1 text-ink-muted">
            {user.emailVerified ? 'Email verified' : 'Email not verified'}
          </span>
        </div>
      </div>

      <ProfileForm key={user.email} user={user} />
    </div>
  );
}