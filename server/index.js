// Smart Expiry Alert System – backend API.
// Zero npm dependencies: only Node.js (v18+) built-in modules.
//
//   node server/index.js            (default port 5000)
//
// Environment variables (all optional):
//   PORT               port to listen on (default 5000)
//   CORS_ORIGIN        allowed browser origin(s), comma separated (default: any http://localhost:* / 127.0.0.1:*)
//   DATA_DIR           where db.json is stored (default server/data)
//   JWT_SECRET         token signing secret (default: generated once and saved in DATA_DIR/secret.txt)
//   ANTHROPIC_API_KEY  enables POST /api/identify (AI photo identification)
//   ANTHROPIC_MODEL    model used for identification (default claude-sonnet-4-5)
import mongoose from 'mongoose';
import http from 'node:http';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';


const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Load KEY=VALUE pairs from ../.env (if present) without overriding real environment variables.
try {
  for (const line of fs.readFileSync(path.join(__dirname, '..', '.env'), 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/i);
    if (m && !line.trim().startsWith('#') && process.env[m[1]] === undefined) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
  }
} catch {
  /* no .env file */
}
const PORT = Number(process.env.PORT) || 5000;
const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, 'data');
const DB_FILE = path.join(DATA_DIR, 'db.json');
const MAX_BODY = 8 * 1024 * 1024; // 8 MB (photos)
const TOKEN_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const CATEGORIES = [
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

fs.mkdirSync(DATA_DIR, { recursive: true });

/* ---- storage */
/* MongoDB Atlas storage */
const appStateSchema = new mongoose.Schema(
  {
    _id: String,
    users: { type: [mongoose.Schema.Types.Mixed], default: [] },
    products: { type: [mongoose.Schema.Types.Mixed], default: [] },
  },
  {
    collection: 'appstates',
    versionKey: false,
  }
);

const AppState =
  mongoose.models.AppState ||
  mongoose.model('AppState', appStateSchema);

let db = { users: [], products: [] };
let usingMongo = false;

async function loadLocalDb() {
  try {
    const parsed = JSON.parse(fs.readFileSync(DB_FILE, 'utf8'));
    db = {
      users: Array.isArray(parsed.users) ? parsed.users : [],
      products: Array.isArray(parsed.products) ? parsed.products : [],
    };
  } catch {
    db = { users: [], products: [] };
  }
}

async function saveDb() {
  if (!usingMongo) {
    fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2));
    return;
  }

  await AppState.findOneAndUpdate(
    { _id: 'main' },
    {
      $set: {
        users: db.users,
        products: db.products,
      },
    },
    { upsert: true, returnDocument: 'after' }
  );
}

async function connectDatabase() {
  if (!process.env.MONGO_URI) {
    console.log('MongoDB not configured; using local JSON storage.');
    await loadLocalDb();
    return;
  }

  try {
    await mongoose.connect(process.env.MONGO_URI, {
      serverSelectionTimeoutMS: 15000,
      connectTimeoutMS: 15000,
    });
    usingMongo = true;

    let state = await AppState.findById('main').lean();

    if (state) {
      db = {
        users: state.users || [],
        products: state.products || [],
      };
    } else {
      await loadLocalDb();
      await saveDb();
    }

    console.log('MongoDB Connected Successfully!');
    return;
  } catch (error) {
    console.error('MongoDB connection failed for the configured MONGO_URI.');
    if (error && error.message) console.error(error.message);
    if (error && error.reason?.servers) {
      for (const [address, server] of error.reason.servers) {
        console.error('SERVER:', address);
        console.error('DETAIL:', server.error?.message || server.type);
      }
    }
    throw error;
  }
}


function getSecret() {
  if (process.env.JWT_SECRET) return process.env.JWT_SECRET;
  const file = path.join(DATA_DIR, 'secret.txt');
  try {
    return fs.readFileSync(file, 'utf8').trim();
  } catch {
    const s = crypto.randomBytes(48).toString('hex');
    fs.writeFileSync(file, s, { mode: 0o600 });
    return s;
  }
}
const SECRET = getSecret();

/* ------------------------------------------------------------------- crypto */
const b64u = (buf) => Buffer.from(buf).toString('base64url');

function signToken(userId) {
  const body = b64u(JSON.stringify({ sub: userId, exp: Date.now() + TOKEN_TTL_MS }));
  const sig = crypto.createHmac('sha256', SECRET).update(body).digest('base64url');
  return `${body}.${sig}`;
}

