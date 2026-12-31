import { ApiError } from './errors';

const rawBase = String(import.meta.env.VITE_API_URL ?? '').trim();
const API_BASE = rawBase.replace(/\/+$/, '');

// Access token lives strictly in memory — never persisted in localStorage or sessionStorage.
let accessToken = null;
let refreshPromise = null;
let onSignOutCallback = null;

export function setOnSignOut(fn) {
  onSignOutCallback = fn;
}

export function getAccessToken() {
  return accessToken;
}

export function setAccessToken(token) {
  accessToken = token || null;
}

async function parseResponseBody(res) {
  const contentType = res.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    try {
      return await res.json();
    } catch {
      return null;
    }
  }
  try {
    return await res.text();
  } catch {
    return null;
  }
}

function buildError(res, body) {
  const message =
    (body && typeof body === 'object' && (body.error?.message || body.message)) ||
    `Request failed with status ${res.status}.`;
  const code =
    (body && typeof body === 'object' && (body.error?.code || body.code)) ||
    `HTTP_${res.status}`;
  const fieldErrors =
    body && typeof body === 'object' ? body.error?.fieldErrors || body.fieldErrors || null : null;
  return new ApiError(message, { code, status: res.status, fieldErrors });
}

async function runRefresh() {
  if (!refreshPromise) {
    refreshPromise = (async () => {
      const res = await fetch(`${API_BASE}/auth/refresh`, {
        method: 'POST',
        credentials: 'include',
        headers: {
          Accept: 'application/json',
          'X-Requested-With': 'XMLHttpRequest',
        },
      });
      if (!res.ok) {
        accessToken = null;
        throw new ApiError('Session expired. Please sign in again.', {
          code: 'UNAUTHORIZED',
          status: 401,
        });
      }
      const data = await parseResponseBody(res);
      if (!data?.accessToken) {
        accessToken = null;
        throw new ApiError('Invalid refresh response from server.', {
          code: 'UNAUTHORIZED',
          status: 401,
        });
      }
      accessToken = data.accessToken;
      return data;
    })().finally(() => {
      refreshPromise = null;
    });
  }
  return refreshPromise;
}

