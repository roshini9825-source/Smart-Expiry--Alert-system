
import Modal from './Modal.jsx';
import { useEffect, useMemo, useState } from 'react';
import Icon from './Icon.jsx';
import { CATEGORIES, isValidDateString, parseDate, startOfToday } from '../utils/expiry.js';

const PREFILL_KEYS = [
  'name',
  'brand',
  'category',
  'manufacturingDate',
  'expiryDate',
  'barcode',
];

function detectProductCategory(name = '', brand = '', apiCategory = '') {
  const text = `${name} ${brand}`.toLowerCase();
  const category = String(apiCategory || '').trim().toLowerCase();

  const categoryMap = {
    medicine: 'Medicine',
    medicines: 'Medicine',
    cosmetic: 'Cosmetic',
    cosmetics: 'Cosmetic',
    beauty: 'Cosmetic',
    food: 'Food',
    beverage: 'Beverages',
    beverages: 'Beverages',
    grocery: 'Grocery',
    'personal care': 'Personal Care',
    personalcare: 'Personal Care',
    baby: 'Baby Products',
    household: 'Household',
    electronics: 'Electronics',
  };

  if (categoryMap[category]) return categoryMap[category];

  if (/\b(tablet|capsule|paracetamol|ibuprofen|medicine|syrup|antibiotic)\b/.test(text))
    return 'Medicine';

  if (/\b(baby|infant|diaper|nappy)\b/.test(text))
    return 'Baby Products';

  if (/\b(shampoo|soap|toothpaste|toothbrush|conditioner|deodorant|body wash)\b/.test(text))
    return 'Personal Care';

  if (/\b(lipstick|lip balm|mascara|foundation|moisturizer|face cream|sunscreen|perfume|cosmetic)\b/.test(text))
    return 'Cosmetic';

  if (/\b(juice|milk|water|coffee|tea|soft drink|beverage)\b/.test(text))
    return 'Beverages';

  if (/\b(biscuit|cookie|chocolate|snack|bread|rice|noodles|pasta|cereal|chips)\b/.test(text))
    return 'Food';

  if (/\b(detergent|dishwash|cleaner|washing powder|disinfectant)\b/.test(text))
    return 'Household';

  if (/\b(battery|charger|headphone|electronic|cable)\b/.test(text))
    return 'Electronics';

  return CATEGORIES.includes(apiCategory) ? apiCategory : 'General';
}

function pickPrefill(prefill) {
  const out = {};

  for (const k of PREFILL_KEYS) {
    if (prefill && prefill[k]) out[k] = prefill[k];
  }

  if (prefill) {
    out.category = detectProductCategory(
      prefill.name,
      prefill.brand,
      prefill.category
    );
  }

  return out;
}

const EMPTY = {
  name: '',
  category: 'General',
  brand: '',
  quantity: '1',
  manufacturingDate: '',
  expiryDate: '',
  barcode: '',
};


export function validate(f) {
  const e = {};
  const name = f.name.trim();
  if (!name) e.name = 'Product name is required.';
  else if (name.length > 80) e.name = 'Product name must be 80 characters or fewer.';

  if (!CATEGORIES.includes(f.category)) e.category = 'Choose a category.';

  const brand = f.brand.trim();
  if (!brand) e.brand = 'Brand is required.';
  else if (brand.length > 60) e.brand = 'Brand must be 60 characters or fewer.';

  if (f.quantity === '' || f.quantity === null) e.quantity = 'Quantity is required.';
  else if (!/^-?\d+$/.test(String(f.quantity).trim())) e.quantity = 'Enter a whole number.';
  else if (Number(f.quantity) < 0) e.quantity = 'Quantity cannot be negative.';
  else if (Number(f.quantity) > 100000) e.quantity = 'Quantity must be 100000 or less.';

  if (f.manufacturingDate) {
    if (!isValidDateString(f.manufacturingDate)) e.manufacturingDate = 'Enter a valid date.';
    else if (parseDate(f.manufacturingDate) > startOfToday()) e.manufacturingDate = 'Manufacturing date cannot be in the future.';
  }

  if (!f.expiryDate) e.expiryDate = 'Expiry date is required.';
  else if (!isValidDateString(f.expiryDate)) e.expiryDate = 'Enter a valid date.';
  else {
    const year = parseDate(f.expiryDate).getFullYear();
    if (year < 2000 || year > 2100) e.expiryDate = 'Expiry year must be between 2000 and 2100.';
    else if (f.manufacturingDate && !e.manufacturingDate && parseDate(f.expiryDate) <= parseDate(f.manufacturingDate))
      e.expiryDate = 'Expiry date must be after the manufacturing date.';
  }
  return e;
  const barcode = String(f.barcode || '').trim();

  if (barcode && !/^\d{6,14}$/.test(barcode)) {
    e.barcode = 'Barcode must contain 6 to 14 digits.';
  }
}

