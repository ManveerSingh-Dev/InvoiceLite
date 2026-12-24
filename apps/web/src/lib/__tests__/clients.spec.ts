import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, clientsApi, resetApiClientStateForTests } from '../api-client';
import {
  clientFormSchema,
  toClientFormDefaults,
  toClientMutationPayload,
} from '../client-validation';

describe('clientFormSchema & payload helpers', () => {
  it('validates valid Indian GSTIN, PAN, and PIN code', () => {
    const defaults = toClientFormDefaults();
    const parsed = clientFormSchema.safeParse({
      ...defaults,
      name: 'Kiran Enterprises',
      email: 'accounts@kiran.in',
      gstin: '27ABCDE1234F1Z5',
      pan: 'ABCDE1234F',
      stateCode: '27',
      postalCode: '400050',
      countryCode: 'IN',
    });
    expect(parsed.success).toBe(true);
  });

  it('rejects invalid GSTIN, PAN, PIN, and mismatched stateCode', () => {
    const defaults = toClientFormDefaults();
    const bad = clientFormSchema.safeParse({
      ...defaults,
      name: 'Test',
      gstin: 'BADGSTIN',
      pan: 'BADPAN',
      postalCode: '000001',
      countryCode: 'IN',
    });
    expect(bad.success).toBe(false);

    const mismatch = clientFormSchema.safeParse({
      ...defaults,
      name: 'Test',
      gstin: '27ABCDE1234F1Z5',
      stateCode: '29',
    });
    expect(mismatch.success).toBe(false);
  });

  it('normalizes empty optional fields to undefined on create and null on edit', () => {
    const defaults = toClientFormDefaults();
    const createPayload = toClientMutationPayload({ ...defaults, name: '  Acme  ' }, false);
    expect(createPayload.name).toBe('Acme');
    expect(createPayload.gstin).toBeUndefined();

    const editPayload = toClientMutationPayload({ ...defaults, name: 'Acme' }, true);
    expect(editPayload.gstin).toBeNull();
  });
});

describe('clientsApi', () => {
  beforeEach(() => {
    resetApiClientStateForTests();
    vi.restoreAllMocks();
  });

  it('lists clients with search and status query parameters', async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          items: [],
          meta: { total: 0, page: 1, limit: 10, totalPages: 1 },
        }),
        { status: 200 },
      ),
    );
    vi.stubGlobal('fetch', fetchMock);

    await clientsApi.list('org-1', { page: 1, limit: 10, search: 'kiran', status: 'ACTIVE' });

    const calledUrl = fetchMock.mock.calls[0]?.[0] as string;
    expect(calledUrl).toContain('/organizations/org-1/clients?');
    expect(calledUrl).toContain('search=kiran');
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

    await expect(clientsApi.create('org-1', { name: 'Test' })).rejects.toBeInstanceOf(ApiError);
  });
});
