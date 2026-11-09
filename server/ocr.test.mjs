// Unit tests for the OCR date parser.   node server/ocr.test.mjs
import { extractDates } from '../src/utils/ocr.js';
let failed = 0;
const t = (label, text, exp, mfg = '') => {
  const r = extractDates(text);
  const ok = r.expiryDate === exp && r.manufacturingDate === mfg;
  if (!ok) failed += 1;
  console.log(ok ? 'PASS' : 'FAIL', label, ok ? '' : JSON.stringify(r));
};
t('labelled dd/mm/yyyy', 'MFG 12/03/2025  EXP 11/03/2027', '2027-03-11', '2025-03-12');
t('month/year only -> last day', 'Mfd: 03/2025\nExp: 02/2027', '2027-02-28', '2025-03-31');
t('month name', 'Best before 15 Aug 2026', '2026-08-15');
t('MON-YY', 'MFD JAN 2025 EXP DEC 2026', '2026-12-31', '2025-01-31');
t('iso', 'Expiry Date 2027-05-01', '2027-05-01');
t('unlabelled two dates -> latest is expiry', '10.2024 10.2026', '2026-10-31', '2024-10-31');
t('exp then mfg order', 'EXP 06/2028 MFG 07/2025', '2028-06-30', '2025-07-31');
t('no date', 'Paracetamol tablets 500mg', '');
t('invalid date ignored', 'EXP 31/02/2027', '');
console.log(failed ? `${failed} FAILED` : 'All OCR parser checks passed');
process.exit(failed ? 1 : 0);
