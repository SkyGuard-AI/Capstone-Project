const API_BASE = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '');

export function getApiUrl(path) {
  // Use Vite dev proxy locally when VITE_API_URL points to localhost:4000 or is unset
  if (!API_BASE || (import.meta.env.DEV && API_BASE === 'http://localhost:4000')) {
    return path;
  }
  return `${API_BASE}${path}`;
}

export async function apiFetch(path, options = {}) {
  const token = localStorage.getItem('skyguard_token');
  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {})
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(getApiUrl(path), {
    ...options,
    headers
  });

  if (res.status === 204) return null;

  const contentType = res.headers.get('content-type') || '';
  const data = contentType.includes('application/json') ? await res.json() : await res.text();

  if (!res.ok) {
    const err = new Error(data?.error || `HTTP ${res.status}`);
    err.status = res.status;
    err.code = data?.code;
    err.data = data;
    throw err;
  }

  return data;
}
