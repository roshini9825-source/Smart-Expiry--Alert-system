import {
  LOW_STOCK_THRESHOLD,
  STATUS,
  parseDateKey,
  toDateKey,
} from './expiry.js';
import { CATEGORIES } from './validation.js';

/* ------------------------------------------------------------------ */
/* Creating / cleaning data                                            */
/* ------------------------------------------------------------------ */

export function generateId(existingIds = new Set()) {
  let id;
  do {
    const random =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
    id = `p_${random}`;
  } while (existingIds.has(id));
  return id;
}

/** Turns validated form values into a clean product record. */
export function normalizeFormValues(values) {
  return {
    name: values.name.trim(),
    category: values.category,
    brand: values.brand.trim(),
    quantity: Number(String(values.quantity).trim()),
    manufactureDate: values.manufactureDate || '',
    expiryDate: values.expiryDate,
  };
}

/**
 * Makes anything read from storage safe: drops junk, repairs fields,
 * guarantees unique string IDs. Accepts a few older field names too.
 */
export function sanitizeProducts(raw) {
  if (!Array.isArray(raw)) return [];
  const usedIds = new Set();
  const result = [];

  raw.forEach((item) => {
    if (!item || typeof item !== 'object') return;

    const name = String(item.name ?? item.productName ?? '').trim();
    const expiryDate = String(item.expiryDate ?? item.expiry ?? item.expiry_date ?? '').trim();
    if (!name || !parseDateKey(expiryDate)) return;

    const category = CATEGORIES.includes(item.category) ? item.category : CATEGORIES[0];
    const qtyNumber = Number(item.quantity);
    const quantity = Number.isFinite(qtyNumber) && qtyNumber >= 0 ? Math.floor(qtyNumber) : 0;
    const mfgRaw = String(item.manufactureDate ?? item.mfgDate ?? item.manufacturingDate ?? '').trim();

    let id = item.id !== undefined && item.id !== null ? String(item.id) : '';
    if (!id || usedIds.has(id)) id = generateId(usedIds);
    usedIds.add(id);

    const createdAt =
      typeof item.createdAt === 'string' && !Number.isNaN(new Date(item.createdAt).getTime())
        ? item.createdAt
        : new Date(0).toISOString();

    result.push({
      id,
      name,
      category,
      brand: String(item.brand ?? '').trim() || 'Unknown',
      quantity,
      manufactureDate: parseDateKey(mfgRaw) ? mfgRaw : '',
      expiryDate,
      createdAt,
      updatedAt: typeof item.updatedAt === 'string' ? item.updatedAt : createdAt,
    });
  });

  return result;
}

/** Realistic demo data, dated relative to `today` so every status is represented. */
export function buildSampleProducts(today = new Date(), existingIds = new Set()) {
  const day = (offset) => toDateKey(new Date(today.getFullYear(), today.getMonth(), today.getDate() + offset));
  const nowIso = new Date().toISOString();
  const ids = new Set(existingIds);

  const rows = [
    ['Paracetamol 500mg', 'Medicine', 'Crocin', 40, -240, 5],
    ['Amoxicillin 250mg', 'Medicine', 'Mox', 12, -300, -6],
    ['Cough Syrup', 'Medicine', 'Benadryl', 3, -400, 0],
    ['Vitamin C Tablets', 'Medicine', 'Limcee', 60, -200, 12],
    ['Antiseptic Cream', 'Medicine', 'Betadine', 4, -150, 26],
    ['Insulin Pen', 'Medicine', 'Lantus', 8, -90, 90],
    ['Sunscreen SPF 50', 'Cosmetic', 'Lakme', 2, -300, 9],
    ['Face Wash', 'Cosmetic', 'Himalaya', 15, -200, 45],
    ['Moisturising Lotion', 'Cosmetic', 'Nivea', 7, -500, -20],
    ['Lipstick - Rose', 'Cosmetic', 'Maybelline', 6, -100, 150],
    ['Kajal Pencil', 'Cosmetic', 'Lakme', 25, -60, 20],
    ['Perfume Mist', 'Cosmetic', 'Engage', 10, -320, 210],
  ];

  return rows.map(([name, category, brand, quantity, mfgOffset, expOffset], index) => {
    const id = generateId(ids);
    ids.add(id);
    // Stagger createdAt so "Recent products" has a sensible order.
    const createdAt = new Date(Date.now() - (rows.length - index) * 60000).toISOString();
    return {
      id,
      name,
      category,
      brand,
      quantity,
      manufactureDate: day(mfgOffset),
      expiryDate: day(expOffset),
      createdAt: createdAt || nowIso,
      updatedAt: createdAt || nowIso,
    };
  });
}

