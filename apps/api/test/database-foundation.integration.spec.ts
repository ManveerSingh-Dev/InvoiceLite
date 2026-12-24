import crypto from 'node:crypto';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '@prisma/client';
import { Pool } from 'pg';
import {
  PERMISSION_CATALOG,
  initializeOrganizationRoles,
  seedPermissionCatalog,
} from '../src/prisma/permission-catalog';

describe('Database Foundation (Live PostgreSQL Integration)', () => {
  let pool: Pool;
  let prisma: PrismaClient;

  const suffix = crypto.randomUUID().slice(0, 8);
  const createdUserIds: string[] = [];
  const createdOrgIds: string[] = [];

  beforeAll(async () => {
    const connectionString = process.env.DATABASE_URL;
    if (!connectionString) {
      throw new Error('DATABASE_URL is required to run database integration tests.');
    }
    pool = new Pool({ connectionString });
    const adapter = new PrismaPg(pool);
    prisma = new PrismaClient({ adapter });
    await seedPermissionCatalog(prisma);
  });

  afterAll(async () => {
    if (createdOrgIds.length > 0) {
      await prisma.organization.deleteMany({
        where: { id: { in: createdOrgIds } },
      });
    }
    if (createdUserIds.length > 0) {
      await prisma.user.deleteMany({
        where: { id: { in: createdUserIds } },
      });
    }
    await prisma.$disconnect();
    await pool.end();
  });

  it('seeds permission catalog idempotently without duplicates', async () => {
    await seedPermissionCatalog(prisma);
    await seedPermissionCatalog(prisma);

    const count = await prisma.permission.count();
    expect(count).toBe(PERMISSION_CATALOG.length);
  });

  it('enforces unique normalizedEmail for users', async () => {
    const email = `User-${suffix}@Example.com`;
    const user = await prisma.user.create({
      data: {
        name: 'Test User',
        email,
        normalizedEmail: email.toLowerCase(),
        passwordHash: 'argon2id$stub-hash',
      },
    });
    createdUserIds.push(user.id);

    await expect(
      prisma.user.create({
        data: {
          name: 'Duplicate User',
          email: email.toUpperCase(),
          normalizedEmail: email.toLowerCase(),
          passwordHash: 'argon2id$stub-hash-2',
        },
      }),
    ).rejects.toThrow();
  });

  it('enforces unique organization slug and initializes standard roles', async () => {
    const slug = `org-${suffix}`;
    const org = await prisma.organization.create({
      data: {
        name: 'Test Org',
        slug,
      },
    });
    createdOrgIds.push(org.id);

    expect(org.countryCode).toBe('IN');
    expect(org.currency).toBe('INR');
    expect(org.timezone).toBe('Asia/Kolkata');

    const roles = await initializeOrganizationRoles(prisma, org.id);
    expect(Object.keys(roles).sort()).toEqual(['ACCOUNTANT', 'ADMIN', 'OWNER', 'STAFF']);

    const ownerPermissions = await prisma.rolePermission.count({
      where: { roleId: roles.OWNER },
    });
    expect(ownerPermissions).toBe(PERMISSION_CATALOG.length);

    await expect(
      prisma.organization.create({
        data: { name: 'Duplicate Slug Org', slug },
      }),
    ).rejects.toThrow();
  });

  it('prevents duplicate memberships and blocks cross-organization role assignment', async () => {
    const user = await prisma.user.create({
      data: {
        name: 'Member User',
        email: `member-${suffix}@example.com`,
        normalizedEmail: `member-${suffix}@example.com`,
        passwordHash: 'argon2id$stub-hash',
      },
    });
    createdUserIds.push(user.id);

    const orgA = await prisma.organization.create({
      data: { name: 'Org A', slug: `org-a-${suffix}` },
    });
    const orgB = await prisma.organization.create({
      data: { name: 'Org B', slug: `org-b-${suffix}` },
    });
    createdOrgIds.push(orgA.id, orgB.id);

    const rolesA = await initializeOrganizationRoles(prisma, orgA.id);
    const rolesB = await initializeOrganizationRoles(prisma, orgB.id);

    await prisma.organizationMembership.create({
      data: {
        organizationId: orgA.id,
        userId: user.id,
        roleId: rolesA.OWNER,
        joinedAt: new Date(),
      },
    });

    // Duplicate membership in same org must fail
    await expect(
      prisma.organizationMembership.create({
        data: {
          organizationId: orgA.id,
          userId: user.id,
          roleId: rolesA.ADMIN,
        },
      }),
    ).rejects.toThrow();

    // Cross-organization role assignment (Org B membership with Org A roleId) must fail at DB FK level
    await expect(
      prisma.organizationMembership.create({
        data: {
          organizationId: orgB.id,
          userId: user.id,
          roleId: rolesA.OWNER,
        },
      }),
    ).rejects.toThrow();

    // Valid membership in Org B with Org B role succeeds
    const membershipB = await prisma.organizationMembership.create({
      data: {
        organizationId: orgB.id,
        userId: user.id,
        roleId: rolesB.ACCOUNTANT,
      },
    });
    expect(membershipB.organizationId).toBe(orgB.id);
  });

  it('stores hashed refresh tokens with rotation chain and family tracking', async () => {
    const user = await prisma.user.create({
      data: {
        name: 'Session User',
        email: `session-${suffix}@example.com`,
        normalizedEmail: `session-${suffix}@example.com`,
        passwordHash: 'argon2id$stub-hash',
      },
    });
    createdUserIds.push(user.id);

    const familyId = crypto.randomUUID();
    const tokenHash1 = crypto.createHash('sha256').update(`raw-token-1-${suffix}`).digest('hex');
    const tokenHash2 = crypto.createHash('sha256').update(`raw-token-2-${suffix}`).digest('hex');

    const token2 = await prisma.refreshToken.create({
      data: {
        userId: user.id,
        tokenHash: tokenHash2,
        familyId,
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      },
    });

    const token1 = await prisma.refreshToken.create({
      data: {
        userId: user.id,
        tokenHash: tokenHash1,
        familyId,
        replacedByTokenId: token2.id,
        revokedAt: new Date(),
        revokedReason: 'ROTATED',
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      },
    });

    const fetched = await prisma.refreshToken.findUnique({
      where: { id: token1.id },
      include: { replacedByToken: true },
    });

    expect(fetched?.replacedByToken?.id).toBe(token2.id);
    expect(fetched?.familyId).toBe(familyId);
  });
});
