import { BadRequestException } from '@nestjs/common';
import type { InvoicePaymentStatus } from '@invoicelite/shared';
import Decimal from 'decimal.js';

export interface ComputedInvoicePaymentState {
  grandTotal: Decimal;
  paidAmount: Decimal;
  outstandingBalance: Decimal;
  paymentStatus: InvoicePaymentStatus;
}

/**
 * Computes authoritative paid amount, outstanding balance, and payment status
 * from non-voided payment amounts using decimal.js.
 */
export function computeInvoicePaymentState(
  grandTotalInput: Decimal.Value,
  recordedPaymentAmounts: readonly Decimal.Value[],
): ComputedInvoicePaymentState {
  const grandTotal = new Decimal(grandTotalInput).toDecimalPlaces(2, Decimal.ROUND_HALF_UP);
  const paidAmount = recordedPaymentAmounts
    .reduce<Decimal>((sum, amt) => sum.plus(new Decimal(amt)), new Decimal(0))
    .toDecimalPlaces(2, Decimal.ROUND_HALF_UP);

  const outstandingBalance = Decimal.max(
    new Decimal(0),
    grandTotal.minus(paidAmount).toDecimalPlaces(2, Decimal.ROUND_HALF_UP),
  );

  let paymentStatus: InvoicePaymentStatus = 'UNPAID';
  if (paidAmount.gt(0) && outstandingBalance.lte(0)) {
    paymentStatus = 'PAID';
  } else if (paidAmount.gt(0)) {
    paymentStatus = 'PARTIALLY_PAID';
  }

  return {
    grandTotal,
    paidAmount,
    outstandingBalance,
    paymentStatus,
  };
}

/**
 * Validates that a new payment amount is strictly positive and does not exceed outstanding balance.
 */
export function validatePaymentAmount(
  amountInput: Decimal.Value,
  outstandingBalance: Decimal,
): Decimal {
  const amount = new Decimal(amountInput).toDecimalPlaces(2, Decimal.ROUND_HALF_UP);
  if (!amount.isFinite() || amount.lte(0)) {
    throw new BadRequestException('Payment amount must be greater than zero');
  }
  if (amount.gt(outstandingBalance)) {
    throw new BadRequestException(
      `Payment amount (${amount.toFixed(2)}) exceeds outstanding balance (${outstandingBalance.toFixed(2)})`,
    );
  }
  return amount;
}