export default function ProductForm({ product, prefill, onSave, onClose, onScan }) {
  const editing = Boolean(product);
  const [form, setForm] = useState(() =>
    product
  ? {
      name: product.name,
      category: product.category,
      brand: product.brand,
      quantity: String(product.quantity),
      manufacturingDate: product.manufacturingDate || '',
      expiryDate: product.expiryDate,
      barcode: product.barcode || '',
    }
  : { ...EMPTY, ...pickPrefill(prefill) }
    
  );
  useEffect(() => {
    if (!editing && prefill) {
      setForm((current) => ({
        ...current,
        ...pickPrefill(prefill),
      }));
    }
  }, [prefill, editing]);
  const [touched, setTouched] = useState({});
  const [submitted, setSubmitted] = useState(false);
  const [saving, setSaving] = useState(false);
  const errors = useMemo(() => validate(form), [form]);

  const field = (key) => {
    const showError = (touched[key] || submitted) && errors[key];
    return {
      id: `pf-${key}`,
      name: key,
      value: form[key],
      onChange: (e) => setForm((f) => ({ ...f, [key]: e.target.value })),
      onBlur: () => setTouched((t) => ({ ...t, [key]: true })),
      'aria-invalid': showError ? 'true' : 'false',
      'aria-describedby': showError ? `pf-${key}-err` : undefined,
      className: showError ? 'input has-error' : 'input',
    };
  };

  const Err = ({ k }) =>
    (touched[k] || submitted) && errors[k] ? (
      <p className="field-error" id={`pf-${k}-err`} role="alert">
        <Icon name="alert" size={14} /> {errors[k]}
      </p>
    ) : null;

  const submit = async (e) => {
    e.preventDefault();
    setSubmitted(true);
    if (Object.keys(errors).length || saving) return;
    setSaving(true);
    try {
      await onSave({
      name: form.name.trim(),
      category: form.category,
      brand: form.brand.trim(),
      quantity: Number(form.quantity),
      manufacturingDate: form.manufacturingDate || '',
      expiryDate: form.expiryDate,
      barcode: form.barcode || '',
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal title={editing ? 'Edit Product' : 'Add Product'} onClose={onClose}>
      <form onSubmit={submit} noValidate>
        <div className="modal-body form-grid">
          {!editing && prefill && prefill.note && (
            <p className="notice notice-info span-2"><Icon name="info" size={18} /> {prefill.note}</p>
          )}
          {!editing && onScan && (
            <div className="span-2">
              <button type="button" className="btn btn-ghost scan-link" onClick={onScan}>
                <Icon name="barcode" size={18} /> Scan barcode or identify from photo
              </button>
            </div>
          )}
          <div className="field span-2">
            <label htmlFor="pf-name">Product name <span className="req" aria-hidden="true">*</span></label>
            <input type="text" maxLength={80} autoComplete="off" placeholder="e.g. Paracetamol 500mg" data-autofocus {...field('name')} />
            <Err k="name" />
          </div>

          <div className="field">
            <label htmlFor="pf-category">Category <span className="req" aria-hidden="true">*</span></label>
            <select {...field('category')}>
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
            <Err k="category" />
          </div>

          <div className="field">
            <label htmlFor="pf-brand">Brand <span className="req" aria-hidden="true">*</span></label>
            <input type="text" maxLength={60} autoComplete="off" placeholder="e.g. Cipla" {...field('brand')} />
            <Err k="brand" />
          </div>
          <div className="field span-2">
            <label htmlFor="pf-barcode">Barcode (optional)</label>
            <input
              id="pf-barcode"
              name="barcode"
              type="text"
              value={form.barcode || ''}
              onChange={(e) =>
                setForm((f) => ({ ...f, barcode: e.target.value }))
              }
              placeholder="Scan or enter barcode"
            />
          </div>
          <div className="field">
            <label htmlFor="pf-quantity">Quantity <span className="req" aria-hidden="true">*</span></label>
            <input type="number" min="0" step="1" inputMode="numeric" {...field('quantity')} />
            <Err k="quantity" />
          </div>

          <div className="field">
            <label htmlFor="pf-manufacturingDate">Manufacturing date <span className="optional">(optional)</span></label>
            <input type="date" {...field('manufacturingDate')} />
            <Err k="manufacturingDate" />
          </div>

          <div className="field span-2">
            <label htmlFor="pf-expiryDate">Expiry date <span className="req" aria-hidden="true">*</span></label>
            <input type="date" {...field('expiryDate')} />
            <Err k="expiryDate" />
          </div>
        </div>
        <div className="modal-foot">
          <button type="button" className="btn btn-ghost" onClick={onClose}>Cancel</button>
          <button type="submit" className="btn btn-primary" disabled={saving}>
            <Icon name="check" size={18} /> {saving ? 'Saving…' : editing ? 'Save Changes' : 'Add Product'}
          </button>
        </div>
      </form>
    </Modal>
  );
}

