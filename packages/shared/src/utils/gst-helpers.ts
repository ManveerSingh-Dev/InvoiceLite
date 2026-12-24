import {
  DECIMAL_PRICE_REGEX,
  GST_RATE_SLABS,
  GSTIN_REGEX,
  HSN_REGEX,
  INDIA_POSTAL_CODE_REGEX,
  INDIAN_STATES,
  PAN_REGEX,
  SAC_REGEX,
} from '../constants/india-gst';
import type { GstSupplyType } from '../types/common';

const VALID_STATE_CODES = new Set(INDIAN_STATES.map((state) => state.code));
const VALID_GST_RATES = new Set<number>(GST_RATE_SLABS);

/**
 * Validates whether a string matches the 15-character Indian GSTIN format
 * and carries a recognized GST state code prefix.
 */
export function isValidGstinFormat(gstin: string): boolean {
  const normalized = gstin.trim().toUpperCase();
  if (!GSTIN_REGEX.test(normalized)) {
    return false;
  }
  return VALID_STATE_CODES.has(normalized.slice(0, 2));
}

/**
 * Validates whether a string matches the 10-character Indian PAN format.
 */
export function isValidPanFormat(pan: string): boolean {
  return PAN_REGEX.test(pan.trim().toUpperCase());
}

/**
 * Validates postal code format; applies strict 6-digit Indian PIN rules when countryCode is IN.
 */
export function isValidPostalCode(postalCode: string, countryCode = 'IN'): boolean {
  const trimmed = postalCode.trim();
  if (countryCode.trim().toUpperCase() === 'IN') {
    return INDIA_POSTAL_CODE_REGEX.test(trimmed);
  }
  return /^[A-Za-z0-9\s-]{3,20}$/.test(trimmed);
}

/**
 * Validates Indian HSN code format (4, 6, or 8 digits).
 */
export function isValidHsnFormat(hsn: string): boolean {
  return HSN_REGEX.test(hsn.trim());
}

/**
 * Validates Indian SAC code format (6 digits starting with 99).
 */
export function isValidSacFormat(sac: string): boolean {
  return SAC_REGEX.test(sac.trim());
}

/**
 * Validates whether a GST rate matches a standard Indian GST slab (0, 5, 12, 18, 28).
 */
export function isValidGstRateSlab(rate: string | number): boolean {
  const str = String(rate).trim();
  if (!/^\d+(?:\.0{1,2})?$/.test(str)) {
    return false;
  }
  const intVal = Number.parseInt(str.split('.')[0] ?? '', 10);
  return VALID_GST_RATES.has(intVal);
}

/**
 * Validates non-negative decimal price string with up to 2 decimal places.
 */
export function isValidDecimalPrice(price: string): boolean {
  return DECIMAL_PRICE_REGEX.test(price.trim());
}

/**
 * Determines whether a transaction is intra-state (CGST + SGST) or inter-state (IGST)
 * based on seller state code and place-of-supply state code.
 */
export function determineGstSupplyType(
  sellerStateCode: string,
  placeOfSupplyStateCode: string,
): GstSupplyType {
  return sellerStateCode.trim() === placeOfSupplyStateCode.trim()
    ? 'INTRA_STATE'
    : 'INTER_STATE';
}
