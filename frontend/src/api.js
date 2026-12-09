const TOKEN_KEY = 'perch_token';

export const API_BASE = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '');
export const PUBLIC_APP_URL = (import.meta.env.VITE_PUBLIC_APP_URL || '').replace(/\/$/, '');
export const SUPPORT_WHATSAPP = (import.meta.env.VITE_SUPPORT_WHATSAPP || '').replace(/\D/g, '');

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

export function formatWhatsAppUrl(phone, text = '') {
  const digits = String(phone || '').replace(/\D/g, '');
  if (!digits) return '';
  const full = digits.length === 10 ? `91${digits}` : digits;
  const query = text ? `?text=${encodeURIComponent(text)}` : '';
  return `https://wa.me/${full}${query}`;
}

export function getSupportWhatsAppUrl(text = '') {
  if (SUPPORT_WHATSAPP) {
    return formatWhatsAppUrl(SUPPORT_WHATSAPP, text);
  }
  const query = text ? `?text=${encodeURIComponent(text)}` : '';
  return `https://wa.me/${query}`;
}

export function getTzOffsetMinutes() {
  return -new Date().getTimezoneOffset();
}

export function formatINR(value) {
  const num = Number(value || 0);
  return `₹${num.toLocaleString('en-IN', {
    minimumFractionDigits: Number.isInteger(num) ? 0 : 2,
    maximumFractionDigits: 2,
  })}`;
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

export function warmUpBackend() {
  if (!API_BASE) return;
  fetch(`${API_BASE}/api/health`).catch(() => {});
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
  if (window.location.protocol === 'file:' && !targetUrl.startsWith('http')) {
    throw new Error('Backend server URL (VITE_API_URL) is not configured in this desktop build.');
  }

  let res;
  try {
    res = await fetch(targetUrl, {
      ...options,
      headers,
    });
  } catch {
    throw new Error(
      `Cannot connect to server (${API_BASE || window.location.origin}). Check internet or wait 30 seconds for free server wake-up and try again.`
    );
  }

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
