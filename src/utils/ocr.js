// In-browser OCR fallback (Tesseract.js) used when the server has no AI key.
// It can only read text, so it fills in dates (and not the product name).

import { toISODate, isValidDateString } from './expiry.js';

const MONTHS = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
const MON = '(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*';

const fullYear = (y) => (y < 100 ? 2000 + y : y);
const lastDay = (y, m) => new Date(y, m, 0).getDate();

function build(y, m, d) {
  y = fullYear(y);
  const iso = toISODate(new Date(y, m - 1, d));
  return y >= 2000 && y <= 2100 && m >= 1 && m <= 12 && isValidDateString(iso) && new Date(y, m - 1, d).getDate() === d ? iso : null;
}

// Each pattern returns an ISO date (or null). Order matters: more specific patterns first.
const PATTERNS = [
  [/\b(\d{4})[/\-.](\d{1,2})[/\-.](\d{1,2})\b/g, (m) => build(+m[1], +m[2], +m[3])],
  [/\b(\d{1,2})[/\-.\s](\d{1,2})[/\-.\s](\d{4}|\d{2})\b/g, (m) => build(+m[3], +m[2], +m[1])],
  [new RegExp(`\\b(\\d{1,2})[\\s\\-/.]*${MON}[\\s,\\-/.']*(\\d{4}|\\d{2})\\b`, 'gi'), (m) => build(+m[3], MONTHS[m[2].toLowerCase()], +m[1])],
  [new RegExp(`\\b${MON}[\\s,\\-/.']*(\\d{4}|\\d{2})\\b`, 'gi'), (m) => {
    const y = fullYear(+m[2]);
    const mo = MONTHS[m[1].toLowerCase()];
    return build(y, mo, lastDay(y, mo));
  }],
  [/\b(\d{1,2})[/\-.](\d{4})\b/g, (m) => {
    const mo = +m[1];
    return mo >= 1 && mo <= 12 ? build(+m[2], mo, lastDay(+m[2], mo)) : null;
  }],
];

const EXP_LABEL = /(exp(?:iry|iration|ires|\.)?|best\s*before|use\s*by|bb\b)/gi;
const MFG_LABEL = /(mfg|mfd|manufactur\w*|made\s*on|prod(?:uction)?\s*date|pkd|packed)/gi;

function labelPositions(text, regex) {
  const out = [];
  for (const m of text.matchAll(regex)) out.push(m.index + m[0].length);
  return out;
}

/** Finds expiry / manufacturing dates in OCR text. Pure function – safe to unit test. */
export function extractDates(rawText) {
  const text = String(rawText || '').replace(/[|_]/g, ' ');
  const used = [];
  const found = [];
  for (const [regex, toIso] of PATTERNS) {
    for (const m of text.matchAll(regex)) {
      const start = m.index;
      const end = start + m[0].length;
      if (used.some(([a, b]) => start < b && end > a)) continue;
      used.push([start, end]); // consume the text even when invalid, so "31/02/2027" is not re-read as "02/2027"
      const iso = toIso(m);
      if (iso) found.push({ iso, start });
    }
  }
  found.sort((a, b) => a.start - b.start);

  const expEnds = labelPositions(text, EXP_LABEL);
  const mfgEnds = labelPositions(text, MFG_LABEL);
  const labelled = (d, ends) => ends.some((e) => d.start >= e - 1 && d.start - e <= 25);
  let expiry = found.find((d) => labelled(d, expEnds) && !labelled(d, mfgEnds)) || null;
  let mfg = found.find((d) => labelled(d, mfgEnds) && d !== expiry) || null;

  if (!expiry) {
    const rest = found.filter((d) => d !== mfg);
    if (rest.length) expiry = rest.reduce((a, b) => (b.iso > a.iso ? b : a));
  }
  if (!mfg && found.length > 1) {
    const earliest = found.filter((d) => d !== expiry).reduce((a, b) => (b.iso < a.iso ? b : a), found.find((d) => d !== expiry));
    if (earliest && expiry && earliest.iso < expiry.iso) mfg = earliest;
  }
  return { expiryDate: expiry ? expiry.iso : '', manufacturingDate: mfg ? mfg.iso : '' };
}

/** Runs OCR on an image blob and returns the dates found. Loads Tesseract on demand. */
export async function readDatesFromImage(blob, onProgress) {
  const { createWorker } = await import('tesseract.js');
  const worker = await createWorker('eng', 1, {
    logger: (m) => {
      if (onProgress && m.status === 'recognizing text') onProgress(Math.round(m.progress * 100));
    },
  });
  try {
    const { data } = await worker.recognize(blob);
    return { ...extractDates(data.text), text: data.text };
  } finally {
    await worker.terminate();
  }
}