function verifyToken(token) {
  if (typeof token !== 'string') return null;
  const [body, sig] = token.split('.');
  if (!body || !sig) return null;
  const expected = crypto.createHmac('sha256', SECRET).update(body).digest();
  const given = Buffer.from(sig, 'base64url');
  if (given.length !== expected.length || !crypto.timingSafeEqual(given, expected)) return null;
  try {
    const payload = JSON.parse(Buffer.from(body, 'base64url').toString());
    return payload.exp > Date.now() ? payload.sub : null;
  } catch {
    return null;
  }
}

function hashPassword(password, saltHex = crypto.randomBytes(16).toString('hex')) {
  const hash = crypto.scryptSync(password, Buffer.from(saltHex, 'hex'), 64).toString('hex');
  return { salt: saltHex, hash };
}

function passwordMatches(password, user) {
  const { hash } = hashPassword(password, user.salt);
  const a = Buffer.from(hash, 'hex');
  const b = Buffer.from(user.hash, 'hex');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

/* --------------------------------------------------------------- validation */
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function isValidDate(str) {
  if (typeof str !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(str)) return false;
  const [y, m, d] = str.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}
function validateProduct(input) {
  if (!input || typeof input !== 'object') {
    return { error: 'Invalid product data.' };
  }

  const name = String(input.name ?? '').trim();
  const brand = String(input.brand ?? '').trim();
  const category = input.category;
  const quantity = Number(input.quantity);
  const expiryDate = input.expiryDate;
  const manufacturingDate = input.manufacturingDate || '';
  const barcode = String(input.barcode || '').trim();

  if (barcode && !/^\d{6,14}$/.test(barcode)) {
    return { error: 'Barcode must contain 6 to 14 digits.' };
  }

  if (!name) return { error: 'Product name is required.' };
  if (name.length > 80) return { error: 'Product name must be 80 characters or fewer.' };
  if (!brand) return { error: 'Brand is required.' };
  if (brand.length > 60) return { error: 'Brand must be 60 characters or fewer.' };
  if (!CATEGORIES.includes(category)) return { error: 'Invalid category.' };
  if (!Number.isInteger(quantity)) return { error: 'Quantity must be a whole number.' };
  if (quantity < 0) return { error: 'Quantity cannot be negative.' };
  if (quantity > 100000) return { error: 'Quantity must be 100000 or less.' };
  if (!isValidDate(expiryDate)) return { error: 'Expiry date is required and must be a valid date.' };

  const year = Number(expiryDate.slice(0, 4));
  if (year < 2000 || year > 2100) return { error: 'Expiry year must be between 2000 and 2100.' };

  if (manufacturingDate) {
    if (!isValidDate(manufacturingDate)) return { error: 'Manufacturing date must be a valid date.' };
    if (manufacturingDate >= expiryDate) {
      return { error: 'Expiry date must be after the manufacturing date.' };
    }
  }

  return {
    value: {
      name,
      brand,
      category,
      quantity,
      expiryDate,
      manufacturingDate,
      barcode,
    },
  };
}

/** Returns { value } on success or { error } with a readable message. */


class HttpError extends Error {
  constructor(status, message, code) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

function corsHeaders(req) {
  const origin = req.headers.origin;
  if (!origin) return {};
  const configured = (process.env.CORS_ORIGIN || '').split(',').map((s) => s.trim()).filter(Boolean);
  const allowed = configured.length
    ? configured.includes(origin)
    : /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin);
  return allowed
    ? {
        'Access-Control-Allow-Origin': origin,
        'Access-Control-Allow-Headers': 'Authorization, Content-Type',
        'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
        Vary: 'Origin',
      }
    : {};
}

function send(req, res, status, body) {
  const payload = body === undefined ? '' : JSON.stringify(body);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'X-Content-Type-Options': 'nosniff',
    'Cache-Control': 'no-store',
    ...corsHeaders(req),
  });
  res.end(payload);
}

function readJson(req) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (c) => {
      size += c.length;
      if (size > MAX_BODY) {
        reject(new HttpError(413, 'Request is too large.'));
        req.destroy();
        return;
      }
      chunks.push(c);
    });
    req.on('end', () => {
      if (!chunks.length) return resolve({});
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')));
      } catch {
        reject(new HttpError(400, 'Request body must be valid JSON.'));
      }
    });
    req.on('error', reject);
  });
}

