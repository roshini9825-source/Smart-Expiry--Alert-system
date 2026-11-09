
import { CATEGORIES } from './expiry.js';

const KNOWN_PRODUCTS = {
  '6928405840011': {
    name: 'Fruit Lip Balm 15g',
    brand: 'AODIE COSMETICS',
    category: 'Cosmetic',
  },
};

const OPEN_APIS = [
  { host: 'world.openfoodfacts.org', beauty: false },
  { host: 'world.openbeautyfacts.org', beauty: true },
];

export function categoryFromText(text) {
  const t = String(text || '').toLowerCase();

  if (/cosmetic|beauty|skin care|hair care/.test(t)) return 'Cosmetic';
  if (/medicine|drug|pharmaceutical|tablet/.test(t)) return 'Medicine';
  if (/beverage|drink|juice|water/.test(t)) return 'Beverages';
  if (/food|snack|biscuit|bread|chocolate/.test(t)) return 'Food';
  if (/grocery/.test(t)) return 'Grocery';
  if (/baby/.test(t)) return 'Baby Products';
  if (/shampoo|soap|toothpaste|personal care/.test(t)) return 'Personal Care';
  if (/detergent|cleaner|household/.test(t)) return 'Household';

  return 'General';
}

const safeCategory = (category) =>
  CATEGORIES.includes(category) ? category : 'General';

async function fetchJSON(url) {
  const response = await fetch(url, {
    signal: AbortSignal.timeout(7000),
  });

  if (!response.ok) return null;
  return response.json();
}

async function lookupOpenDatabase(code, host, beauty) {
  try {
    const url =
      `https://${host}/api/v2/product/${encodeURIComponent(code)}.json` +
      '?fields=product_name,brands,categories,categories_tags';

    const data = await fetchJSON(url);
    const product = data?.status === 1 ? data.product : null;

    if (!product?.product_name) return null;

    let category = categoryFromText(
      `${product.categories || ''} ${(product.categories_tags || []).join(' ')}`
    );

    if (beauty && category === 'General') {
      category = 'Cosmetic';
    }

    return {
      name: product.product_name,
      brand: String(product.brands || '').split(',')[0].trim(),
      category: safeCategory(category),
    };
  } catch {
    return null;
  }
}

export async function lookupBarcode(code, store) {
  code = String(code || '').replace(/\s/g, '');

  if (!/^\d{6,14}$/.test(code)) {
    return { status: 'notfound' };
  }

  // 1. Check already saved products
  try {
    const saved = await store.findByBarcode(code);

    if (saved) {
      return { status: 'existing', product: saved };
    }
  } catch {
    // Continue with online lookup
  }

  // 2. Built-in fallback
  if (KNOWN_PRODUCTS[code]) {
    return {
      status: 'found',
      source: 'Built-in',
      product: { barcode: code, ...KNOWN_PRODUCTS[code] },
    };
  }

  // 3. Backend lookup (UPCitemdb + Open Facts in server mode)
  try {
    const result = await store.lookupBarcode(code);

    if (result?.name) {
      return {
        status: 'found',
        source: 'Backend API',
        product: {
          barcode: code,
          name: result.name,
          brand: result.brand || '',
          category: safeCategory(result.category),
        },
      };
    }
  } catch {
    // Continue with public databases
  }

  // 4. Open Food Facts
  // 5. Open Beauty Facts
  for (const api of OPEN_APIS) {
    const product = await lookupOpenDatabase(
      code,
      api.host,
      api.beauty
    );

    if (product) {
      return {
        status: 'found',
        source: api.host,
        product: {
          barcode: code,
          ...product,
        },
      };
    }
  }

  return { status: 'notfound' };
}

