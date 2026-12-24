import { BadRequestException } from '@nestjs/common';
import { GstCalculatorService } from './gst-calculator.service';

describe('GstCalculatorService (20 Indian GST Scenarios)', () => {
  let calc: GstCalculatorService;

  beforeEach(() => {
    calc = new GstCalculatorService();
  });

  it('1. calculates intra-state 5% GST (CGST 2.5% + SGST 2.5%)', () => {
    const res = calc.calculate({
      supplierStateCode: '27',
      placeOfSupplyStateCode: '27',
      lines: [{ quantity: '1', unitPrice: '1000', gstRate: '5', taxTreatment: 'TAXABLE' }],
    });
    expect(res.supplyType).toBe('INTRA_STATE');
    expect(res.cgstTotal.toFixed(2)).toBe('25.00');
    expect(res.sgstTotal.toFixed(2)).toBe('25.00');
    expect(res.igstTotal.toFixed(2)).toBe('0.00');
    expect(res.grandTotal.toFixed(2)).toBe('1050.00');
  });

  it('2. calculates intra-state 12% GST (CGST 6% + SGST 6%)', () => {
    const res = calc.calculate({
      supplierStateCode: '27',
      placeOfSupplyStateCode: '27',
      lines: [{ quantity: '1', unitPrice: '1000', gstRate: '12', taxTreatment: 'TAXABLE' }],
    });
    expect(res.cgstTotal.toFixed(2)).toBe('60.00');
    expect(res.sgstTotal.toFixed(2)).toBe('60.00');
    expect(res.grandTotal.toFixed(2)).toBe('1120.00');
  });

  it('3. calculates intra-state 18% GST (CGST 9% + SGST 9%)', () => {
    const res = calc.calculate({
      supplierStateCode: '27',
      placeOfSupplyStateCode: '27',
      lines: [{ quantity: '1', unitPrice: '1000', gstRate: '18', taxTreatment: 'TAXABLE' }],
    });
    expect(res.cgstTotal.toFixed(2)).toBe('90.00');
    expect(res.sgstTotal.toFixed(2)).toBe('90.00');
    expect(res.totalTax.toFixed(2)).toBe('180.00');
    expect(res.grandTotal.toFixed(2)).toBe('1180.00');
  });

  it('4. calculates inter-state GST (IGST only, CGST/SGST 0)', () => {
    const res = calc.calculate({
      supplierStateCode: '27',
      placeOfSupplyStateCode: '29',
      lines: [{ quantity: '1', unitPrice: '1000', gstRate: '18', taxTreatment: 'TAXABLE' }],
    });
    expect(res.supplyType).toBe('INTER_STATE');
    expect(res.cgstTotal.toFixed(2)).toBe('0.00');
    expect(res.sgstTotal.toFixed(2)).toBe('0.00');
    expect(res.igstTotal.toFixed(2)).toBe('180.00');
    expect(res.grandTotal.toFixed(2)).toBe('1180.00');
  });

  it('5. handles EXEMPT tax treatment with zero GST', () => {
    const res = calc.calculate({
      supplierStateCode: '27',
      placeOfSupplyStateCode: '27',
      lines: [{ quantity: '1', unitPrice: '500', gstRate: '0', taxTreatment: 'EXEMPT' }],
    });
    expect(res.totalTax.toFixed(2)).toBe('0.00');
    expect(res.grandTotal.toFixed(2)).toBe('500.00');
  });

  it('6. handles NIL_RATED tax treatment with zero GST', () => {
    const res = calc.calculate({
      supplierStateCode: '27',
      placeOfSupplyStateCode: '29',
      lines: [{ quantity: '1', unitPrice: '500', gstRate: '0', taxTreatment: 'NIL_RATED' }],
    });
    expect(res.totalTax.toFixed(2)).toBe('0.00');
    expect(res.grandTotal.toFixed(2)).toBe('500.00');
  });

  it('7. handles NON_GST tax treatment with zero GST', () => {
    const res = calc.calculate({
      supplierStateCode: '27',
      placeOfSupplyStateCode: '27',
      lines: [{ quantity: '1', unitPrice: '500', gstRate: '0', taxTreatment: 'NON_GST' }],
    });
    expect(res.totalTax.toFixed(2)).toBe('0.00');
    expect(res.grandTotal.toFixed(2)).toBe('500.00');
  });

  it('8. calculates multiple line items with different GST rates', () => {
    const res = calc.calculate({
      supplierStateCode: '27',
      placeOfSupplyStateCode: '27',
      lines: [
        { quantity: '1', unitPrice: '1000', gstRate: '5', taxTreatment: 'TAXABLE' },
        { quantity: '1', unitPrice: '2000', gstRate: '18', taxTreatment: 'TAXABLE' },
      ],
    });
    expect(res.subtotal.toFixed(2)).toBe('3000.00');
    expect(res.cgstTotal.toFixed(2)).toBe('205.00');
    expect(res.sgstTotal.toFixed(2)).toBe('205.00');
    expect(res.grandTotal.toFixed(2)).toBe('3410.00');
  });

  it('9. calculates fractional quantity multiplications accurately', () => {
    const res = calc.calculate({
      supplierStateCode: '27',
      placeOfSupplyStateCode: '29',
      lines: [{ quantity: '2.5', unitPrice: '400', gstRate: '18', taxTreatment: 'TAXABLE' }],
    });
    expect(res.subtotal.toFixed(2)).toBe('1000.00');
    expect(res.igstTotal.toFixed(2)).toBe('180.00');
    expect(res.grandTotal.toFixed(2)).toBe('1180.00');
  });

  it('10. applies line-level percentage and fixed discounts before GST', () => {
    const res = calc.calculate({
      supplierStateCode: '27',
      placeOfSupplyStateCode: '27',
      lines: [
        {
          quantity: '1',
          unitPrice: '1000',
          discountPercent: '10',
          gstRate: '18',
          taxTreatment: 'TAXABLE',
        },
        {
          quantity: '1',
          unitPrice: '500',
          discountAmount: '100',
          gstRate: '12',
          taxTreatment: 'TAXABLE',
        },
      ],
    });
    expect(res.lineDiscountTotal.toFixed(2)).toBe('200.00');
    expect(res.taxableAmount.toFixed(2)).toBe('1300.00');
    expect(res.cgstTotal.toFixed(2)).toBe('105.00'); // 81 + 24
    expect(res.sgstTotal.toFixed(2)).toBe('105.00');
  });

  it('11. allocates invoice-level discount proportionally across lines before GST', () => {
    const res = calc.calculate({
      supplierStateCode: '27',
      placeOfSupplyStateCode: '29',
      invoiceDiscount: '150',
      lines: [
        { quantity: '1', unitPrice: '1000', gstRate: '18', taxTreatment: 'TAXABLE' },
        { quantity: '1', unitPrice: '500', gstRate: '12', taxTreatment: 'TAXABLE' },
      ],
    });
    expect(res.invoiceDiscount.toFixed(2)).toBe('150.00');
    expect(res.taxableAmount.toFixed(2)).toBe('1350.00');
    // Line 1 taxable: 900 * 18% = 162; Line 2 taxable: 450 * 12% = 54
    expect(res.igstTotal.toFixed(2)).toBe('216.00');
    expect(res.grandTotal.toFixed(2)).toBe('1566.00');
  });

  it('12. preserves decimal precision without JS floating-point drift (0.1 + 0.2)', () => {
    const res = calc.calculate({
      supplierStateCode: '27',
      placeOfSupplyStateCode: '29',
      lines: [
        { quantity: '1', unitPrice: '0.10', gstRate: '0', taxTreatment: 'TAXABLE' },
        { quantity: '1', unitPrice: '0.20', gstRate: '0', taxTreatment: 'TAXABLE' },
      ],
    });
    expect(res.grandTotal.toFixed(2)).toBe('0.30');
  });

  it('13. handles ROUND_HALF_UP rounding edge cases consistently', () => {
    const res = calc.calculate({
      supplierStateCode: '27',
      placeOfSupplyStateCode: '27',
      lines: [{ quantity: '1', unitPrice: '33.33', gstRate: '5', taxTreatment: 'TAXABLE' }],
    });
    // 33.33 * 2.5% = 0.83325 -> 0.83 each
    expect(res.cgstTotal.toFixed(2)).toBe('0.83');
    expect(res.sgstTotal.toFixed(2)).toBe('0.83');
    expect(res.grandTotal.toFixed(2)).toBe('34.99');
  });

  it('14. handles zero-value items cleanly', () => {
    const res = calc.calculate({
      supplierStateCode: '27',
      placeOfSupplyStateCode: '27',
      lines: [{ quantity: '1', unitPrice: '0', gstRate: '18', taxTreatment: 'TAXABLE' }],
    });
    expect(res.grandTotal.toFixed(2)).toBe('0.00');
  });

  it('15. rejects negative quantities, prices, and discounts', () => {
    expect(() =>
      calc.calculate({
        supplierStateCode: '27',
        placeOfSupplyStateCode: '27',
        lines: [{ quantity: '-1', unitPrice: '100', gstRate: '18', taxTreatment: 'TAXABLE' }],
      }),
    ).toThrow(BadRequestException);

    expect(() =>
      calc.calculate({
        supplierStateCode: '27',
        placeOfSupplyStateCode: '27',
        lines: [{ quantity: '1', unitPrice: '-100', gstRate: '18', taxTreatment: 'TAXABLE' }],
      }),
    ).toThrow(BadRequestException);

    expect(() =>
      calc.calculate({
        supplierStateCode: '27',
        placeOfSupplyStateCode: '27',
        invoiceDiscount: '-5',
        lines: [{ quantity: '1', unitPrice: '100', gstRate: '18', taxTreatment: 'TAXABLE' }],
      }),
    ).toThrow(BadRequestException);
  });

  it('16. rejects invalid discount percentages (< 0 or > 100)', () => {
    expect(() =>
      calc.calculate({
        supplierStateCode: '27',
        placeOfSupplyStateCode: '27',
        lines: [
          {
            quantity: '1',
            unitPrice: '100',
            discountPercent: '105',
            gstRate: '18',
            taxTreatment: 'TAXABLE',
          },
        ],
      }),
    ).toThrow(BadRequestException);
  });

  it('17. rejects missing or invalid supplier state code', () => {
    expect(() =>
      calc.calculate({
        supplierStateCode: null,
        placeOfSupplyStateCode: '27',
        lines: [{ quantity: '1', unitPrice: '100', gstRate: '18', taxTreatment: 'TAXABLE' }],
      }),
    ).toThrow(BadRequestException);
  });

  it('18. rejects missing or invalid place of supply state code', () => {
    expect(() =>
      calc.calculate({
        supplierStateCode: '27',
        placeOfSupplyStateCode: '99',
        lines: [{ quantity: '1', unitPrice: '100', gstRate: '18', taxTreatment: 'TAXABLE' }],
      }),
    ).toThrow(BadRequestException);
  });

  it('19. extracts base taxable amount for tax-inclusive item pricing', () => {
    const res = calc.calculate({
      supplierStateCode: '27',
      placeOfSupplyStateCode: '29',
      lines: [
        {
          quantity: '1',
          unitPrice: '1180.00',
          gstRate: '18',
          taxTreatment: 'TAXABLE',
          isTaxInclusive: true,
        },
      ],
    });
    expect(res.taxableAmount.toFixed(2)).toBe('1000.00');
    expect(res.igstTotal.toFixed(2)).toBe('180.00');
    expect(res.grandTotal.toFixed(2)).toBe('1180.00');
  });

  it('20. reconciles header totals strictly as sums of persisted line amounts', () => {
    const res = calc.calculate({
      supplierStateCode: '27',
      placeOfSupplyStateCode: '27',
      invoiceDiscount: '10.00',
      lines: [
        { quantity: '3', unitPrice: '333.33', gstRate: '18', taxTreatment: 'TAXABLE' },
        { quantity: '2', unitPrice: '125.50', gstRate: '12', taxTreatment: 'TAXABLE' },
      ],
    });
    const sumLineTaxable = res.lines.reduce((a, l) => a.plus(l.taxableAmount), res.subtotal.mul(0));
    const sumLineTotal = res.lines.reduce((a, l) => a.plus(l.totalAmount), res.subtotal.mul(0));
    expect(res.taxableAmount.equals(sumLineTaxable)).toBe(true);
    expect(res.grandTotal.equals(sumLineTotal)).toBe(true);
    expect(res.taxableAmount.plus(res.totalTax).equals(res.grandTotal)).toBe(true);
  });
});
