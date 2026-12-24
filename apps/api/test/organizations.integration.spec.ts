process.env.JWT_SECRET = process.env.JWT_SECRET ?? 'test-jwt-secret-at-least-32-chars!!';
process.env.JWT_REFRESH_SECRET =
  process.env.JWT_REFRESH_SECRET ?? 'test-refresh-secret-at-least-32-chars';
process.env.COOKIE_SECRET = process.env.COOKIE_SECRET ?? 'test-cookie-secret-at-least-32-chars';
process.env.CSRF_SECRET = process.env.CSRF_SECRET ?? 'test-csrf-secret-at-least-32-chars';
process.env.WEB_URL = process.env.WEB_URL ?? 'http://localhost:3000';
process.env.THROTTLE_LIMIT = '500';

import crypto from 'node:crypto';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import cookieParser from 'cookie-parser';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { HttpExceptionFilter } from '../src/common/filters/http-exception.filter';
import type { ApiEnv } from '../src/config/env.validation';
import { PrismaService } from '../src/prisma/prisma.service';
import { seedPermissionCatalog } from '../src/prisma/permission-catalog';

function extractCookieValue(setCookieHeaders: string[] | undefined, name: string): string | null {
  if (!setCookieHeaders) return null;
  for (const header of setCookieHeaders) {
    if (header.startsWith(`${name}=`)) {
      return header.split(';')[0]?.slice(name.length + 1) ?? null;
    }
  }
  return null;
}

