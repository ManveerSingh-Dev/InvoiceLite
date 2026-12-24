import type { Prisma, PrismaClient } from '@prisma/client';

export interface PermissionDefinition {
  readonly key: string;
  readonly description: string;
}

export const PERMISSION_CATALOG = [
  // Clients
  { key: 'client.create', description: 'Create client records' },
  { key: 'client.read', description: 'View client records' },
  { key: 'client.update', description: 'Update client records' },
  { key: 'client.delete', description: 'Delete or archive client records' },

  // Items
  { key: 'item.create', description: 'Create catalog items and services' },
  { key: 'item.read', description: 'View catalog items and services' },
  { key: 'item.update', description: 'Update catalog items and services' },
  { key: 'item.delete', description: 'Delete or archive catalog items' },

  // Invoices
  { key: 'invoice.create', description: 'Create draft invoices' },
  { key: 'invoice.read', description: 'View invoices and tax breakdowns' },
  { key: 'invoice.update', description: 'Update draft invoices' },
  { key: 'invoice.delete', description: 'Void or delete draft invoices' },
  { key: 'invoice.send', description: 'Issue and send invoices to clients' },

  // Payments
  { key: 'payment.read', description: 'View payment records and balances' },
  { key: 'payment.record', description: 'Record incoming payments against invoices' },
  { key: 'payment.update', description: 'Update payment metadata or references' },
  { key: 'payment.void', description: 'Void erroneous payment records' },
  { key: 'payment.delete', description: 'Remove or reverse erroneous payment records' },

  // Reports
  { key: 'report.read', description: 'View revenue, receivables, and GST reports' },

  // Organization
  { key: 'organization.read', description: 'View organization profile and settings' },
  { key: 'organization.update', description: 'Update organization profile and settings' },
  { key: 'organization.members.manage', description: 'Invite, suspend, or remove organization members' },
  { key: 'organization.roles.manage', description: 'Manage organization roles and permission assignments' },

  // Users
  { key: 'user.read', description: 'View member user profiles within the organization' },
  { key: 'user.manage', description: 'Manage user status and access within the organization' },
] as const satisfies readonly PermissionDefinition[];

export type PermissionKey = (typeof PERMISSION_CATALOG)[number]['key'];

export interface StandardRoleTemplate {
  readonly key: 'OWNER' | 'ADMIN' | 'ACCOUNTANT' | 'STAFF';
  readonly name: string;
  readonly description: string;
  readonly permissions: readonly PermissionKey[];
}

const ALL_PERMISSION_KEYS = PERMISSION_CATALOG.map((p) => p.key) as readonly PermissionKey[];

export const STANDARD_ROLE_TEMPLATES: readonly StandardRoleTemplate[] = [
  {
    key: 'OWNER',
    name: 'Owner',
    description: 'Full control over organization, billing, members, and roles',
    permissions: ALL_PERMISSION_KEYS,
  },
  {
    key: 'ADMIN',
    name: 'Admin',
    description: 'Operational and member administration without role-definition control',
    permissions: ALL_PERMISSION_KEYS.filter((key) => key !== 'organization.roles.manage'),
  },
  {
    key: 'ACCOUNTANT',
    name: 'Accountant',
    description: 'Full access to clients, items, invoices, payments, and financial reports',
    permissions: [
      'client.create',
      'client.read',
      'client.update',
      'client.delete',
      'item.create',
      'item.read',
      'item.update',
      'item.delete',
      'invoice.create',
      'invoice.read',
      'invoice.update',
      'invoice.delete',
      'invoice.send',
      'payment.read',
      'payment.record',
      'payment.update',
      'payment.void',
      'payment.delete',
      'report.read',
      'organization.read',
      'user.read',
    ],
  },
  {
    key: 'STAFF',
    name: 'Staff',
    description: 'Day-to-day client, draft invoice, and payment recording access',
    permissions: [
      'client.create',
      'client.read',
      'client.update',
      'item.read',
      'invoice.create',
      'invoice.read',
      'invoice.update',
      'invoice.send',
      'payment.read',
      'payment.record',
      'organization.read',
    ],
  },
] as const;

type DbClient = PrismaClient | Prisma.TransactionClient;

/**
 * Idempotently seeds the global permission catalog.
 * Safe to run repeatedly in any environment; never creates users or organizations.
 */
export async function seedPermissionCatalog(db: DbClient): Promise<void> {
  for (const permission of PERMISSION_CATALOG) {
    await db.permission.upsert({
      where: { key: permission.key },
      update: { description: permission.description },
      create: {
        key: permission.key,
        description: permission.description,
      },
    });
  }
}

/**
 * Idempotently initializes the standard organization-scoped system roles
 * (OWNER, ADMIN, ACCOUNTANT, STAFF) and their RolePermission assignments
 * for a newly created (or existing) organization.
 */
export async function initializeOrganizationRoles(
  db: DbClient,
  organizationId: string,
): Promise<Record<StandardRoleTemplate['key'], string>> {
  const allPermissions = await db.permission.findMany({
    select: { id: true, key: true },
  });
  const permissionIdByKey = new Map(allPermissions.map((p) => [p.key, p.id]));

  const roleIds = {} as Record<StandardRoleTemplate['key'], string>;

  for (const template of STANDARD_ROLE_TEMPLATES) {
    const role = await db.role.upsert({
      where: {
        organizationId_key: {
          organizationId,
          key: template.key,
        },
      },
      update: {
        name: template.name,
        description: template.description,
        isSystem: true,
      },
      create: {
        organizationId,
        key: template.key,
        name: template.name,
        description: template.description,
        isSystem: true,
      },
    });

    roleIds[template.key] = role.id;

    const permissionRows = template.permissions.map((permKey) => {
      const permissionId = permissionIdByKey.get(permKey);
      if (!permissionId) {
        throw new Error(`Missing seeded permission for key "${permKey}"`);
      }
      return {
        roleId: role.id,
        permissionId,
      };
    });

    await db.rolePermission.createMany({
      data: permissionRows,
      skipDuplicates: true,
    });
  }

  return roleIds;
}

/**
 * Idempotently syncs any newly added catalog permissions to existing system roles
 * across all organizations without altering custom roles.
 */
export async function syncStandardRolePermissions(db: DbClient): Promise<void> {
  const allPermissions = await db.permission.findMany({
    select: { id: true, key: true },
  });
  const permissionIdByKey = new Map(allPermissions.map((p) => [p.key, p.id]));

  for (const template of STANDARD_ROLE_TEMPLATES) {
    const existingRoles = await db.role.findMany({
      where: { key: template.key, isSystem: true },
      select: { id: true },
    });
    if (existingRoles.length === 0) {
      continue;
    }

    const data = existingRoles.flatMap((role) =>
      template.permissions.map((permKey) => {
        const permissionId = permissionIdByKey.get(permKey);
        if (!permissionId) {
          throw new Error(`Missing seeded permission for key "${permKey}"`);
        }
        return { roleId: role.id, permissionId };
      }),
    );

    await db.rolePermission.createMany({
      data,
      skipDuplicates: true,
    });
  }
}