function authUser(req) {
  const header = req.headers.authorization || '';
  const id = verifyToken(header.startsWith('Bearer ') ? header.slice(7) : '');
  const user = id && db.users.find((u) => u.id === id);
  if (!user) throw new HttpError(401, 'Please sign in to continue.', 'unauthorized');
  return user;
}

const publicUser = (u) => ({ id: u.id, name: u.name, email: u.email });

/* ------------------------------------------------------------- rate limiting */
const attempts = new Map(); // key -> { count, resetAt }
function rateLimit(key, max = 10, windowMs = 15 * 60 * 1000) {
  const now = Date.now();
  const entry = attempts.get(key);
  if (!entry || entry.resetAt < now) {
    attempts.set(key, { count: 1, resetAt: now + windowMs });
    return;
  }
  entry.count += 1;
  if (entry.count > max) throw new HttpError(429, 'Too many attempts. Please wait a few minutes and try again.');
}
setInterval(() => {
  const now = Date.now();
  for (const [k, v] of attempts) if (v.resetAt < now) attempts.delete(k);
}, 10 * 60 * 1000).unref();

/* ---------------------------------------------------------------- handlers */
async function register(req) {
  const body = await readJson(req);
  const name = String(body.name ?? '').trim();
  const email = String(body.email ?? '').trim().toLowerCase();
  const password = String(body.password ?? '');
  if (name.length < 2) throw new HttpError(400, 'Name must be at least 2 characters.');
  if (!EMAIL_RE.test(email)) throw new HttpError(400, 'Enter a valid email address.');
  if (password.length < 8 || !/[A-Za-z]/.test(password) || !/\d/.test(password))
    throw new HttpError(400, 'Password must be at least 8 characters with a letter and a number.');
  if (db.users.some((u) => u.email === email))
    throw new HttpError(409, 'An account with this email already exists. Please sign in.');
  const user = { id: crypto.randomUUID(), name, email, ...hashPassword(password), createdAt: new Date().toISOString() };
  db.users.push(user);
  await saveDb();
  return [201, { token: signToken(user.id), user: publicUser(user) }];
}

async function login(req) {
  const body = await readJson(req);
  const email = String(body.email ?? '').trim().toLowerCase();
  const password = String(body.password ?? '');
  rateLimit(`login:${req.socket.remoteAddress}:${email}`);
  const user = db.users.find((u) => u.email === email);
  // Same message for unknown email and wrong password.
  if (!user || !passwordMatches(password, user)) throw new HttpError(401, 'Incorrect email or password.');
  return [200, { token: signToken(user.id), user: publicUser(user) }];
}

const mine = (user) => db.products.filter((p) => p.userId === user.id);
const toApi = ({ userId, ...p }) => p;

function listProducts(req) {
  return [200, { products: mine(authUser(req)).map(toApi) }];
}

async function createProduct(req) {
  const user = authUser(req);
  const { value, error } = validateProduct(await readJson(req));
  if (error) throw new HttpError(400, error);
  const product = { id: crypto.randomUUID(), userId: user.id, ...value, createdAt: new Date().toISOString() };
  db.products.push(product);
  await saveDb();
  return [201, { product: toApi(product) }];
}

async function importProducts(req) {
  const user = authUser(req);
  const { products } = await readJson(req);
  if (!Array.isArray(products) || products.length === 0 || products.length > 200)
    throw new HttpError(400, 'Send between 1 and 200 products.');
  const created = [];
  for (const [i, raw] of products.entries()) {
    const { value, error } = validateProduct(raw);
    if (error) throw new HttpError(400, `Product ${i + 1}: ${error}`);
    created.push({
      id: crypto.randomUUID(),
      userId: user.id,
      ...value,
      createdAt: new Date(Date.now() + i).toISOString(),
    });
  }
  db.products.push(...created);
  await saveDb();
  return [201, { products: created.map(toApi) }];
}

