import {
  PERMISSION_CATALOG,
  STANDARD_ROLE_TEMPLATES,
  seedPermissionCatalog,
} from './permission-catalog';

describe('Permission Catalog & Standard Role Templates (Schema-Level)', () => {
  it('defines unique, stable permission keys', () => {
    const keys = PERMISSION_CATALOG.map((p) => p.key);
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys).toContain('client.create');
    expect(keys).toContain('invoice.send');
    expect(keys).toContain('organization.roles.manage');
  });

  it('grants OWNER the complete set of organization permissions', () => {
    const owner = STANDARD_ROLE_TEMPLATES.find((r) => r.key === 'OWNER');
    expect(owner).toBeDefined();
    expect(new Set(owner?.permissions)).toEqual(new Set(PERMISSION_CATALOG.map((p) => p.key)));
  });

  it('prevents ADMIN from managing role definitions by default', () => {
    const admin = STANDARD_ROLE_TEMPLATES.find((r) => r.key === 'ADMIN');
    expect(admin).toBeDefined();
    expect(admin?.permissions).not.toContain('organization.roles.manage');
  });

  it('ensures all standard role permissions exist in the permission catalog', () => {
    const validKeys = new Set(PERMISSION_CATALOG.map((p) => p.key));
    for (const template of STANDARD_ROLE_TEMPLATES) {
      for (const perm of template.permissions) {
        expect(validKeys.has(perm)).toBe(true);
      }
    }
  });

  it('seeds permissions idempotently via upsert', async () => {
    const upsert = jest.fn().mockResolvedValue({});
    const mockDb = { permission: { upsert } } as unknown as Parameters<
      typeof seedPermissionCatalog
    >[0];

    await seedPermissionCatalog(mockDb);
    await seedPermissionCatalog(mockDb);

    expect(upsert).toHaveBeenCalledTimes(PERMISSION_CATALOG.length * 2);
  });
});
