# Smart Expiry Alert System

React + Vite frontend with a Node.js backend (no database server needed – data is stored in `server/data/db.json`).

## Run it
```bash
npm install
npm run dev        # starts the API (http://localhost:5000 by default) and web app (http://localhost:5173)
```
Open http://localhost:5173 and create an account. The dashboard starts with only your saved products; use **Load Sample Data** and confirm to add clearly marked demo products. You can remove demo products from the dashboard without affecting your own products. Requires Node 18+ (Node 20+ recommended).

Other commands: `npm run server` (API only), `npm run dev:web` (web only), `npm run build`, `npm run test:api` (backend self-test).

## Features
- Accounts (register / sign in / sign out). Passwords are hashed with scrypt, sessions use signed tokens, and every user only sees their own products.
- Products: add, view, edit, delete (with confirmation), search by name or brand, category and status filters, sort by expiry, CSV export.
- Expiry rules: Expired = past the date, Expiring Soon = 0–30 days, Safe = 31+ days. Statuses update automatically when the date changes.
- Dashboard charts, category statistics, low-stock list, expiry calendar, in-app notifications (7 / 15 / 30 days), light and dark theme.
- **Scan barcode**: use the camera, upload a photo of the barcode, or type the number. Name and brand are looked up in the free Open Beauty Facts / Open Products Facts / Open Food Facts databases. Many medicines are not in those databases – then you enter the details yourself.
- **Identify from photo**: upload or take a photo of the package. With an AI key the product name, brand, category and dates are read for you. Without a key the app falls back to on-device text recognition (Tesseract) that reads the EXP / MFG dates only.

## Turn on AI photo identification (optional)
1. Copy `.env.example` to `.env`.
2. Put your key in it: `ANTHROPIC_API_KEY=...` (create one at https://console.anthropic.com – usage is billed to you).
3. Restart `npm run dev`. The server prints "AI photo identification: enabled".

## Camera notes
Browsers only allow the camera on `localhost` or HTTPS pages. The first on-device OCR run downloads a language file, so it needs internet.

## Structure
```
server/index.js          the whole API (auth, products, barcode lookup, AI identify)
server/test.mjs          end-to-end API test        server/ocr.test.mjs   date-parser test
scripts/dev.mjs          runs API + web together
src/services/api.js      the only file that talks to the backend
src/utils/barcode.js     ZXing barcode decoding     src/utils/ocr.js      OCR + date extraction
src/components/ScanModal.jsx   scan / photo screen
src/Workspace.jsx        main app after sign-in     src/App.jsx           sign-in gate
```

## Deploying
Build with `VITE_API_URL=https://your-api.example.com/api npm run build`, host `dist/` anywhere, run `node server/index.js` on a server, and set `CORS_ORIGIN` to your site's address. Keep `server/data` backed up. For a larger system, swap the JSON file in `server/index.js` for a real database.

## Notes
- Past expiry dates are allowed so you can record items that are already expired.
- Low stock = quantity of 5 or fewer (`LOW_STOCK_LIMIT` in `src/utils/expiry.js`).
- Products from the old browser-only version are not migrated automatically.
