import { parseDateKey } from './expiry.js';

export const CATEGORIES = ['Medicine', 'Cosmetic'];
export const MIN_YEAR = 1990;
export const MAX_YEAR = 2100;
export const MIN_DATE = `${MIN_YEAR}-01-01`;
export const MAX_DATE = `${MAX_YEAR}-12-31`;

function yearInRange(date) {
  const y = date.getFullYear();
  return y >= MIN_YEAR && y <= MAX_YEAR;
}

/**
 * Validates raw form values (all strings). Returns an object of error messages;
 * an empty object means the form is valid.
 * Past expiry dates ARE allowed (people record products that already expired),
 * but impossible dates, dates before manufacture, and bad quantities are rejected.
 */
export function validateProduct(values, todayDate = new Date()) {
  const errors = {};

  const name = (values.name ?? '').trim();
  if (!name) errors.name = 'Product name is required.';
  else if (name.length < 2) errors.name = 'Product name must be at least 2 characters.';
  else if (name.length > 80) errors.name = 'Product name must be 80 characters or fewer.';

  if (!CATEGORIES.includes(values.category)) errors.category = 'Please select a category.';

  const brand = (values.brand ?? '').trim();
  if (!brand) errors.brand = 'Brand is required.';
  else if (brand.length > 60) errors.brand = 'Brand must be 60 characters or fewer.';

  const qty = String(values.quantity ?? '').trim();
  if (qty === '') {
    errors.quantity = 'Quantity is required.';
  } else if (!/^-?\d+(\.\d+)?$/.test(qty)) {
    errors.quantity = 'Enter a valid number.';
  } else if (parseFloat(qty) < 0) {
    errors.quantity = 'Quantity cannot be negative.';
  } else if (!/^\d+$/.test(qty)) {
    errors.quantity = 'Quantity must be a whole number.';
  } else if (Number(qty) > 1000000) {
    errors.quantity = 'Quantity is too large.';
  }

  const expiry = parseDateKey(values.expiryDate);
  if (!values.expiryDate) {
    errors.expiryDate = 'Expiry date is required.';
  } else if (!expiry) {
    errors.expiryDate = 'Enter a valid expiry date.';
  } else if (!yearInRange(expiry)) {
    errors.expiryDate = `Expiry year must be between ${MIN_YEAR} and ${MAX_YEAR}.`;
  }

  if (values.manufactureDate) {
    const mfg = parseDateKey(values.manufactureDate);
    if (!mfg) {
      errors.manufactureDate = 'Enter a valid manufacturing date.';
    } else if (!yearInRange(mfg)) {
      errors.manufactureDate = `Manufacturing year must be between ${MIN_YEAR} and ${MAX_YEAR}.`;
    } else {
      const todayStart = new Date(todayDate.getFullYear(), todayDate.getMonth(), todayDate.getDate());
      if (mfg.getTime() > todayStart.getTime()) {
        errors.manufactureDate = 'Manufacturing date cannot be in the future.';
      } else if (expiry && !errors.expiryDate && expiry.getTime() <= mfg.getTime()) {
        errors.expiryDate = 'Expiry date must be after the manufacturing date.';
      }
    }
  }

  return errors;
}