/* ------------------------------------------------------------------ */
/* Searching, filtering, sorting                                       */
/* ------------------------------------------------------------------ */

export const DEFAULT_FILTERS = Object.freeze({
  search: '',
  category: 'all',
  status: 'all',
  sort: 'expiry-asc',
});

export const SORT_OPTIONS = [
  { value: 'expiry-asc', label: 'Nearest expiry first' },
  { value: 'expiry-desc', label: 'Furthest expiry first' },
  { value: 'name-asc', label: 'Name (A to Z)' },
  { value: 'recent', label: 'Recently added' },
  { value: 'qty-asc', label: 'Lowest quantity' },
];

/** Search, category and status filters all combine (logical AND). Does not mutate input. */
export function filterAndSortProducts(products, filters = DEFAULT_FILTERS) {
  const query = (filters.search || '').trim().toLowerCase();

  const filtered = products.filter((p) => {
    if (query && !p.name.toLowerCase().includes(query) && !p.brand.toLowerCase().includes(query)) return false;
    if (filters.category !== 'all' && p.category !== filters.category) return false;
    if (filters.status !== 'all' && p.status !== filters.status) return false;
    return true;
  });

  const byName = (a, b) => a.name.localeCompare(b.name);
  const sorters = {
    'expiry-asc': (a, b) => a.daysRemaining - b.daysRemaining || byName(a, b),
    'expiry-desc': (a, b) => b.daysRemaining - a.daysRemaining || byName(a, b),
    'name-asc': byName,
    recent: (a, b) => (a.createdAt < b.createdAt ? 1 : a.createdAt > b.createdAt ? -1 : 0),
    'qty-asc': (a, b) => a.quantity - b.quantity || byName(a, b),
  };

  return [...filtered].sort(sorters[filters.sort] || sorters['expiry-asc']);
}

/* ------------------------------------------------------------------ */
/* Statistics                                                          */
/* ------------------------------------------------------------------ */

export function isLowStock(product) {
  return product.quantity <= LOW_STOCK_THRESHOLD;
}

/** Everything the dashboard shows, derived from the product list. */
export function computeStats(products, today = new Date()) {
  const counts = { total: products.length, safe: 0, soon: 0, expired: 0, lowStock: 0 };
  const byCategory = {};
  CATEGORIES.forEach((c) => {
    byCategory[c] = { total: 0, safe: 0, soon: 0, expired: 0, units: 0 };
  });

  products.forEach((p) => {
    counts[p.status] += 1;
    if (isLowStock(p)) counts.lowStock += 1;
    const cat = byCategory[p.category];
    if (cat) {
      cat.total += 1;
      cat[p.status] += 1;
      cat.units += p.quantity;
    }
  });

  const months = [];
  for (let i = 0; i < 6; i += 1) {
    const first = new Date(today.getFullYear(), today.getMonth() + i, 1);
    months.push({
      key: `${first.getFullYear()}-${first.getMonth()}`,
      label: first.toLocaleDateString('en-IN', { month: 'short' }),
      year: first.getFullYear(),
      month: first.getMonth(),
      count: 0,
    });
  }
  products.forEach((p) => {
    const d = parseDateKey(p.expiryDate);
    if (!d) return;
    const bucket = months.find((m) => m.year === d.getFullYear() && m.month === d.getMonth());
    if (bucket) bucket.count += 1;
  });

  const upcoming = products
    .filter((p) => p.status !== STATUS.EXPIRED)
    .sort((a, b) => a.daysRemaining - b.daysRemaining)
    .slice(0, 5);

  const recent = [...products]
    .sort((a, b) => (a.createdAt < b.createdAt ? 1 : a.createdAt > b.createdAt ? -1 : 0))
    .slice(0, 5);

  return { counts, byCategory, months, upcoming, recent };
}

