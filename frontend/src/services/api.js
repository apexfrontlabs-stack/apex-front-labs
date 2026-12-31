import { demoAdapter } from './demoAdapter';
import { httpAdapter, setOnSignOut } from './httpAdapter';
import { ApiError } from './errors';
import { STORAGE_KEYS } from '../utils/constants';

const apiUrl = String(import.meta.env.VITE_API_URL ?? '').trim();

export const isApiMode = Boolean(apiUrl);
export const isDemoMode = !isApiMode;

const notSupported = (message) => {
  throw new ApiError(message, { code: 'NOT_SUPPORTED', status: 400 });
};

// Demo mode: the name is saved in this browser only
const demoProfile = {
  async updateProfile({ name }) {
    const session = JSON.parse(localStorage.getItem(STORAGE_KEYS.SESSION) || 'null');
    if (!session?.user) notSupported('Please sign in to continue.');
    const user = { ...session.user, name };
    const users = JSON.parse(localStorage.getItem(STORAGE_KEYS.USERS) || '[]');
    localStorage.setItem(STORAGE_KEYS.USERS, JSON.stringify(users.map((u) => (u.id === user.id ? user : u))));
    localStorage.setItem(STORAGE_KEYS.SESSION, JSON.stringify({ ...session, user }));
    return { user };
  },
  async changePassword() {
    notSupported('Demo mode does not store passwords.');
  },
};

// Live API: connect these once the backend endpoints exist
const httpProfile = {
  async updateProfile() {
    notSupported('Profile updates are not available yet.');
  },
  async changePassword() {
    notSupported('Password change is not available yet.');
  },
};

const baseAdapter = isApiMode ? httpAdapter : demoAdapter;

export const api = {
  ...baseAdapter,
  auth: { ...baseAdapter.auth, ...(isApiMode ? httpProfile : demoProfile) },
};
export { setOnSignOut };
export { ApiError, normalizeError } from './errors';