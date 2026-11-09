// End-to-end API test. Starts the server on a temp port/data dir and exercises every route.
//   node server/test.mjs
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = path.dirname(fileURLToPath(import.meta.url));
const data = mkdtempSync(path.join(tmpdir(), 'sea-'));
const PORT = 4789;
const base = `http://127.0.0.1:${PORT}/api`;
const child = spawn(process.execPath, [path.join(dir, 'index.js')], {
  env: { ...process.env, PORT: String(PORT), DATA_DIR: data, MONGO_URI: '', ANTHROPIC_API_KEY: '' },
  stdio: 'ignore',
});

let failed = 0;
const check = (label, ok, extra = '') => {
  if (!ok) failed += 1;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${label} ${ok ? '' : extra}`);
};
const call = async (method, url, body, token) => {
  const r = await fetch(base + url, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await r.text();
  return { status: r.status, body: text ? JSON.parse(text) : null };
};

try {
  for (let i = 0; i < 40; i += 1) {
    try { if ((await fetch(`${base}/health`)).ok) break; } catch { /* wait */ }
    await new Promise((r) => setTimeout(r, 100));
  }
  const good = { name: 'Asha', email: 'Asha@Example.com', password: 'secret123' };
  let r = await call('POST', '/auth/register', good);
  check('register', r.status === 201 && r.body.token, JSON.stringify(r));
  const token = r.body.token;
  check('email is normalised', r.body.user.email === 'asha@example.com');
  r = await call('GET', '/products', undefined, token);
  check('new account starts without sample products', r.status === 200 && r.body.products.length === 0);
  r = await call('POST', '/auth/register', good);
  check('duplicate email rejected (409)', r.status === 409);
  r = await call('POST', '/auth/register', { ...good, email: 'b@example.com', password: 'short' });
  check('weak password rejected', r.status === 400);
  r = await call('POST', '/auth/login', { email: 'asha@example.com', password: 'wrongpass1' });
  check('wrong password rejected', r.status === 401);
  r = await call('POST', '/auth/login', { email: 'ASHA@example.com', password: 'secret123' });
  check('login works', r.status === 200 && r.body.token);
  r = await call('GET', '/products', undefined, r.body.token);
  check('login does not insert sample products', r.status === 200 && r.body.products.length === 0);
  r = await call('GET', '/auth/me', undefined, token);
  check('me works with token', r.status === 200 && r.body.user.name === 'Asha');
  r = await call('GET', '/auth/me', undefined, token + 'x');
  check('tampered token rejected', r.status === 401);
  r = await call('GET', '/products');
  check('products need auth', r.status === 401);

  const p = { name: 'Paracetamol', brand: 'Cipla', category: 'Medicine', quantity: 10, expiryDate: '2027-05-01', manufacturingDate: '2025-05-01' };
  r = await call('POST', '/products', p, token);
  check('create product', r.status === 201 && r.body.product.id, JSON.stringify(r));
  const id = r.body.product.id;
  check('no userId leaks', !('userId' in r.body.product));
  r = await call('POST', '/products', { ...p, quantity: -1 }, token);
  check('negative quantity rejected', r.status === 400);
  r = await call('POST', '/products', { ...p, expiryDate: '2026-02-30' }, token);
  check('invalid date rejected', r.status === 400);
  r = await call('POST', '/products', { ...p, manufacturingDate: '2028-01-01' }, token);
  check('expiry before manufacturing rejected', r.status === 400);
  r = await call('POST', '/products', { ...p, category: 'Invalid' }, token);
  check('bad category rejected', r.status === 400);
  r = await call('PUT', `/products/${id}`, { ...p, quantity: 3 }, token);
  check('update product', r.status === 200 && r.body.product.quantity === 3);
  r = await call('GET', '/products', undefined, token);
  check('list products', r.body.products.length === 1);
  r = await call('POST', '/products/samples', { products: [p] }, token);
  check('load samples marks them as demo products', r.status === 201 && r.body.products.length === 1 && r.body.products[0].isSample);
  r = await call('POST', '/products/samples', { products: [p] }, token);
  check('loading samples again does not duplicate them', r.status === 200 && r.body.alreadyLoaded && r.body.products.length === 1);

  const other = (await call('POST', '/auth/register', { name: 'Ravi', email: 'ravi@example.com', password: 'secret123' })).body.token;
  r = await call('GET', '/products', undefined, other);
  check('users are isolated', r.body.products.length === 0);
  r = await call('DELETE', '/products/samples', undefined, other);
  check('users cannot remove another account sample products', r.status === 200 && r.body.deleted === 0);
  r = await call('DELETE', `/products/${id}`, undefined, other);
  check("cannot delete another user's product", r.status === 404);
  r = await call('DELETE', '/products/samples', undefined, token);
  check('remove samples reports removed samples only', r.status === 200 && r.body.deleted === 1);
  r = await call('GET', '/products', undefined, token);
  check('removing samples preserves actual products', r.body.products.length === 1 && r.body.products[0].id === id && !r.body.products[0].isSample);

  r = await call('POST', '/products/import', { products: [p, { ...p, name: 'Cream', category: 'Cosmetic' }] }, token);
  check('bulk import', r.status === 201 && r.body.products.length === 2);
  r = await call('DELETE', `/products/${id}`, undefined, token);
  check('delete product', r.status === 204);
  r = await call('GET', '/products', undefined, token);
  check('list after delete', r.body.products.length === 2);

  r = await call('GET', '/barcode/abc', undefined, token);
  check('bad barcode rejected', r.status === 400);
  r = await call('POST', '/identify', { image: 'AAAA', mediaType: 'image/png' }, token);
  check('identify reports not configured', r.status === 501 && r.body.code === 'not_configured');
  r = await call('GET', '/nothing');
  check('unknown route 404', r.status === 404);
} finally {
  child.kill();
  rmSync(data, { recursive: true, force: true });
}
console.log(failed ? `\n${failed} FAILED` : '\nAll API checks passed');
process.exit(failed ? 1 : 0);
