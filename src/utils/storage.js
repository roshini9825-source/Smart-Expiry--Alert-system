import { sanitizeProducts } from './products.js';

// All persistence lives in this one file. To move to a backend/database later,
// replace loadProducts/saveProducts (e.g. with fetch calls) and keep the same shape.
export const STORAGE_KEY = 'smartExpiryAlert.products.v1';
export const NOTIFICATION_KEY = 'smartExpiryAlert.notifications.v1';
export const THEME_KEY = 'smartExpiryAlert.theme';

/** Returns { products, error }. Never throws; empty/missing storage gives []. */
export function loadProducts() {
  let raw = null;
  try {
    raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { products: [], error: null };
    return { products: sanitizeProducts(JSON.parse(raw)), error: null };
  } catch (err) {
    // Corrupt JSON or blocked storage: keep a backup copy instead of silently overwriting it.
    try {
      if (raw) window.localStorage.setItem(`${STORAGE_KEY}.backup`, raw);
    } catch {
      /* ignore */
    }
    return {
      products: [],
      error: 'Saved data could not be read, so the app started empty. A backup copy of the old data was kept.',
    };
  }
}

/** Returns an error message string, or null on success. */
export function saveProducts(products) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(products));
    return null;
  } catch {
    return 'Your browser blocked saving data. Changes will be lost when you close this page.';
  }
}

export function readJson(key, fallback) {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

export function writeJson(key, value) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* storage unavailable: app still works for this session */
  }
}

