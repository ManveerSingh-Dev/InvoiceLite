import type { InvoiceSummary } from '@invoicelite/shared';
import {
  amountToIndianWords,
  buildSafePdfFilename,
  formatIndianCurrency,
} from './invoice-pdf.helpers';
import { InvoicePdfService } from './invoice-pdf.service';

function makeIssuedInvoice(overrides: Partial<InvoiceSummary> = {}): InvoiceSummary {
  return {
    id: 'inv-11111111-1111-4111-8111-111111111111',
    organizationId: 'org-1',
    clientId: 'client-1',
    invoiceNumber: 'INV-2026-27-0001',
    invoiceDate: '2026-12-24',
    dueDate: '2027-01-08',
    status: 'ISSUED',
    currency: 'INR',
    supplierStateCode: '27',
    supplierGstinSnapshot: '27ABCDE1234F1Z5',
    supplierNameSnapshot: 'Acme Studio Pvt Ltd',
    placeOfSupplyStateCode: '27',
    supplyType: 'INTRA_STATE',
    clientNameSnapshot: 'Kiran Enterprises',
    clientGstinSnapshot: '27AAAAA0000A1Z5',
    clientEmailSnapshot: 'accounts@kiran.in',
    clientAddressSnapshot: '101 MG Road, Mumbai, Maharashtra (27), 400001, IN',
    subtotal: '1000.00',
    lineDiscountTotal: '0.00',
    invoiceDiscount: '0.00',
    discountTotal: '0.00',
    taxableAmount: '1000.00',
    cgstTotal: '90.00',
    sgstTotal: '90.00',
    igstTotal: '0.00',
    totalTax: '180.00',
    grandTotal: '1180.00',
    paidAmount: '0.00',
    outstandingBalance: '1180.00',
    paymentStatus: 'UNPAID',
    notes: 'Thank you for your business.',
    termsAndConditions: 'Payment due within 15 days.',
    finalizedAt: '2026-12-24T10:00:00.000Z',
    cancelledAt: null,
    cancellationReason: null,
    createdById: 'user-1',
    createdAt: '2026-12-24T10:00:00.000Z',
    updatedAt: '2026-12-24T10:00:00.000Z',
    lineItems: [
      {
        id: 'line-1',
        invoiceId: 'inv-11111111-1111-4111-8111-111111111111',
        itemId: 'item-1',
        itemName: 'Web Consulting',
        itemDescription: 'Architecture & GST invoicing advisory',
        itemType: 'SERVICE',
        hsnSacCode: '998314',
        unit: 'hrs',
        quantity: '1.000',
        unitPrice: '1000.00',
        grossAmount: '1000.00',
        discountPercent: '0.00',
        discountAmount: '0.00',
        taxableAmount: '1000.00',
        gstRate: '18.00',
        taxTreatment: 'TAXABLE',
        isTaxInclusive: false,
        cgstAmount: '90.00',
        sgstAmount: '90.00',
        igstAmount: '0.00',
        totalTax: '180.00',
        totalAmount: '1180.00',
        sortOrder: 0,
      },
    ],
    ...overrides,
  };
}

describe('Invoice PDF Helpers & Service (Unit)', () => {
  const pdfService = new InvoicePdfService();

  it('formats Indian Rupee amounts with Indian grouping and symbol', () => {
    expect(formatIndianCurrency('1180.00', 'INR')).toBe('₹1,180.00');
    expect(formatIndianCurrency('123456.78', 'INR')).toBe('₹1,23,456.78');
    expect(formatIndianCurrency('10000000.50', 'INR')).toBe('₹1,00,00,000.50');
    expect(formatIndianCurrency('2500.00', 'USD')).toBe('USD 2,500.00');
  });

  it('converts amounts into Indian words accurately', () => {
    expect(amountToIndianWords('0.00', 'INR')).toBe('Rupees Zero Only');
    expect(amountToIndianWords('1180.00', 'INR')).toBe(
      'Rupees One Thousand One Hundred Eighty Only',
    );
    expect(amountToIndianWords('123456.50', 'INR')).toBe(
      'Rupees One Lakh Twenty Three Thousand Four Hundred Fifty Six and Fifty Paise Only',
    );
    expect(amountToIndianWords('10000000.00', 'INR')).toBe('Rupees One Crore Only');
  });

  it('builds safe filenames without path traversal or header injection characters', () => {
    expect(buildSafePdfFilename('INV-2026-27-0001', 'id-1')).toBe('INV-2026-27-0001.pdf');
    expect(buildSafePdfFilename('../../etc/passwd\r\n', 'id-1')).toBe('----etc-passwd.pdf');
    expect(buildSafePdfFilename(null, '12345678-aaaa')).toBe('invoice-12345678.pdf');
  });

  it('generates a valid PDF buffer for an intra-state issued invoice', async () => {
    const buffer = await pdfService.generateInvoicePdf(makeIssuedInvoice(), {
      email: 'billing@acmestudio.in',
      phone: '+91-9876543210',
    });
    expect(buffer.subarray(0, 5).toString('ascii')).toBe('%PDF-');
    expect(buffer.length).toBeGreaterThan(2000);
  });

  it('generates a valid PDF buffer for an inter-state invoice with empty optional fields', async () => {
    const buffer = await pdfService.generateInvoicePdf(
      makeIssuedInvoice({
        dueDate: null,
        supplierGstinSnapshot: null,
        placeOfSupplyStateCode: '29',
        supplyType: 'INTER_STATE',
        clientGstinSnapshot: null,
        clientEmailSnapshot: null,
        clientAddressSnapshot: null,
        notes: null,
        termsAndConditions: null,
        cgstTotal: '0.00',
        sgstTotal: '0.00',
        igstTotal: '180.00',
      }),
    );
    expect(buffer.subarray(0, 5).toString('ascii')).toBe('%PDF-');
    expect(buffer.length).toBeGreaterThan(1500);
  });

  it('supports long descriptions and multi-page pagination cleanly', async () => {
    const longDescription =
      'Comprehensive full-stack GST invoicing consulting, database schema review, security hardening, and deployment verification across multiple environments. '.repeat(
        3,
      );
    const baseLine = makeIssuedInvoice().lineItems[0]!;
    const manyLines = Array.from({ length: 28 }, (_, idx) => ({
      ...baseLine,
      id: `line-${idx}`,
      itemName: `Deliverable #${idx + 1}`,
      itemDescription: idx % 3 === 0 ? longDescription : 'Standard line item',
      sortOrder: idx,
    }));

    const buffer = await pdfService.generateInvoicePdf(
      makeIssuedInvoice({ lineItems: manyLines }),
    );
    expect(buffer.subarray(0, 5).toString('ascii')).toBe('%PDF-');
    const pdfText = buffer.toString('latin1');
    const pageMatches = pdfText.match(/\/Type \/Page\b/g) ?? [];
    expect(pageMatches.length).toBeGreaterThan(1);
  });
});
