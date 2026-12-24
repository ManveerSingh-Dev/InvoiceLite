import { BadRequestException, Injectable } from '@nestjs/common';
import {
  INDIAN_STATES,
  determineGstSupplyType,
  isValidGstRateSlab,
  type GstSupplyType,
  type TaxTreatment,
} from '@invoicelite/shared';
import Decimal from 'decimal.js';

const VALID_STATE_CODES = new Set(INDIAN_STATES.map((s) => s.code));
const HUNDRED = new Decimal(100);
const TWO = new Decimal(2);
const ZERO = new Decimal(0);

export interface GstLineInput {
  quantity: string;
  unitPrice: string;
  discountPercent?: string;
  discountAmount?: string;
  gstRate: string;
  taxTreatment: TaxTreatment;
  isTaxInclusive?: boolean;
}

export interface GstCalculatedLine {
  sortOrder: number;
  quantity: Decimal;
  unitPrice: Decimal;
  grossAmount: Decimal;
  discountPercent: Decimal;
  discountAmount: Decimal;
  taxableAmount: Decimal;
  gstRate: Decimal;
  taxTreatment: TaxTreatment;
  isTaxInclusive: boolean;
  cgstAmount: Decimal;
  sgstAmount: Decimal;
  igstAmount: Decimal;
  totalTax: Decimal;
  totalAmount: Decimal;
}

export interface GstCalculationOutput {
  supplyType: GstSupplyType;
  supplierStateCode: string;
  placeOfSupplyStateCode: string;
  subtotal: Decimal;
  lineDiscountTotal: Decimal;
  invoiceDiscount: Decimal;
  discountTotal: Decimal;
  taxableAmount: Decimal;
  cgstTotal: Decimal;
  sgstTotal: Decimal;
  igstTotal: Decimal;
  totalTax: Decimal;
  grandTotal: Decimal;
  lines: GstCalculatedLine[];
}

function round2(value: Decimal): Decimal {
  return value.toDecimalPlaces(2, Decimal.ROUND_HALF_UP);
}

function parseDecimal(raw: string, fieldName: string): Decimal {
  const trimmed = raw.trim();
  if (!/^-?\d+(?:\.\d+)?$/.test(trimmed)) {
    throw new BadRequestException(`${fieldName} must be a valid decimal number`);
  }
  return new Decimal(trimmed);
}

/**
 * Authoritative Indian GST calculation engine using decimal.js (ROUND_HALF_UP).
 * Never uses native JavaScript floating-point arithmetic for monetary values.
 */