describe('Organizations, Memberships & RBAC (Live PostgreSQL Integration)', () => {
  let app: INestApplication;
  let prisma: PrismaService;

  const suffix = crypto.randomUUID().slice(0, 8);
  const createdUserIds: string[] = [];
  const createdOrgIds: string[] = [];

  async function registerAndGetSession(name: string, email: string) {
    const csrfRes = await request(app.getHttpServer()).get('/api/v1/auth/csrf').expect(200);
    const csrfToken = csrfRes.body.csrfToken as string;
    const csrfCookie = `invoicelite_csrf_token=${csrfToken}`;

    const res = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .set('Origin', 'http://localhost:3000')
      .set('Cookie', [csrfCookie])
      .set('X-CSRF-Token', csrfToken)
      .send({ name, email, password: 'StrongPassword123!' })
      .expect(201);

    const userId = res.body.user.id as string;
    createdUserIds.push(userId);
    const setCookies = res.headers['set-cookie'] as unknown as string[];
    const accessToken = extractCookieValue(setCookies, 'invoicelite_access_token')!;

    return {
      userId,
      email,
      csrfToken,
      cookies: [csrfCookie, `invoicelite_access_token=${accessToken}`],
    };
  }

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleRef.createNestApplication();
    const configService = app.get(ConfigService<ApiEnv, true>);
    prisma = app.get(PrismaService);
    await seedPermissionCatalog(prisma);

    const allowedOrigin = new URL(configService.get('WEB_URL', { infer: true })).origin;
    app.use(cookieParser(configService.get('COOKIE_SECRET', { infer: true })));
    app.setGlobalPrefix('api/v1');
    app.enableCors({
      origin: (
        requestOrigin: string | undefined,
        callback: (err: Error | null, allow?: boolean | string) => void,
      ) => {
        if (!requestOrigin || requestOrigin === allowedOrigin) {
          callback(null, requestOrigin ?? true);
        } else {
          callback(null, false);
        }
      },
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'X-CSRF-Token', 'X-Organization-Id'],
    });
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    app.useGlobalFilters(new HttpExceptionFilter());

    await app.init();
  });

  afterAll(async () => {
    if (createdOrgIds.length > 0) {
      await prisma.organization.deleteMany({ where: { id: { in: createdOrgIds } } });
    }
    if (createdUserIds.length > 0) {
      await prisma.user.deleteMany({ where: { id: { in: createdUserIds } } });
    }
    if (app) {
      await app.close();
    }
  });

  it('creates organization transactionally, initializes roles, assigns OWNER, and supports multi-org switching', async () => {
    const owner = await registerAndGetSession('Owner One', `owner1-${suffix}@example.com`);

    const org1Res = await request(app.getHttpServer())
      .post('/api/v1/organizations')
      .set('Origin', 'http://localhost:3000')
      .set('Cookie', owner.cookies)
      .set('X-CSRF-Token', owner.csrfToken)
      .send({ name: 'Alpha Studio' })
      .expect(201);

    const org1Id = org1Res.body.organization.id as string;
    createdOrgIds.push(org1Id);
    expect(org1Res.body.role.key).toBe('OWNER');
    expect(org1Res.body.permissions).toContain('organization.roles.manage');

    const rolesRes = await request(app.getHttpServer())
      .get(`/api/v1/organizations/${org1Id}/roles`)
      .set('Cookie', owner.cookies)
      .expect(200);
    expect(rolesRes.body.map((r: { key: string }) => r.key)).toEqual([
      'OWNER',
      'ADMIN',
      'ACCOUNTANT',
      'STAFF',
    ]);

    const org2Res = await request(app.getHttpServer())
      .post('/api/v1/organizations')
      .set('Origin', 'http://localhost:3000')
      .set('Cookie', owner.cookies)
      .set('X-CSRF-Token', owner.csrfToken)
      .send({ name: 'Beta Ventures' })
      .expect(201);
    createdOrgIds.push(org2Res.body.organization.id as string);

    const listRes = await request(app.getHttpServer())
      .get('/api/v1/organizations')
      .set('Cookie', owner.cookies)
      .expect(200);
    expect(listRes.body).toHaveLength(2);
  });

  it('enforces cross-organization isolation, invitation acceptance/rejection, and granular RBAC', async () => {
    const owner = await registerAndGetSession('Org Owner', `orgowner-${suffix}@example.com`);
    const staffUser = await registerAndGetSession('Staff User', `staff-${suffix}@example.com`);
    const outsider = await registerAndGetSession('Outsider', `outsider-${suffix}@example.com`);

    const orgRes = await request(app.getHttpServer())
      .post('/api/v1/organizations')
      .set('Origin', 'http://localhost:3000')
      .set('Cookie', owner.cookies)
      .set('X-CSRF-Token', owner.csrfToken)
      .send({ name: 'Gamma Corp' })
      .expect(201);
    const orgId = orgRes.body.organization.id as string;
    createdOrgIds.push(orgId);

    const otherOrgRes = await request(app.getHttpServer())
      .post('/api/v1/organizations')
      .set('Origin', 'http://localhost:3000')
      .set('Cookie', outsider.cookies)
      .set('X-CSRF-Token', outsider.csrfToken)
      .send({ name: 'Outsider Corp' })
      .expect(201);
    const otherOrgId = otherOrgRes.body.organization.id as string;
    createdOrgIds.push(otherOrgId);

    // Outsider cannot access Gamma Corp
    await request(app.getHttpServer())
      .get(`/api/v1/organizations/${orgId}`)
      .set('Cookie', outsider.cookies)
      .expect(403);

    const rolesRes = await request(app.getHttpServer())
      .get(`/api/v1/organizations/${orgId}/roles`)
      .set('Cookie', owner.cookies)
      .expect(200);
    const ownerRoleId = rolesRes.body.find((r: { key: string }) => r.key === 'OWNER').id as string;
    const staffRoleId = rolesRes.body.find((r: { key: string }) => r.key === 'STAFF').id as string;

    // Other org's role cannot be assigned into Gamma Corp
    const otherRolesRes = await request(app.getHttpServer())
      .get(`/api/v1/organizations/${otherOrgId}/roles`)
      .set('Cookie', outsider.cookies)
      .expect(200);
    const otherStaffRoleId = otherRolesRes.body.find((r: { key: string }) => r.key === 'STAFF')
      .id as string;

    await request(app.getHttpServer())
      .post(`/api/v1/organizations/${orgId}/members/invite`)
      .set('Origin', 'http://localhost:3000')
      .set('Cookie', owner.cookies)
      .set('X-CSRF-Token', owner.csrfToken)
      .send({ email: staffUser.email, roleId: otherStaffRoleId })
      .expect(404);

    // Cannot invite directly as OWNER
    await request(app.getHttpServer())
      .post(`/api/v1/organizations/${orgId}/members/invite`)
      .set('Origin', 'http://localhost:3000')
      .set('Cookie', owner.cookies)
      .set('X-CSRF-Token', owner.csrfToken)
      .send({ email: staffUser.email, roleId: ownerRoleId })
      .expect(403);

    // Invite staffUser as STAFF
    const inviteRes = await request(app.getHttpServer())
      .post(`/api/v1/organizations/${orgId}/members/invite`)
      .set('Origin', 'http://localhost:3000')
      .set('Cookie', owner.cookies)
      .set('X-CSRF-Token', owner.csrfToken)
      .send({ email: staffUser.email, roleId: staffRoleId })
      .expect(201);
    const staffMembershipId = inviteRes.body.member.id as string;

    // Duplicate invitation rejected
    await request(app.getHttpServer())
      .post(`/api/v1/organizations/${orgId}/members/invite`)
      .set('Origin', 'http://localhost:3000')
      .set('Cookie', owner.cookies)
      .set('X-CSRF-Token', owner.csrfToken)
      .send({ email: staffUser.email, roleId: staffRoleId })
      .expect(409);

    // Invited user cannot access org before accepting
    await request(app.getHttpServer())
      .get(`/api/v1/organizations/${orgId}`)
      .set('Cookie', staffUser.cookies)
      .expect(403);

    // Staff accepts invitation
    await request(app.getHttpServer())
      .post(`/api/v1/organizations/invitations/${staffMembershipId}/accept`)
      .set('Origin', 'http://localhost:3000')
      .set('Cookie', staffUser.cookies)
      .set('X-CSRF-Token', staffUser.csrfToken)
      .expect(200);

    // Staff can read organization, but cannot update settings or view/manage members
    await request(app.getHttpServer())
      .get(`/api/v1/organizations/${orgId}`)
      .set('Cookie', staffUser.cookies)
      .expect(200);

    await request(app.getHttpServer())
      .patch(`/api/v1/organizations/${orgId}`)
      .set('Origin', 'http://localhost:3000')
      .set('Cookie', staffUser.cookies)
      .set('X-CSRF-Token', staffUser.csrfToken)
      .send({ name: 'Hacked Name' })
      .expect(403);

    await request(app.getHttpServer())
      .get(`/api/v1/organizations/${orgId}/members`)
      .set('Cookie', staffUser.cookies)
      .expect(403);

    // Suspend staff member -> access rejected
    await request(app.getHttpServer())
      .patch(`/api/v1/organizations/${orgId}/members/${staffMembershipId}`)
      .set('Origin', 'http://localhost:3000')
      .set('Cookie', owner.cookies)
      .set('X-CSRF-Token', owner.csrfToken)
      .send({ status: 'SUSPENDED' })
      .expect(200);

    await request(app.getHttpServer())
      .get(`/api/v1/organizations/${orgId}`)
      .set('Cookie', staffUser.cookies)
      .expect(403);

    // Invitation rejection flow
    const rejectInv = await request(app.getHttpServer())
      .post(`/api/v1/organizations/${orgId}/members/invite`)
      .set('Origin', 'http://localhost:3000')
      .set('Cookie', owner.cookies)
      .set('X-CSRF-Token', owner.csrfToken)
      .send({ email: outsider.email, roleId: staffRoleId })
      .expect(201);

    await request(app.getHttpServer())
      .post(`/api/v1/organizations/invitations/${rejectInv.body.member.id}/reject`)
      .set('Origin', 'http://localhost:3000')
      .set('Cookie', outsider.cookies)
      .set('X-CSRF-Token', outsider.csrfToken)
      .expect(200);
  });

  it('protects last OWNER (including concurrent removal attempts) and supports explicit ownership transfer', async () => {
    const owner = await registerAndGetSession('Sole Owner', `sole-${suffix}@example.com`);
    const adminUser = await registerAndGetSession('Co Admin', `coadmin-${suffix}@example.com`);

    const orgRes = await request(app.getHttpServer())
      .post('/api/v1/organizations')
      .set('Origin', 'http://localhost:3000')
      .set('Cookie', owner.cookies)
      .set('X-CSRF-Token', owner.csrfToken)
      .send({ name: 'Delta Co' })
      .expect(201);
    const orgId = orgRes.body.organization.id as string;
    const ownerMembershipId = orgRes.body.membershipId as string;
    createdOrgIds.push(orgId);

    const rolesRes = await request(app.getHttpServer())
      .get(`/api/v1/organizations/${orgId}/roles`)
      .set('Cookie', owner.cookies)
      .expect(200);
    const adminRoleId = rolesRes.body.find((r: { key: string }) => r.key === 'ADMIN').id as string;

    // Cannot suspend or remove the sole OWNER
    await request(app.getHttpServer())
      .patch(`/api/v1/organizations/${orgId}/members/${ownerMembershipId}`)
      .set('Origin', 'http://localhost:3000')
      .set('Cookie', owner.cookies)
      .set('X-CSRF-Token', owner.csrfToken)
      .send({ status: 'SUSPENDED' })
      .expect(400);

    // Concurrent removal attempts on sole OWNER both fail safely
    const [del1, del2] = await Promise.all([
      request(app.getHttpServer())
        .delete(`/api/v1/organizations/${orgId}/members/${ownerMembershipId}`)
        .set('Origin', 'http://localhost:3000')
        .set('Cookie', owner.cookies)
        .set('X-CSRF-Token', owner.csrfToken),
      request(app.getHttpServer())
        .delete(`/api/v1/organizations/${orgId}/members/${ownerMembershipId}`)
        .set('Origin', 'http://localhost:3000')
        .set('Cookie', owner.cookies)
        .set('X-CSRF-Token', owner.csrfToken),
    ]);
    expect(del1.status).toBe(400);
    expect(del2.status).toBe(400);

    // Invite & accept Admin
    const inv = await request(app.getHttpServer())
      .post(`/api/v1/organizations/${orgId}/members/invite`)
      .set('Origin', 'http://localhost:3000')
      .set('Cookie', owner.cookies)
      .set('X-CSRF-Token', owner.csrfToken)
      .send({ email: adminUser.email, roleId: adminRoleId })
      .expect(201);
    const adminMembershipId = inv.body.member.id as string;

    await request(app.getHttpServer())
      .post(`/api/v1/organizations/invitations/${adminMembershipId}/accept`)
      .set('Origin', 'http://localhost:3000')
      .set('Cookie', adminUser.cookies)
      .set('X-CSRF-Token', adminUser.csrfToken)
      .expect(200);

    // ADMIN lacks organization.roles.manage -> cannot call transfer-ownership
    await request(app.getHttpServer())
      .post(`/api/v1/organizations/${orgId}/transfer-ownership`)
      .set('Origin', 'http://localhost:3000')
      .set('Cookie', adminUser.cookies)
      .set('X-CSRF-Token', adminUser.csrfToken)
      .send({ targetMembershipId: adminMembershipId })
      .expect(403);

    // OWNER transfers ownership to adminUser -> adminUser becomes OWNER, previous owner becomes ADMIN
    await request(app.getHttpServer())
      .post(`/api/v1/organizations/${orgId}/transfer-ownership`)
      .set('Origin', 'http://localhost:3000')
      .set('Cookie', owner.cookies)
      .set('X-CSRF-Token', owner.csrfToken)
      .send({ targetMembershipId: adminMembershipId })
      .expect(200);

    const updatedOrgForNewOwner = await request(app.getHttpServer())
      .get(`/api/v1/organizations/${orgId}`)
      .set('Cookie', adminUser.cookies)
      .expect(200);
    expect(updatedOrgForNewOwner.body.role.key).toBe('OWNER');

    const updatedOrgForPrevOwner = await request(app.getHttpServer())
      .get(`/api/v1/organizations/${orgId}`)
      .set('Cookie', owner.cookies)
      .expect(200);
    expect(updatedOrgForPrevOwner.body.role.key).toBe('ADMIN');
  });
});
