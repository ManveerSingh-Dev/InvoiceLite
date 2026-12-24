import { GSTIN_REGEX, INDIAN_STATES } from '../constants/india-gst';
import type { GstSupplyType } from '../types/common';

const VALID_STATE_CODES = new Set(INDIAN_STATES.map((state) => state.code));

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