async function loadSampleProducts(req) {
  const user = authUser(req);
  const { products } = await readJson(req);
  if (!Array.isArray(products) || products.length === 0 || products.length > 200)
    throw new HttpError(400, 'Send between 1 and 200 sample products.');

  const existing = mine(user).filter((product) => product.isSample);
  if (existing.length) return [200, { products: existing.map(toApi), alreadyLoaded: true }];

  const created = [];
  for (const [i, raw] of products.entries()) {
    const { value, error } = validateProduct(raw);
    if (error) throw new HttpError(400, `Sample product ${i + 1}: ${error}`);
    created.push({
      id: crypto.randomUUID(),
      userId: user.id,
      ...value,
      isSample: true,
      createdAt: new Date(Date.now() + i).toISOString(),
    });
  }
  db.products.push(...created);
  await saveDb();
  return [201, { products: created.map(toApi), alreadyLoaded: false }];
}

async function removeSampleProducts(req) {
  const user = authUser(req);
  const before = db.products.length;
  db.products = db.products.filter((product) => !(product.userId === user.id && product.isSample));
  const deleted = before - db.products.length;
  if (deleted) await saveDb();
  return [200, { deleted }];
}

async function updateProduct(req, id) {
  const user = authUser(req);
  const existing = mine(user).find((p) => p.id === id);
  if (!existing) throw new HttpError(404, 'Product not found.');
  const { value, error } = validateProduct(await readJson(req));
  if (error) throw new HttpError(400, error);
  Object.assign(existing, value);
  await saveDb();
  return [200, { product: toApi(existing) }];
}

async function deleteProduct(req, id) {
  const user = authUser(req);
  const index = db.products.findIndex((p) => p.id === id && p.userId === user.id);
  if (index === -1) throw new HttpError(404, 'Product not found.');
  db.products.splice(index, 1);
  await saveDb();
  return [204, undefined];
}

/* Barcode lookup through the free Open Beauty / Open Products / Open Food Facts databases. */
const BARCODE_SOURCES = [
  { host: 'world.openbeautyfacts.org', category: 'Cosmetic' },
  { host: 'world.openfoodfacts.org', category: 'Food' },
];

async function barcodeLookup(req, code) {
  authUser(req);
  if (!/^\d{6,14}$/.test(code)) throw new HttpError(400, 'A barcode must be 6 to 14 digits.');
  let reachable = false;
  for (const src of BARCODE_SOURCES) {
    try {
      const r = await fetch(`https://${src.host}/api/v2/product/${code}.json?fields=product_name,brands`, {
        headers: { 'User-Agent': 'SmartExpiryAlertSystem/1.0 (student project)' },
        signal: AbortSignal.timeout(6000),
      });
      reachable = true;
      if (!r.ok) continue;
      const data = await r.json();
      const name = data?.product?.product_name?.trim();
      if (data.status === 1 && name) {
        const brand = String(data.product.brands || '').split(',')[0].trim();
        return [200, { found: true, code, name, brand, category: src.category, source: src.host }];
      }
    } catch {
      /* try next source */
    }
  }
  if (!reachable) throw new HttpError(502, 'Could not reach the product database. Check the internet connection.');
  return [200, { found: false, code }];
}

/* AI photo identification (Anthropic Messages API, vision). */
const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
const DATE_FIELD = /^\d{4}-\d{2}-\d{2}$/;

