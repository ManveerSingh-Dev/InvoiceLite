import { describe, expect, it } from 'vitest';
import { determineGstSupplyType, isValidGstinFormat } from '../utils/gst-helpers';

describe('Indian GST helpers', () => {
  it('validates properly formatted GSTIN with valid state code', () => {
    expect(isValidGstinFormat('27ABCDE1234F1Z5')).toBe(true);
    expect(isValidGstinFormat('07abcde1234f1z5')).toBe(true);
  });

  it('rejects malformed GSTIN or invalid state code', () => {
    expect(isValidGstinFormat('99ABCDE1234F1Z5')).toBe(false);
    expect(isValidGstinFormat('INVALID')).toBe(false);
  });

  it('determines INTRA_STATE when seller and place of supply match', () => {
    expect(determineGstSupplyType('27', '27')).toBe('INTRA_STATE');
  });

  it('determines INTER_STATE when seller and place of supply differ', () => {
    expect(determineGstSupplyType('27', '29')).toBe('INTER_STATE');
  });
});
