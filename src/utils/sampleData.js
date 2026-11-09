import { toISODate } from './expiry.js';

// Demo products with expiry dates relative to today, so every status is represented.
const SAMPLES = [
  ['Paracetamol 500mg', 'Medicine', 'Cipla', 24, -12, -700],
  ['Amoxicillin Syrup', 'Medicine', 'Sun Pharma', 3, -2, -500],
  ['Vitamin C Tablets', 'Medicine', 'Himalaya', 40, 0, -400],
  ['Cough Syrup', 'Medicine', 'Dabur', 8, 5, -300],
  ['Aloe Vera Gel', 'Cosmetic', 'Patanjali', 12, 12, -200],
  ['Sunscreen SPF 50', 'Cosmetic', 'Lakmé', 4, 24, -250],
  ['Antacid Powder', 'Medicine', 'Eno', 30, 28, -150],
  ['Vitamin C Face Serum', 'Cosmetic', 'Minimalist', 6, 75, -90],
  ['Moisturizing Cream', 'Cosmetic', 'Nivea', 15, 190, -60],
  ['Matte Lipstick', 'Cosmetic', 'Maybelline', 2, 420, -30],
];

export function buildSampleProducts(now) {
  const shift = (days) => {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + days);
    return toISODate(d);
  };
  return SAMPLES.map(([name, category, brand, quantity, expiryOffset, mfgOffset]) => ({
    name,
    category,
    brand,
    quantity,
    expiryDate: shift(expiryOffset),
    manufacturingDate: shift(mfgOffset),
  }));
}

