import { formatDate, STATUS_META } from './expiry.js';

// Prevent spreadsheet formula injection and escape quotes.
function cell(value) {
  let s = String(value ?? '');
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return `"${s.replace(/"/g, '""')}"`;
}

export function productsToCSV(items) {
  const header = ['Product Name', 'Category', 'Brand', 'Quantity', 'Manufacturing Date', 'Expiry Date', 'Days Remaining', 'Status'];
  const rows = items.map((p) => [
    p.name,
    p.category,
    p.brand,
    p.quantity,
    p.manufacturingDate ? formatDate(p.manufacturingDate) : '',
    formatDate(p.expiryDate),
    p.days,
    STATUS_META[p.status].label,
  ]);
  return [header, ...rows].map((r) => r.map(cell).join(',')).join('\r\n');
}

export function downloadCSV(items, filename = 'smart-expiry-products.csv') {
  const blob = new Blob(['﻿' + productsToCSV(items)], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

