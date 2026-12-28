import { z } from 'zod';

/**
 * Money is stored everywhere in integer paise (100 paise = 1 INR).
 */
export const paiseSchema = z
  .number()
  .int('Price must be a whole number of paise')
  .min(0, 'Price cannot be negative')
  .max(100_000_000, 'Price exceeds maximum allowed value'); // ₹10,00,000 cap

const inrFormatterWhole = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
});

const inrFormatterDecimals = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export function formatInr(paise: number): string {
  if (!Number.isFinite(paise) || !Number.isInteger(paise)) {
    throw new RangeError('Expected integer paise value');
  }
  const rupees = paise / 100;
  return paise % 100 === 0 ? inrFormatterWhole.format(rupees) : inrFormatterDecimals.format(rupees);
}

export function rupeesToPaise(rupees: number): number {
  if (!Number.isFinite(rupees) || rupees < 0) {
    throw new RangeError('Rupee amount must be a non-negative finite number');
  }
  return Math.round(rupees * 100);
}

export function paiseToRupees(paise: number): number {
  if (!Number.isFinite(paise) || !Number.isInteger(paise)) {
    throw new RangeError('Expected integer paise value');
  }
  return paise / 100;
}

export function roundPaiseToNearest10Rupees(paise: number): number {
  const step = 1000; // 10 INR = 1000 paise
  return Math.max(0, Math.round(paise / step) * step);
}