@Injectable()
export class GstCalculatorService {
  calculate(input: {
    supplierStateCode?: string | null;
    placeOfSupplyStateCode?: string | null;
    invoiceDiscount?: string;
    lines: GstLineInput[];
  }): GstCalculationOutput {
    const supplierState = input.supplierStateCode?.trim();
    if (!supplierState || !VALID_STATE_CODES.has(supplierState)) {
      throw new BadRequestException('Valid supplier state code is required for GST calculation');
    }

    const placeOfSupply = input.placeOfSupplyStateCode?.trim();
    if (!placeOfSupply || !VALID_STATE_CODES.has(placeOfSupply)) {
      throw new BadRequestException(
        'Valid place of supply state code is required for GST calculation',
      );
    }

    if (!input.lines || input.lines.length === 0) {
      throw new BadRequestException('Invoice must contain at least one line item');
    }

    const invoiceDiscount = round2(
      input.invoiceDiscount !== undefined
        ? parseDecimal(input.invoiceDiscount, 'invoiceDiscount')
        : ZERO,
    );
    if (invoiceDiscount.isNegative()) {
      throw new BadRequestException('Invoice discount cannot be negative');
    }

    const supplyType = determineGstSupplyType(supplierState, placeOfSupply);

    // Step 1: Compute line gross amounts and line-level discounts
    const preTaxLines = input.lines.map((line, index) => {
      const quantity = parseDecimal(line.quantity, `lines[${index}].quantity`);
      if (!quantity.isPositive()) {
        throw new BadRequestException(`lines[${index}].quantity must be greater than 0`);
      }

      const unitPrice = parseDecimal(line.unitPrice, `lines[${index}].unitPrice`);
      if (unitPrice.isNegative()) {
        throw new BadRequestException(`lines[${index}].unitPrice cannot be negative`);
      }

      if (!isValidGstRateSlab(line.gstRate)) {
        throw new BadRequestException(
          `lines[${index}].gstRate must be one of 0, 5, 12, 18, 28`,
        );
      }
      const gstRate = new Decimal(line.gstRate.trim());

      if (line.taxTreatment !== 'TAXABLE' && !gstRate.isZero()) {
        throw new BadRequestException(
          `lines[${index}].gstRate must be 0 for ${line.taxTreatment} treatment`,
        );
      }

      const isTaxInclusive = Boolean(line.isTaxInclusive);
      const rawLineTotal = quantity.mul(unitPrice);
      const grossAmount =
        isTaxInclusive && line.taxTreatment === 'TAXABLE' && gstRate.gt(ZERO)
          ? round2(rawLineTotal.div(Decimal.add(1, gstRate.div(HUNDRED))))
          : round2(rawLineTotal);

      let discountPercent = ZERO;
      let lineDiscount = ZERO;

      if (line.discountPercent !== undefined && line.discountPercent.trim() !== '') {
        discountPercent = parseDecimal(line.discountPercent, `lines[${index}].discountPercent`);
        if (discountPercent.isNegative() || discountPercent.gt(HUNDRED)) {
          throw new BadRequestException(
            `lines[${index}].discountPercent must be between 0 and 100`,
          );
        }
        lineDiscount = round2(grossAmount.mul(discountPercent).div(HUNDRED));
      } else if (line.discountAmount !== undefined && line.discountAmount.trim() !== '') {
        lineDiscount = round2(parseDecimal(line.discountAmount, `lines[${index}].discountAmount`));
        if (lineDiscount.isNegative()) {
          throw new BadRequestException(`lines[${index}].discountAmount cannot be negative`);
        }
      }

      if (lineDiscount.gt(grossAmount)) {
        throw new BadRequestException(
          `lines[${index}] discount cannot exceed gross line amount`,
        );
      }

      const netBeforeInvoiceDiscount = grossAmount.minus(lineDiscount);

      return {
        sortOrder: index,
        quantity,
        unitPrice,
        grossAmount,
        discountPercent,
        lineDiscount,
        netBeforeInvoiceDiscount,
        gstRate,
        taxTreatment: line.taxTreatment,
        isTaxInclusive,
      };
    });

    // Step 2: Allocate invoice-level discount proportionally across positive net lines
    const totalNetBeforeInvoiceDiscount = preTaxLines.reduce(
      (acc, l) => acc.plus(l.netBeforeInvoiceDiscount),
      ZERO,
    );

    if (invoiceDiscount.gt(totalNetBeforeInvoiceDiscount)) {
      throw new BadRequestException('Invoice discount cannot exceed net subtotal');
    }

    const allocatedInvoiceDiscounts: Decimal[] = preTaxLines.map(() => ZERO);
    if (invoiceDiscount.gt(ZERO) && totalNetBeforeInvoiceDiscount.gt(ZERO)) {
      let remaining = invoiceDiscount;
      let lastPositiveIdx = -1;
      for (let i = 0; i < preTaxLines.length; i++) {
        if (preTaxLines[i]!.netBeforeInvoiceDiscount.gt(ZERO)) {
          lastPositiveIdx = i;
        }
      }

      for (let i = 0; i < preTaxLines.length; i++) {
        const net = preTaxLines[i]!.netBeforeInvoiceDiscount;
        if (net.isZero()) continue;
        if (i === lastPositiveIdx) {
          allocatedInvoiceDiscounts[i] = remaining;
        } else {
          const share = round2(invoiceDiscount.mul(net).div(totalNetBeforeInvoiceDiscount));
          const capped = share.gt(net) ? net : share;
          allocatedInvoiceDiscounts[i] = capped;
          remaining = remaining.minus(capped);
        }
      }
    }

    // Step 3: Compute line-level taxes (CGST+SGST vs IGST) and reconcile totals from rounded lines
    let subtotal = ZERO;
    let lineDiscountTotal = ZERO;
    let taxableTotal = ZERO;
    let cgstTotal = ZERO;
    let sgstTotal = ZERO;
    let igstTotal = ZERO;

    const lines: GstCalculatedLine[] = preTaxLines.map((line, i) => {
      const invDiscountShare = allocatedInvoiceDiscounts[i] ?? ZERO;
      const taxableAmount = round2(line.netBeforeInvoiceDiscount.minus(invDiscountShare));

      let cgstAmount = ZERO;
      let sgstAmount = ZERO;
      let igstAmount = ZERO;

      if (line.taxTreatment === 'TAXABLE' && line.gstRate.gt(ZERO) && taxableAmount.gt(ZERO)) {
        if (supplyType === 'INTRA_STATE') {
          const halfRate = line.gstRate.div(TWO);
          cgstAmount = round2(taxableAmount.mul(halfRate).div(HUNDRED));
          sgstAmount = round2(taxableAmount.mul(halfRate).div(HUNDRED));
        } else {
          igstAmount = round2(taxableAmount.mul(line.gstRate).div(HUNDRED));
        }
      }

      const totalTax = cgstAmount.plus(sgstAmount).plus(igstAmount);
      const totalAmount = taxableAmount.plus(totalTax);

      subtotal = subtotal.plus(line.grossAmount);
      lineDiscountTotal = lineDiscountTotal.plus(line.lineDiscount);
      taxableTotal = taxableTotal.plus(taxableAmount);
      cgstTotal = cgstTotal.plus(cgstAmount);
      sgstTotal = sgstTotal.plus(sgstAmount);
      igstTotal = igstTotal.plus(igstAmount);

      return {
        sortOrder: line.sortOrder,
        quantity: line.quantity,
        unitPrice: round2(line.unitPrice),
        grossAmount: line.grossAmount,
        discountPercent: round2(line.discountPercent),
        discountAmount: line.lineDiscount,
        taxableAmount,
        gstRate: round2(line.gstRate),
        taxTreatment: line.taxTreatment,
        isTaxInclusive: line.isTaxInclusive,
        cgstAmount,
        sgstAmount,
        igstAmount,
        totalTax,
        totalAmount,
      };
    });

    const discountTotal = lineDiscountTotal.plus(invoiceDiscount);
    const totalTax = cgstTotal.plus(sgstTotal).plus(igstTotal);
    const grandTotal = taxableTotal.plus(totalTax);

    return {
      supplyType,
      supplierStateCode: supplierState,
      placeOfSupplyStateCode: placeOfSupply,
      subtotal,
      lineDiscountTotal,
      invoiceDiscount,
      discountTotal,
      taxableAmount: taxableTotal,
      cgstTotal,
      sgstTotal,
      igstTotal,
      totalTax,
      grandTotal,
      lines,
    };
  }
}
