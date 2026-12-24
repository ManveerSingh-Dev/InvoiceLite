import { describe, expect, it } from 'vitest';
import { formatCurrencyInr, getDatePresetRange } from '../dashboard-dates';

describe('Dashboard date presets and currency formatting', () => {
  it('computes THIS_MONTH and LAST_MONTH in Asia/Kolkata', () => {
    const now = new Date('2026-12-24T10:00:00.000Z');
    expect(getDatePresetRange('THIS_MONTH', 'Asia/Kolkata', now)).toEqual({
      startDate: '2026-12-01',
      endDate: '2026-12-24',
    });
    expect(getDatePresetRange('LAST_MONTH', 'Asia/Kolkata', now)).toEqual({
      startDate: '2026-11-01',
      endDate: '2026-11-30',
    });
  });

  it('computes Indian Financial Year (Apr 1 - Mar 31) across Jan-Mar and Apr-Dec', () => {
    expect(
      getDatePresetRange('THIS_FY', 'Asia/Kolkata', new Date('2026-12-24T10:00:00.000Z')),
    ).toEqual({
      startDate: '2026-04-01',
      endDate: '2027-03-31',
    });

    expect(
      getDatePresetRange('THIS_FY', 'Asia/Kolkata', new Date('2027-02-15T10:00:00.000Z')),
    ).toEqual({
      startDate: '2026-04-01',
      endDate: '2027-03-31',
    });
  });

  it('formats INR amounts with Indian grouping and ₹ symbol', () => {
    expect(formatCurrencyInr('123456.78', 'INR')).toBe('₹1,23,456.78');
    expect(formatCurrencyInr('0.00', 'INR')).toBe('₹0.00');
  });
});
