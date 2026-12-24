import type { PaymentMethod } from '@invoicelite/shared';
import { z } from 'zod';

export const PAYMENT_METHOD_OPTIONS: ReadonlyArray<{
  value: PaymentMethod;
  label: string;
}> = [
  { value: 'UPI', label: 'UPI' },
  { value: 'BANK_TRANSFER', label: 'Bank Transfer' },
  { value: 'CASH', label: 'Cash' },
  { value: 'CHEQUE', label: 'Cheque' },
  { value: 'CARD', label: 'Card' },
  { value: 'OTHER', label: 'Other' },
];

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  UPI: 'UPI',
  BANK_TRANSFER: 'Bank Transfer',
  CASH: 'Cash',
  CHEQUE: 'Cheque',
  CARD: 'Card',
  OTHER: 'Other',
};

export const recordPaymentFormSchema = z.object({
  amount: z
    .string()
    .trim()
    .regex(/^\d+(\.\d{1,2})?$/, 'Enter a valid amount (up to 2 decimal places)')
    .refine((val) => Number(val) > 0, 'Amount must be greater than zero'),
  paymentDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Valid payment date is required'),
  paymentMethod: z.enum(['CASH', 'UPI', 'BANK_TRANSFER', 'CHEQUE', 'CARD', 'OTHER']),
  referenceNumber: z.string().trim().max(120, 'Max 120 characters').optional(),
  notes: z.string().trim().max(1000, 'Max 1000 characters').optional(),
});

export type RecordPaymentFormValues = z.infer<typeof recordPaymentFormSchema>;

export function exceedsOutstandingBalance(amountStr: string, outstandingStr: string): boolean {
  const parsedAmount = Number(amountStr);
  const parsedOutstanding = Number(outstandingStr);
  if (!Number.isFinite(parsedAmount) || !Number.isFinite(parsedOutstanding)) {
    return false;
  }
  return Math.round(parsedAmount * 100) > Math.round(parsedOutstanding * 100);
}
