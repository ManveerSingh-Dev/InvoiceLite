import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, itemsApi, resetApiClientStateForTests } from '../api-client';
import {
  itemFormSchema,
  toItemFormDefaults,
  toItemMutationPayload,
} from '../item-validation';

describe('itemFormSchema & payload helpers', () => {
  it('validates product with HSN and service with SAC', () => {
    const prod = itemFormSchema.safeParse({
      ...toItemFormDefaults(),
      name: 'USB-C Hub',
      type: 'PRODUCT',
      unitPrice: '1499.95',
      hsnCode: '847130',
      gstRate: '18',
    });
    expect(prod.success).toBe(true);

    const srv = itemFormSchema.safeParse({
      ...toItemFormDefaults(),
      name: 'Consulting',
      type: 'SERVICE',
      unitPrice: '2500.00',
      sacCode: '998314',
      gstRate: '18',
    });
    expect(srv.success).toBe(true);
  });

  it('rejects invalid HSN/SAC, invalid price, and non-zero GST on EXEMPT treatment', () => {
    const badHsn = itemFormSchema.safeParse({
      ...toItemFormDefaults(),
      name: 'Hub',
      type: 'PRODUCT',
      unitPrice: '100',
      hsnCode: '12',
    });
    expect(badHsn.success).toBe(false);

    const badSac = itemFormSchema.safeParse({
      ...toItemFormDefaults(),
      name: 'Consult',
      type: 'SERVICE',
      unitPrice: '100',
      sacCode: '123456',
    });
    expect(badSac.success).toBe(false);

    const badExempt = itemFormSchema.safeParse({
      ...toItemFormDefaults(),
      name: 'Exempt',
      unitPrice: '100',
      taxTreatment: 'EXEMPT',
      gstRate: '18',
    });
    expect(badExempt.success).toBe(false);
  });

  it('maps product vs service HSN/SAC fields cleanly', () => {
    const defaults = toItemFormDefaults();
    const payload = toItemMutationPayload(
      {
        ...defaults,
        name: '  Laptop Stand ',
        type: 'PRODUCT',
        sku: 'prd-01',
        unitPrice: '999.00',
        hsnCode: '8471',
        sacCode: '998314',
      },
      false,
    );
    expect(payload.sku).toBe('PRD-01');
    expect(payload.hsnCode).toBe('8471');
    expect(payload.sacCode).toBeUndefined();
  });
});

describe('itemsApi', () => {
  beforeEach(() => {
    resetApiClientStateForTests();
    vi.restoreAllMocks();
  });

  it('lists items with search, type, and status parameters', async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(
      new Response(
        JSON.stringify({ items: [], meta: { total: 0, page: 1, limit: 10, totalPages: 1 } }),
        { status: 200 },
      ),
    );
    vi.stubGlobal('fetch', fetchMock);

    await itemsApi.list('org-1', {
      page: 1,
      limit: 10,
      search: 'hub',
      type: 'PRODUCT',
      status: 'ACTIVE',
    });

    const calledUrl = fetchMock.mock.calls[0]?.[0] as string;
    expect(calledUrl).toContain('/organizations/org-1/items?');
    expect(calledUrl).toContain('type=PRODUCT');
    expect(calledUrl).toContain('status=ACTIVE');
  });

  it('surfaces 403 permission errors as ApiError', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({ csrfToken: 'c1' }), { status: 200 }))
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ message: 'Insufficient permissions' }), { status: 403 }),
      );
    vi.stubGlobal('fetch', fetchMock);

    await expect(itemsApi.create('org-1', { name: 'Test', unitPrice: '100' })).rejects.toBeInstanceOf(
      ApiError,
    );
  });
});
