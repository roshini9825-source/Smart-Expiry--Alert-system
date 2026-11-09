// Expiry calculation + filtering helpers. All dates are handled as LOCAL calendar dates
// (YYYY-MM-DD strings), which avoids timezone off-by-one bugs.

export const SOON_DAYS = 30;
export const LOW_STOCK_LIMIT = 5;
export const CATEGORIES = [
  'General',
  'Medicine',
  'Cosmetic',
  'Food',
  'Beverages',
  'Grocery',
  'Personal Care',
  'Baby Products',
  'Household',
  'Electronics',
  'Other',
];

const MS_PER_DAY = 86400000;

export const STATUS_META = {
  safe: { label: 'Safe' },
  soon: { label: 'Expiring Soon' },
  expired: { label: 'Expired' },
};

const pad = (n) => String(n).padStart(2, '0');

export function toISODate(date) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function isValidDateString(str) {
  if (typeof str !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(str)) return false;
  const [y, m, d] = str.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return dt.getFullYear() === y && dt.getMonth() === m - 1 && dt.getDate() === d;
}

export function parseDate(str) {
  const [y, m, d] = str.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function startOfToday() {
  const n = new Date();
  return new Date(n.getFullYear(), n.getMonth(), n.getDate());
}

/** Whole days from `now` (local midnight) until the expiry date. 0 = expires today, negative = expired. */
export function daysUntil(expiryDate, now = startOfToday()) {
  return Math.round((parseDate(expiryDate) - now) / MS_PER_DAY);
}

export function getStatus(days) {
  if (days < 0) return 'expired';
  if (days <= SOON_DAYS) return 'soon';
  return 'safe';
}

export function daysLabel(days) {
  if (days < 0) return `Expired ${Math.abs(days)} day${days === -1 ? '' : 's'} ago`;
  if (days === 0) return 'Expires today';
  if (days === 1) return '1 day left';
  return `${days} days left`;
}

export function formatDate(str) {
  if (!str || !isValidDateString(str)) return '—';
  return parseDate(str).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
}

export function enrich(product, now) {
  const days = daysUntil(product.expiryDate, now);
  return { ...product, days, status: getStatus(days), lowStock: Number(product.quantity) <= LOW_STOCK_LIMIT };
}

export function countByStatus(items) {
  return items.reduce(
    (acc, p) => {
      acc[p.status] += 1;
      return acc;
    },
    { safe: 0, soon: 0, expired: 0 }
  );
}

export function filterAndSort(items, { search = '', category = 'all', status = 'all', sort = 'nearest' }) {
  const q = search.trim().toLowerCase();
  const out = items.filter((p) => {
    if (q && !p.name.toLowerCase().includes(q) && !p.brand.toLowerCase().includes(q)) return false;
    if (category !== 'all' && p.category !== category) return false;
    if (status !== 'all' && p.status !== status) return false;
    return true;
  });
  const sorters = {
    nearest: (a, b) => a.days - b.days,
    farthest: (a, b) => b.days - a.days,
    name: (a, b) => a.name.localeCompare(b.name),
    quantity: (a, b) => a.quantity - b.quantity,
  };
  return out.sort(sorters[sort] || sorters.nearest);
}

