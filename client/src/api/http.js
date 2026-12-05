const API_BASE = import.meta.env.VITE_API_BASE || '/api/v1';

let refreshPromise = null;

async function tryRefresh() {
  if (!refreshPromise) {
    refreshPromise = fetch(`${API_BASE}/auth/refresh`, {
      method: 'POST',
      credentials: 'include',
    })
      .then((res) => res.ok)
      .catch(() => false)
      .finally(() => {
        refreshPromise = null;
      });
  }
  return refreshPromise;
}

export async function apiRequest(path, options = {}) {
  const { body, headers = {}, retry = true, ...rest } = options;
  const isFormData = body instanceof FormData;

  const config = {
    credentials: 'include',
    headers: {
      ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
      ...headers,
    },
    ...(body !== undefined ? { body: isFormData ? body : JSON.stringify(body) } : {}),
    ...rest,
  };

  let res = await fetch(`${API_BASE}${path}`, config);

  if (res.status === 401 && retry && !path.startsWith('/auth/login') && !path.startsWith('/auth/refresh')) {
    const refreshed = await tryRefresh();
    if (refreshed) {
      res = await fetch(`${API_BASE}${path}`, config);
    }
  }

  const contentType = res.headers.get('content-type') || '';
  const data = contentType.includes('application/json') ? await res.json() : await res.text();

  if (!res.ok) {
    const message =
      typeof data === 'object' && data?.message
        ? data.message
        : res.status === 404 && !contentType.includes('application/json')
        ? 'Backend API is not connected. Deploy the Node.js + MySQL backend and configure VITE_API_BASE.'
        : 'Request failed';
    const err = new Error(message);
    err.status = res.status;
    err.code = typeof data === 'object' ? data?.code : undefined;
    err.details = typeof data === 'object' ? data?.details : undefined;
    throw err;
  }

  if (typeof data !== 'object') {
    throw new Error('Backend API is not connected. Deploy the Node.js + MySQL backend and configure VITE_API_BASE.');
  }

  return data;
}
