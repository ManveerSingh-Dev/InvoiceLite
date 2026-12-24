export interface IndianStateInfo {
  readonly code: string;
  readonly name: string;
  readonly shortCode: string;
}

/**
 * Standard Indian GST tax rate slabs (percentage).
 */
export const GST_RATE_SLABS = [0, 5, 12, 18, 28] as const;

export type GstRateSlab = (typeof GST_RATE_SLABS)[number];

/**
 * Standard 15-character Indian GSTIN format regex.
 * Format: 2-digit state code + 10-char PAN + 1 entity digit + 'Z' + 1 checksum char.
 */
export const GSTIN_REGEX = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/;

/**
 * Indian States and Union Territories with official GST State Codes.
 */
export const INDIAN_STATES: readonly IndianStateInfo[] = [
  { code: '01', name: 'Jammu and Kashmir', shortCode: 'JK' },
  { code: '02', name: 'Himachal Pradesh', shortCode: 'HP' },
  { code: '03', name: 'Punjab', shortCode: 'PB' },
  { code: '04', name: 'Chandigarh', shortCode: 'CH' },
  { code: '05', name: 'Uttarakhand', shortCode: 'UK' },
  { code: '06', name: 'Haryana', shortCode: 'HR' },
  { code: '07', name: 'Delhi', shortCode: 'DL' },
  { code: '08', name: 'Rajasthan', shortCode: 'RJ' },
  { code: '09', name: 'Uttar Pradesh', shortCode: 'UP' },
  { code: '10', name: 'Bihar', shortCode: 'BR' },
  { code: '11', name: 'Sikkim', shortCode: 'SK' },
  { code: '12', name: 'Arunachal Pradesh', shortCode: 'AR' },
  { code: '13', name: 'Nagaland', shortCode: 'NL' },
  { code: '14', name: 'Manipur', shortCode: 'MN' },
  { code: '15', name: 'Mizoram', shortCode: 'MZ' },
  { code: '16', name: 'Tripura', shortCode: 'TR' },
  { code: '17', name: 'Meghalaya', shortCode: 'ML' },
  { code: '18', name: 'Assam', shortCode: 'AS' },
  { code: '19', name: 'West Bengal', shortCode: 'WB' },
  { code: '20', name: 'Jharkhand', shortCode: 'JH' },
  { code: '21', name: 'Odisha', shortCode: 'OD' },
  { code: '22', name: 'Chhattisgarh', shortCode: 'CG' },
  { code: '23', name: 'Madhya Pradesh', shortCode: 'MP' },
  { code: '24', name: 'Gujarat', shortCode: 'GJ' },
  { code: '26', name: 'Dadra and Nagar Haveli and Daman and Diu', shortCode: 'DN' },
  { code: '27', name: 'Maharashtra', shortCode: 'MH' },
  { code: '29', name: 'Karnataka', shortCode: 'KA' },
  { code: '30', name: 'Goa', shortCode: 'GA' },
  { code: '31', name: 'Lakshadweep', shortCode: 'LD' },
  { code: '32', name: 'Kerala', shortCode: 'KL' },
  { code: '33', name: 'Tamil Nadu', shortCode: 'TN' },
  { code: '34', name: 'Puducherry', shortCode: 'PY' },
  { code: '35', name: 'Andaman and Nicobar Islands', shortCode: 'AN' },
  { code: '36', name: 'Telangana', shortCode: 'TS' },
  { code: '37', name: 'Andhra Pradesh', shortCode: 'AP' },
  { code: '38', name: 'Ladakh', shortCode: 'LA' },
  { code: '97', name: 'Other Territory', shortCode: 'OT' },
] as const;

/**
 * Standard 10-character Indian PAN format regex.
 */
export const PAN_REGEX = /^[A-Z]{5}[0-9]{4}[A-Z]{1}$/;

/**
 * Standard 6-digit Indian PIN code regex (cannot start with 0).
 */
export const INDIA_POSTAL_CODE_REGEX = /^[1-9][0-9]{5}$/;

/**
 * Standard Indian HSN code regex (4, 6, or 8 digits).
 */
export const HSN_REGEX = /^[0-9]{4}([0-9]{2})?([0-9]{2})?$/;

/**
 * Standard Indian SAC code regex (6 digits starting with 99).
 */
export const SAC_REGEX = /^99[0-9]{4}$/;

/**
 * Non-negative decimal string with up to 2 decimal places.
 */
export const DECIMAL_PRICE_REGEX = /^(?:0|[1-9]\d*)(?:\.\d{1,2})?$/;

export const TAX_TREATMENTS = ['TAXABLE', 'EXEMPT', 'NIL_RATED', 'NON_GST'] as const;
