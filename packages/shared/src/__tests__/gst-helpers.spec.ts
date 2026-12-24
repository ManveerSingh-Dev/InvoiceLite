import { describe, expect, it } from 'vitest';
import {
  determineGstSupplyType,
  isValidDecimalPrice,
  isValidGstRateSlab,
  isValidGstinFormat,
  isValidHsnFormat,
  isValidPanFormat,
  isValidPostalCode,
  isValidSacFormat,
} from '../utils/gst-helpers';

describe('Indian GST helpers', () => {
  it('validates properly formatted GSTIN with valid state code', () => {
    expect(isValidGstinFormat('27ABCDE1234F1Z5')).toBe(true);
    expect(isValidGstinFormat('07abcde1234f1z5')).toBe(true);
  });

  it('rejects malformed GSTIN or invalid state code', () => {
    expect(isValidGstinFormat('99ABCDE1234F1Z5')).toBe(false);
    expect(isValidGstinFormat('INVALID')).toBe(false);
  });

  it('validates Indian PAN and postal code formats', () => {
    expect(isValidPanFormat('ABCDE1234F')).toBe(true);
    expect(isValidPanFormat('INVALID')).toBe(false);
    expect(isValidPostalCode('400001', 'IN')).toBe(true);
    expect(isValidPostalCode('000001', 'IN')).toBe(false);
    expect(isValidPostalCode('SW1A 1AA', 'GB')).toBe(true);
  });

  it('validates HSN, SAC, GST rate slabs, and decimal price strings', () => {
    expect(isValidHsnFormat('8471')).toBe(true);
    expect(isValidHsnFormat('84713010')).toBe(true);
    expect(isValidHsnFormat('847')).toBe(false);
    expect(isValidSacFormat('998314')).toBe(true);
    expect(isValidSacFormat('123456')).toBe(false);
    expect(isValidGstRateSlab('18')).toBe(true);
    expect(isValidGstRateSlab('18.00')).toBe(true);
    expect(isValidGstRateSlab('15')).toBe(false);
    expect(isValidDecimalPrice('1500.50')).toBe(true);
    expect(isValidDecimalPrice('-10')).toBe(false);
  });

  it('determines INTRA_STATE when seller and place of supply match', () => {
    expect(determineGstSupplyType('27', '27')).toBe('INTRA_STATE');
  });

  it('determines INTER_STATE when seller and place of supply differ', () => {
    expect(determineGstSupplyType('27', '29')).toBe('INTER_STATE');
  });
});
