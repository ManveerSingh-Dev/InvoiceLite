import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, invoicesApi, resetApiClientStateForTests } from '../api-client';
import {
  invoiceFormSchema,
  toInvoiceFormDefaults,
  toInvoiceMutationPayload,
} from '../invoice-validation';

describe('invoiceFormSchema & payload helpers', () => {
  it('validates valid invoice form with line items', () => {
    const defaults = toInvoiceFormDefaults(null, '27');
    const parsed = invoiceFormSchema.safeParse({
      ...defaults,
      clientId: '11111111-1111-4111-8111-111111111111',
      lineItems: [
        {
          ...defaults.lineItems[0]!,
          itemName: 'Web Consulting',
          quantity: '2',
          unitPrice: '1500.00',
          gstRate: '18',
          taxTreatment: 'TAXABLE',
        },
      ],
    });
    expect(parsed.success).toBe(true);
  });

  it('rejects dueDate earlier than invoiceDate and non-zero GST on EXEMPT lines', () => {
    const defaults = toInvoiceFormDefaults(null, '27');
    const badDate = invoiceFormSchema.safeParse({
      ...defaults,
      clientId: '11111111-1111-4111-8111-111111111111',
      invoiceDate: '2026-12-24',
      dueDate: '2026-12-20',
      lineItems: [
        {
          ...defaults.lineItems[0]!,
          itemName: 'Item',
          unitPrice: '100',
        },
      ],
    });
    expect(badDate.success).toBe(false);

    const badExempt = invoiceFormSchema.safeParse({
      ...defaults,
      clientId: '11111111-1111-4111-8111-111111111111',
      lineItems: [
        {
          ...defaults.lineItems[0]!,
          itemName: 'Exempt Item',
          unitPrice: '100',
          taxTreatment: 'EXEMPT',
          gstRate: '18',
        },
      ],
    });
    expect(badExempt.success).toBe(false);
  });

  it('builds clean mutation payload', () => {
    const defaults = toInvoiceFormDefaults(null, '27');
    const payload = toInvoiceMutationPayload(
      {
        ...defaults,
        clientId: '11111111-1111-4111-8111-111111111111',
        lineItems: [
          {
            ...defaults.lineItems[0]!,
            itemName: '  Design  ',
            quantity: '1',
            unitPrice: '500.00',
          },
        ],
      },
      false,
    );
    expect(payload.lineItems[0]?.itemName).toBe('Design');
    expect(payload.supplierStateCode).toBe('27');
  });
});

describe('invoicesApi', () => {
  beforeEach(() => {
    resetApiClientStateForTests();
    vi.restoreAllMocks();
  });

  it('calls backend /invoices/calculate endpoint with CSRF and credentials', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({ csrfToken: 'c1' }), { status: 200 }))
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            supplyType: 'INTRA_STATE',
            subtotal: '1000.00',
            grandTotal: '1180.00',
          }),
          { status: 200 },
        ),
      );
    vi.stubGlobal('fetch', fetchMock);

    const preview = await invoicesApi.calculate('org-1', {
      supplierStateCode: '27',
      placeOfSupplyStateCode: '27',
      lineItems: [{ itemName: 'Service', quantity: '1', unitPrice: '1000', gstRate: '18' }],
    });
    expect(preview.grandTotal).toBe('1180.00');
  });

  it('surfaces 403 permission error on finalize', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({ csrfToken: 'c1' }), { status: 200 }))
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ message: 'Insufficient permissions' }), { status: 403 }),
      );
    vi.stubGlobal('fetch', fetchMock);

    await expect(invoicesApi.finalize('org-1', 'inv-1')).rejects.toBeInstanceOf(ApiError);
  });
});
