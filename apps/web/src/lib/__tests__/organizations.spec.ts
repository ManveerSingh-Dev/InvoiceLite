import { beforeEach, describe, expect, it, vi } from 'vitest';
import { organizationsApi, resetApiClientStateForTests } from '../api-client';

describe('organizationsApi', () => {
  beforeEach(() => {
    resetApiClientStateForTests();
    vi.restoreAllMocks();
  });

  it('lists organizations with credentials included', async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(
      new Response(
        JSON.stringify([
          {
            organization: { id: 'org-1', name: 'Acme Studio', slug: 'acme-studio' },
            membershipId: 'mem-1',
            role: { id: 'role-1', key: 'OWNER', name: 'Owner', description: null, isSystem: true },
            permissions: ['organization.read', 'organization.update'],
          },
        ]),
        { status: 200 },
      ),
    );
    vi.stubGlobal('fetch', fetchMock);

    const orgs = await organizationsApi.list();
    expect(orgs).toHaveLength(1);
    expect(orgs[0]?.organization.name).toBe('Acme Studio');
    expect(orgs[0]?.permissions).toContain('organization.update');
    expect((fetchMock.mock.calls[0]?.[1] as RequestInit).credentials).toBe('include');
  });

  it('creates an organization with CSRF token', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({ csrfToken: 'csrf-xyz' }), { status: 200 }))
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            organization: { id: 'org-2', name: 'Beta Co', slug: 'beta-co' },
            membershipId: 'mem-2',
            role: { id: 'role-2', key: 'OWNER', name: 'Owner', description: null, isSystem: true },
            permissions: ['organization.read'],
          }),
          { status: 201 },
        ),
      );
    vi.stubGlobal('fetch', fetchMock);

    const created = await organizationsApi.create({ name: 'Beta Co' });
    expect(created.role.key).toBe('OWNER');
    const secondHeaders = (fetchMock.mock.calls[1]?.[1] as RequestInit).headers as Headers;
    expect(secondHeaders.get('X-CSRF-Token')).toBe('csrf-xyz');
  });
});