async function identify(req) {
  authUser(req);
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey)
    throw new HttpError(501, 'AI identification is not configured on the server (ANTHROPIC_API_KEY is not set).', 'not_configured');
  const { image, mediaType } = await readJson(req);
  if (typeof image !== 'string' || !image || !IMAGE_TYPES.includes(mediaType))
    throw new HttpError(400, 'Send a base64 image (JPEG, PNG, WebP or GIF).');

  const prompt =
    'You are helping catalogue medicines and cosmetics. Look at this product photo (packaging, label or box). ' +
    'Read the printed text carefully. Reply with ONLY a JSON object, no other text, with these keys: ' +
    '"name" (product name, string), "brand" (manufacturer or brand, string), ' +
    '"category" ("Medicine" or "Cosmetic"), ' +
    '"expiryDate" (YYYY-MM-DD, from EXP / Expiry / Best before / Use by; if only month and year are printed use the last day of that month; empty string if not visible), ' +
    '"manufacturingDate" (YYYY-MM-DD from MFG / MFD, or empty string), ' +
    '"confidence" ("high", "medium" or "low"), "notes" (one short sentence about anything uncertain). ' +
    'Use an empty string for anything you cannot read. Do not guess dates.';

  let response;
  try {
    response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'x-api-key': apiKey, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
      body: JSON.stringify({
        model: process.env.ANTHROPIC_MODEL || 'claude-sonnet-4-5',
        max_tokens: 600,
        messages: [
          {
            role: 'user',
            content: [
              { type: 'image', source: { type: 'base64', media_type: mediaType, data: image } },
              { type: 'text', text: prompt },
            ],
          },
        ],
      }),
      signal: AbortSignal.timeout(45000),
    });
  } catch {
    throw new HttpError(502, 'Could not reach the AI service. Please try again.');
  }
  if (!response.ok) {
    console.error('Anthropic API error', response.status, (await response.text()).slice(0, 300));
    throw new HttpError(502, 'The AI service could not process this photo.');
  }
  const data = await response.json();
  const text = (data.content || []).filter((b) => b.type === 'text').map((b) => b.text).join('');
  const match = text.match(/\{[\s\S]*\}/);
  let parsed;
  try {
    parsed = JSON.parse(match ? match[0] : '');
  } catch {
    throw new HttpError(502, 'The AI service returned an unreadable answer. Try a clearer photo.');
  }
  const clean = (v, max) => String(v ?? '').trim().slice(0, max);
  const date = (v) => (typeof v === 'string' && DATE_FIELD.test(v) && isValidDate(v) ? v : '');
  return [
    200,
    {
      name: clean(parsed.name, 80),
      brand: clean(parsed.brand, 60),
      category: CATEGORIES.includes(parsed.category) ? parsed.category : 'Medicine',
      expiryDate: date(parsed.expiryDate),
      manufacturingDate: date(parsed.manufacturingDate),
      confidence: ['high', 'medium', 'low'].includes(parsed.confidence) ? parsed.confidence : 'low',
      notes: clean(parsed.notes, 200),
    },
  ];
}

/* -------------------------------------------------------------------- router */
const routes = [
  ['GET', /^\/api\/health$/, () => [200, { ok: true, identify: Boolean(process.env.ANTHROPIC_API_KEY) }]],
  ['POST', /^\/api\/auth\/register$/, register],
  ['POST', /^\/api\/auth\/login$/, login],
  ['GET', /^\/api\/auth\/me$/, (req) => [200, { user: publicUser(authUser(req)) }]],
  ['GET', /^\/api\/products$/, listProducts],
  ['POST', /^\/api\/products$/, createProduct],
  ['POST', /^\/api\/products\/samples$/, loadSampleProducts],
  ['DELETE', /^\/api\/products\/samples$/, removeSampleProducts],
  ['POST', /^\/api\/products\/import$/, importProducts],
  ['PUT', /^\/api\/products\/([\w-]+)$/, updateProduct],
  ['DELETE', /^\/api\/products\/([\w-]+)$/, deleteProduct],
  ['GET', /^\/api\/barcode\/(\w+)$/, barcodeLookup],
  ['POST', /^\/api\/identify$/, identify],
];

const server = http.createServer(async (req, res) => {
  if (req.method === 'OPTIONS') {
    res.writeHead(204, corsHeaders(req));
    return res.end();
  }
  try {
    const { pathname } = new URL(req.url, 'http://localhost');
    let pathMatched = false;
    for (const [method, pattern, handler] of routes) {
      const m = pathname.match(pattern);
      if (!m) continue;
      pathMatched = true;
      if (method !== req.method) continue;
      const [status, body] = await handler(req, ...m.slice(1));
      return send(req, res, status, body);
    }
    throw new HttpError(pathMatched ? 405 : 404, pathMatched ? 'Method not allowed.' : 'Not found.');
  } catch (err) {
    if (err instanceof HttpError) return send(req, res, err.status, { error: err.message, code: err.code });
    console.error(err);
    return send(req, res, 500, { error: 'Unexpected server error.' });
  }
});

(async () => {
  try {
    await connectDatabase();

    server.listen(PORT, () => {
      console.log(`Smart Expiry API listening on http://localhost:${PORT}`);
      console.log(usingMongo ? 'MongoDB connected successfully.' : 'Local JSON storage active.');
    });
  } catch (error) {
    console.error('MongoDB connection failed:', error.message);

    if (error.reason?.servers) {
      for (const [address, server] of error.reason.servers) {
        console.error('SERVER:', address);
        console.error('DETAIL:', server.error?.message || server.type);
      }
    }

    process.exit(1);
  }
})();