async function request(path, options = {}, { retryOn401 = true, isAuthEndpoint = false } = {}) {
  const url = `${API_BASE}${path.startsWith('/') ? path : `/${path}`}`;
  const headers = {
    Accept: 'application/json',
    'X-Requested-With': 'XMLHttpRequest',
    ...(options.headers || {}),
  };

  if (!(options.body instanceof FormData) && options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  if (accessToken) {
    headers.Authorization = `Bearer ${accessToken}`;
  }

  let res;
  try {
    res = await fetch(url, {
      ...options,
      credentials: 'include',
      headers,
      body:
        options.body instanceof FormData
          ? options.body
          : options.body !== undefined
            ? JSON.stringify(options.body)
            : undefined,
    });
  } catch {
    throw new ApiError(
      'Unable to reach the ApexFrontLabs API server. Check your connection and try again.',
      { code: 'NETWORK_ERROR', status: 0 }
    );
  }

  if (res.status === 401 && retryOn401 && !isAuthEndpoint) {
    try {
      await runRefresh();
      return request(path, options, { retryOn401: false, isAuthEndpoint });
    } catch (refreshErr) {
      accessToken = null;
      if (typeof onSignOutCallback === 'function') {
        onSignOutCallback();
      }
      throw refreshErr;
    }
  }

  const body = await parseResponseBody(res);
  if (!res.ok) {
    throw buildError(res, body);
  }
  return body;
}

export const httpAdapter = {
  mode: 'api',

  getStorageWarning() {
    return null;
  },

  clearStorageWarning() { },

  async resetStoreData() {
    throw new ApiError('Store data reset is only available in demo mode.', {
      code: 'NOT_SUPPORTED',
      status: 400,
    });
  },

  auth: {
    async login({ email, password }) {
      const data = await request(
        '/auth/login',
        { method: 'POST', body: { email, password } },
        { isAuthEndpoint: true }
      );
      if (data?.accessToken) {
        setAccessToken(data.accessToken);
      }
      return data;
    },

    async register({ name, email, password }) {
      const data = await request(
        '/auth/register',
        { method: 'POST', body: { name, email, password } },
        { isAuthEndpoint: true }
      );
      if (data?.accessToken) {
        setAccessToken(data.accessToken);
      }
      return data;
    },


    async refresh() {
      return runRefresh();
    },

    async logout() {
      try {
        await request('/auth/logout', { method: 'POST' }, { isAuthEndpoint: true });
      } finally {
        setAccessToken(null);
      }
      return { ok: true };
    },

    async me() {
      return request('/auth/me', { method: 'GET' });
    },
  },

  offerStrip: {
    async get() {
      return request('/offer-strip', { method: 'GET' });
    },

    async update(payload) {
      return request('/admin/offer-strip', { method: 'PUT', body: payload });
    },
  },

  templates: {
    async list({ includeDrafts = false } = {}) {
      const qs = includeDrafts ? '?includeDrafts=true' : '';
      const data = await request(`/templates${qs}`, { method: 'GET' });
      return Array.isArray(data) ? data : data?.items || [];
    },

    async getBySlug(slug, { includeDrafts = false } = {}) {
      const qs = includeDrafts ? '?includeDrafts=true' : '';
      return request(`/templates/${encodeURIComponent(slug)}${qs}`, { method: 'GET' });
    },

    async create(payload) {
      return request('/admin/templates', { method: 'POST', body: payload });
    },

    async update(id, payload) {
      return request(`/admin/templates/${encodeURIComponent(id)}`, {
        method: 'PUT',
        body: payload,
      });
    },

    async remove(id) {
      return request(`/admin/templates/${encodeURIComponent(id)}`, { method: 'DELETE' });
    },
  },

  bundles: {
    async list({ includeInactive = false } = {}) {
      const qs = includeInactive ? '?includeInactive=true' : '';
      const data = await request(`/bundles${qs}`, { method: 'GET' });
      return Array.isArray(data) ? data : data?.items || [];
    },

    async create(payload) {
      return request('/admin/bundles', { method: 'POST', body: payload });
    },

    async update(id, payload) {
      return request(`/admin/bundles/${encodeURIComponent(id)}`, {
        method: 'PUT',
        body: payload,
      });
    },

    async remove(id) {
      return request(`/admin/bundles/${encodeURIComponent(id)}`, { method: 'DELETE' });
    },
  },

  coupons: {
    async list() {
      const data = await request('/admin/coupons', { method: 'GET' });
      return Array.isArray(data) ? data : data?.items || [];
    },

    async validate({ code, subtotal }) {
      return request('/coupons/validate', { method: 'POST', body: { code, subtotal } });
    },

    async create(payload) {
      return request('/admin/coupons', { method: 'POST', body: payload });
    },

    async update(id, payload) {
      return request(`/admin/coupons/${encodeURIComponent(id)}`, {
        method: 'PUT',
        body: payload,
      });
    },

    async remove(id) {
      return request(`/admin/coupons/${encodeURIComponent(id)}`, { method: 'DELETE' });
    },
  },

  orders: {
    async list() {
      const data = await request('/admin/orders', { method: 'GET' });
      return Array.isArray(data) ? data : data?.items || [];
    },

    async grantManual(payload) {
      return request('/admin/orders/manual-grant', { method: 'POST', body: payload });
    },
  },

  licenses: {
    async listMine() {
      const data = await request('/account/licenses', { method: 'GET' });
      return Array.isArray(data) ? data : data?.items || [];
    },

    async listAll() {
      const data = await request('/admin/licenses', { method: 'GET' });
      return Array.isArray(data) ? data : data?.items || [];
    },
  },

  checkout: {
    async createSession(payload) {
      // Server computes price, validates coupon, and returns provider checkoutUrl.
      return request('/checkout/sessions', { method: 'POST', body: payload });
    },

    async completeDemo() {
      throw new ApiError('Simulated checkout is disabled when connected to the live API.', {
        code: 'DEMO_DISABLED',
        status: 400,
      });
    },
  },

  leads: {
    async list() {
      const data = await request('/admin/leads', { method: 'GET' });
      return Array.isArray(data) ? data : data?.items || [];
    },

    async create(payload) {
      return request('/leads', { method: 'POST', body: payload });
    },

    async updateStatus(id, status) {
      return request(`/admin/leads/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        body: { status },
      });
    },

    async remove(id) {
      return request(`/admin/leads/${encodeURIComponent(id)}`, { method: 'DELETE' });
    },
  },

  uploads: {
    async uploadImage(file) {
      const formData = new FormData();
      formData.append('file', file);
      return request('/admin/uploads/image', { method: 'POST', body: formData });
    },

    async uploadZip(file) {
      const formData = new FormData();
      formData.append('file', file);
      return request('/admin/uploads/zip', { method: 'POST', body: formData });
    },
  },

  downloads: {
    async getTemplateDownload(licenseId) {
      return request(`/downloads/${encodeURIComponent(licenseId)}`, { method: 'GET' });
    },
  },
};
