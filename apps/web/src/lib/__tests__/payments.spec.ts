import { describe, expect, it } from 'vitest';
import {
  exceedsOutstandingBalance,
  recordPaymentFormSchema,
} from '../payment-validation';

describe('Payment validation helpers', () => {
  it('accepts valid positive payment details', () => {
    const parsed = recordPaymentFormSchema.safeParse({
      amount: '1500.50',
      paymentDate: '2026-12-24',
      paymentMethod: 'UPI',
      referenceNumber: 'UTR123456',
      notes: 'Partial settlement',
    });
    expect(parsed.success).toBe(true);
  });

  it('rejects zero, negative, and >2 decimal amounts', () => {
    expect(
      recordPaymentFormSchema.safeParse({
        amount: '0',
        paymentDate: '2026-12-24',
        paymentMethod: 'CASH',
      }).success,
    ).toBe(false);

    expect(
      recordPaymentFormSchema.safeParse({
        amount: '-100',
        paymentDate: '2026-12-24',
        paymentMethod: 'CASH',
      }).success,
    ).toBe(false);

    expect(
      recordPaymentFormSchema.safeParse({
        amount: '100.123',
        paymentDate: '2026-12-24',
        paymentMethod: 'CASH',
      }).success,
    ).toBe(false);
  });

  it('detects overpayment against outstanding balance accurately', () => {
    expect(exceedsOutstandingBalance('1000.01', '1000.00')).toBe(true);
    expect(exceedsOutstandingBalance('1000.00', '1000.00')).toBe(false);
    expect(exceedsOutstandingBalance('500.00', '1000.00')).toBe(false);
  });
});
