const TOKEN_KEY = 'perch_token';

export const API_BASE = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '');
export const PUBLIC_APP_URL = (import.meta.env.VITE_PUBLIC_APP_URL || '').replace(/\/$/, '');

export function getPublicUrl(path) {
  const normalized = path.startsWith('/') ? path : `/${path}`;
  if (PUBLIC_APP_URL) {
    return `${PUBLIC_APP_URL}${normalized}`;
  }
  if (window.location.protocol === 'file:') {
    return `#${normalized}`;
  }
  return `${window.location.origin}${normalized}`;
}

export function resolveAssetUrl(url) {
  if (!url) return url;
  if (url.startsWith('/uploads/') && API_BASE) {
    return `${API_BASE}${url}`;
  }
  return url;
}

export function getToken() {
  return localStorage.getItem(TOKEN_KEY);
}

export function setToken(token) {
  localStorage.setItem(TOKEN_KEY, token);
}

export function clearToken() {
  localStorage.removeItem(TOKEN_KEY);
}

export async function apiRequest(path, options = {}) {
  const token = getToken();
  const isFormData = options.body instanceof FormData;
  const headers = {
    ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(options.headers || {}),
  };

  const targetUrl = path.startsWith('http') ? path : `${API_BASE}${path}`;
  const res = await fetch(targetUrl, {
    ...options,
    headers,
  });

  if (res.status === 401 && !path.startsWith('/api/auth/')) {
    clearToken();
    if (window.location.protocol === 'file:') {
      window.location.hash = '#/login';
    } else {
      window.location.href = '/login';
    }
    throw new Error('Session expired');
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.detail || 'Request failed');
    err.status = res.status;
    err.data = data;
    throw err;
  }
  return data;
}
