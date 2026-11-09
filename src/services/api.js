// HTTP client for the backend. In development Vite proxies /api to the configured API port.
// For a deployed build set VITE_API_URL (e.g. https://my-api.example.com/api).

const BASE = (import.meta.env && import.meta.env.VITE_API_URL) || '/api';
const TOKEN_KEY = 'smart-expiry-token';

export class ApiError extends Error {
  constructor(message, status = 0, code = '') {
    super(message);
    this.status = status;
    this.code = code;
  }
}

function readToken() {
  try {
    return window.sessionStorage.getItem(TOKEN_KEY) || window.localStorage.getItem(TOKEN_KEY) || '';
  } catch {
    return '';
  }
}

function setToken(token, remember) {
  clearToken();
  try {
    (remember ? window.localStorage : window.sessionStorage).setItem(TOKEN_KEY, token);
  } catch {
    /* token will only live for this page view */
  }
}

function clearToken() {
  try {
    window.localStorage.removeItem(TOKEN_KEY);
    window.sessionStorage.removeItem(TOKEN_KEY);
  } catch {
    /* ignore */
  }
}

async function request(method, path, body) {
  const token = readToken();
  let res;
  try {
    res = await fetch(`${BASE}${path}`, {
      method,
      headers: {
        ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError('Cannot reach the server. Make sure the backend is running (npm run dev starts both).', 0, 'network');
  }
  if (res.status === 204) return null;
  let data = null;
  try {
    data = await res.json();
  } catch {
    /* non-JSON response */
  }
  if (!res.ok) {
    if (res.status === 401 && token) {
      clearToken();
      window.dispatchEvent(new Event('auth:expired'));
    }
    throw new ApiError((data && data.error) || `Request failed (${res.status}).`, res.status, (data && data.code) || '');
  }
  return data;
}

export const api = {
  hasToken: () => Boolean(readToken()),
  clearToken,
  health: () => request('GET', '/health'),

  async register({ name, email, password }) {
    const data = await request('POST', '/auth/register', { name, email, password });
    setToken(data.token, true);
    return data.user;
  },
  async login({ email, password, remember }) {
    const data = await request('POST', '/auth/login', { email, password });
    setToken(data.token, Boolean(remember));
    return data.user;
  },
  async me() {
    return (await request('GET', '/auth/me')).user;
  },
  logout: clearToken,

  async listProducts() {
    return (await request('GET', '/products')).products;
  },
  async createProduct(data) {
    return (await request('POST', '/products', data)).product;
  },
  async updateProduct(id, data) {
    return (await request('PUT', `/products/${encodeURIComponent(id)}`, data)).product;
  },
  async deleteProduct(id) {
    await request('DELETE', `/products/${encodeURIComponent(id)}`);
  },
  async importProducts(products) {
    return (await request('POST', '/products/import', { products })).products;
  },
  async loadSampleProducts(products) {
    return request('POST', '/products/samples', { products });
  },
  async removeSampleProducts() {
    return request('DELETE', '/products/samples');
  },

  barcode: (code) => request('GET', `/barcode/${encodeURIComponent(code)}`),
  identify: (imageBase64, mediaType) => request('POST', '/identify', { image: imageBase64, mediaType }),
};

