import { INDIAN_STATES } from '@invoicelite/shared';
import Decimal from 'decimal.js';

const ONES = [
  '',
  'One',
  'Two',
  'Three',
  'Four',
  'Five',
  'Six',
  'Seven',
  'Eight',
  'Nine',
  'Ten',
  'Eleven',
  'Twelve',
  'Thirteen',
  'Fourteen',
  'Fifteen',
  'Sixteen',
  'Seventeen',
  'Eighteen',
  'Nineteen',
];

const TENS = [
  '',
  '',
  'Twenty',
  'Thirty',
  'Forty',
  'Fifty',
  'Sixty',
  'Seventy',
  'Eighty',
  'Ninety',
];

function twoDigitWords(n: number): string {
  if (n === 0) return '';
  if (n < 20) return ONES[n] ?? '';
  const ten = Math.floor(n / 10);
  const one = n % 10;
  return one > 0 ? `${TENS[ten]} ${ONES[one]}` : (TENS[ten] ?? '');
}

function threeDigitWords(n: number): string {
  const hundred = Math.floor(n / 100);
  const rest = n % 100;
  const parts: string[] = [];
  if (hundred > 0) {
    parts.push(`${ONES[hundred]} Hundred`);
  }
  if (rest > 0) {
    parts.push(twoDigitWords(rest));
  }
  return parts.join(' ');
}

/**
 * Formats an integer string using Indian numbering groups (3,2,2,...).
 */
export function formatIndianInteger(intStr: string): string {
  const digits = intStr.replace(/^0+(?=\d)/, '');
  if (digits.length <= 3) {
    return digits;
  }
  const lastThree = digits.slice(-3);
  const remaining = digits.slice(0, -3);
  const groupedRemaining = remaining.replace(/\B(?=(\d{2})+(?!\d))/g, ',');
  return `${groupedRemaining},${lastThree}`;
}

/**
 * Formats a monetary value using Indian Rupee symbol (₹) and Indian grouping for INR,
 * or standard currency prefix for other currencies.
 */
export function formatIndianCurrency(amount: string | number | Decimal, currency = 'INR'): string {
  const dec = new Decimal(amount.toString()).toDecimalPlaces(2, Decimal.ROUND_HALF_UP);
  const isNegative = dec.isNegative();
  const absFixed = dec.abs().toFixed(2);
  const [intPart = '0', decPart = '00'] = absFixed.split('.');
  const formattedInt = formatIndianInteger(intPart);
  const prefix = currency.toUpperCase() === 'INR' ? '₹' : `${currency.toUpperCase()} `;
  return `${isNegative ? '-' : ''}${prefix}${formattedInt}.${decPart}`;
}

/**
 * Converts a non-negative monetary amount into Indian English words (Crore/Lakh/Thousand/Hundred).
 */
export function amountToIndianWords(amount: string | number | Decimal, currency = 'INR'): string {
  const dec = new Decimal(amount.toString()).abs().toDecimalPlaces(2, Decimal.ROUND_HALF_UP);
  const fixed = dec.toFixed(2);
  const [intStr = '0', paiseStr = '00'] = fixed.split('.');

  const whole = BigInt(intStr);
  const paise = Number.parseInt(paiseStr, 10);

  const integerToWords = (num: bigint): string => {
    if (num === 0n) return 'Zero';

    const parts: string[] = [];
    const crore = num / 10000000n;
    const afterCrore = num % 10000000n;
    if (crore > 0n) {
      parts.push(`${integerToWords(crore)} Crore`);
    }

    const lakh = Number(afterCrore / 100000n);
    const afterLakh = Number(afterCrore % 100000n);
    if (lakh > 0) {
      parts.push(`${twoDigitWords(lakh)} Lakh`);
    }

    const thousand = Math.floor(afterLakh / 1000);
    const remainder = afterLakh % 1000;
    if (thousand > 0) {
      parts.push(`${twoDigitWords(thousand)} Thousand`);
    }

    if (remainder > 0) {
      parts.push(threeDigitWords(remainder));
    }

    return parts.join(' ').trim();
  };

  const upperCurrency = currency.toUpperCase();
  const majorUnit = upperCurrency === 'INR' ? 'Rupees' : upperCurrency;
  const minorUnit = upperCurrency === 'INR' ? 'Paise' : 'Cents';

  const wholeWords = integerToWords(whole);
  if (paise > 0) {
    return `${majorUnit} ${wholeWords} and ${twoDigitWords(paise)} ${minorUnit} Only`;
  }
  return `${majorUnit} ${wholeWords} Only`;
}

/**
 * Resolves a 2-digit Indian state code into "State Name (Code)".
 */
export function getIndianStateLabel(stateCode: string): string {
  const match = INDIAN_STATES.find((state) => state.code === stateCode);
  return match ? `${match.name} (${match.code})` : stateCode;
}

/**
 * Builds a safe PDF filename strictly from alphanumeric, dot, underscore, and hyphen characters.
 */
export function buildSafePdfFilename(invoiceNumber: string | null, invoiceId: string): string {
  const base = (invoiceNumber ?? `invoice-${invoiceId.slice(0, 8)}`)
    .trim()
    .replace(/[^A-Za-z0-9._-]/g, '-')
    .replace(/\.{2,}/g, '-');
  const safeBase = base.length > 0 ? base : 'invoice';
  return `${safeBase}.pdf`;
}
