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

describe('Clients Management (Live PostgreSQL Integration)', () => {
  let app: INestApplication;
  let prisma: PrismaService;

  const suffix = crypto.randomUUID().slice(0, 8);
  const createdUserIds: string[] = [];
  const createdOrgIds: string[] = [];

  async function registerSession(name: string, email: string) {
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

    createdUserIds.push(res.body.user.id as string);
    const setCookies = res.headers['set-cookie'] as unknown as string[];
    const accessToken = extractCookieValue(setCookies, 'invoicelite_access_token')!;

    return {
      userId: res.body.user.id as string,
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

  it('supports full client CRUD, search, pagination, filtering, GST/PAN validation, RBAC, and cross-org isolation', async () => {
    const ownerA = await registerSession('Owner A', `client-ownera-${suffix}@example.com`);
    const staffA = await registerSession('Staff A', `client-staffa-${suffix}@example.com`);
    const ownerB = await registerSession('Owner B', `client-ownerb-${suffix}@example.com`);

    // Create Org A & Org B
    const orgARes = await request(app.getHttpServer())
      .post('/api/v1/organizations')
      .set('Origin', 'http://localhost:3000')
      .set('Cookie', ownerA.cookies)
      .set('X-CSRF-Token', ownerA.csrfToken)
      .send({ name: 'Org A Clients' })
      .expect(201);
    const orgAId = orgARes.body.organization.id as string;
    createdOrgIds.push(orgAId);

    const orgBRes = await request(app.getHttpServer())
      .post('/api/v1/organizations')
      .set('Origin', 'http://localhost:3000')
      .set('Cookie', ownerB.cookies)
      .set('X-CSRF-Token', ownerB.csrfToken)
      .send({ name: 'Org B Clients' })
      .expect(201);
    const orgBId = orgBRes.body.organization.id as string;
    createdOrgIds.push(orgBId);

    // Invite & accept Staff A in Org A (STAFF lacks client.delete)
    const rolesARes = await request(app.getHttpServer())
      .get(`/api/v1/organizations/${orgAId}/roles`)
      .set('Cookie', ownerA.cookies)
      .expect(200);
    const staffRoleId = rolesARes.body.find((r: { key: string }) => r.key === 'STAFF').id as string;

    const inv = await request(app.getHttpServer())
      .post(`/api/v1/organizations/${orgAId}/members/invite`)
      .set('Origin', 'http://localhost:3000')
      .set('Cookie', ownerA.cookies)
      .set('X-CSRF-Token', ownerA.csrfToken)
      .send({ email: staffA.email, roleId: staffRoleId })
      .expect(201);

    await request(app.getHttpServer())
      .post(`/api/v1/organizations/invitations/${inv.body.member.id}/accept`)
      .set('Origin', 'http://localhost:3000')
      .set('Cookie', staffA.cookies)
      .set('X-CSRF-Token', staffA.csrfToken)
      .expect(200);

    // 10. Invalid GSTIN/PAN rejected
    await request(app.getHttpServer())
      .post(`/api/v1/organizations/${orgAId}/clients`)
      .set('Origin', 'http://localhost:3000')
      .set('Cookie', ownerA.cookies)
      .set('X-CSRF-Token', ownerA.csrfToken)
      .send({ name: 'Bad Tax Client', gstin: 'INVALID123' })
      .expect(400);

    await request(app.getHttpServer())
      .post(`/api/v1/organizations/${orgAId}/clients`)
      .set('Origin', 'http://localhost:3000')
      .set('Cookie', ownerA.cookies)
      .set('X-CSRF-Token', ownerA.csrfToken)
      .send({ name: 'Bad PAN Client', pan: 'BADPAN' })
      .expect(400);

    // 1. Create GST-registered client in Org A
    const c1Res = await request(app.getHttpServer())
      .post(`/api/v1/organizations/${orgAId}/clients`)
      .set('Origin', 'http://localhost:3000')
      .set('Cookie', ownerA.cookies)
      .set('X-CSRF-Token', ownerA.csrfToken)
      .send({
        name: 'Kiran Enterprises',
        clientType: 'BUSINESS',
        email: 'accounts@kiran.in',
        phone: '+91 9820012345',
        gstin: '27ABCDE1234F1Z5',
        pan: 'ABCDE1234F',
        city: 'Mumbai',
        state: 'Maharashtra',
        postalCode: '400050',
        countryCode: 'IN',
      })
      .expect(201);
    const client1Id = c1Res.body.id as string;
    expect(c1Res.body.stateCode).toBe('27');

    // 11. Optional GSTIN & PAN work for individual/unregistered clients (multiple null GSTINs allowed)
    const c2Res = await request(app.getHttpServer())
      .post(`/api/v1/organizations/${orgAId}/clients`)
      .set('Origin', 'http://localhost:3000')
      .set('Cookie', ownerA.cookies)
      .set('X-CSRF-Token', ownerA.csrfToken)
      .send({
        name: 'Riya Freelance',
        clientType: 'INDIVIDUAL',
        email: 'riya@example.com',
        status: 'INACTIVE',
      })
      .expect(201);
    const client2Id = c2Res.body.id as string;

    const c3Res = await request(app.getHttpServer())
      .post(`/api/v1/organizations/${orgAId}/clients`)
      .set('Origin', 'http://localhost:3000')
      .set('Cookie', ownerA.cookies)
      .set('X-CSRF-Token', ownerA.csrfToken)
      .send({
        name: 'Anil Designs',
        clientType: 'INDIVIDUAL',
      })
      .expect(201);
    expect(c3Res.body.gstin).toBeNull();

    // 13. Duplicate GSTIN in same org -> 409; same GSTIN in Org B -> 201
    await request(app.getHttpServer())
      .post(`/api/v1/organizations/${orgAId}/clients`)
      .set('Origin', 'http://localhost:3000')
      .set('Cookie', ownerA.cookies)
      .set('X-CSRF-Token', ownerA.csrfToken)
      .send({
        name: 'Duplicate GSTIN Org A',
        gstin: '27ABCDE1234F1Z5',
      })
      .expect(409);

    await request(app.getHttpServer())
      .post(`/api/v1/organizations/${orgBId}/clients`)
      .set('Origin', 'http://localhost:3000')
      .set('Cookie', ownerB.cookies)
      .set('X-CSRF-Token', ownerB.csrfToken)
      .send({
        name: 'Same GSTIN in Org B',
        gstin: '27ABCDE1234F1Z5',
      })
      .expect(201);

    // 2. Retrieve created client
    const getRes = await request(app.getHttpServer())
      .get(`/api/v1/organizations/${orgAId}/clients/${client1Id}`)
      .set('Cookie', ownerA.cookies)
      .expect(200);
    expect(getRes.body.name).toBe('Kiran Enterprises');

    // 3. Update client
    const patchRes = await request(app.getHttpServer())
      .patch(`/api/v1/organizations/${orgAId}/clients/${client1Id}`)
      .set('Origin', 'http://localhost:3000')
      .set('Cookie', ownerA.cookies)
      .set('X-CSRF-Token', ownerA.csrfToken)
      .send({ city: 'Pune' })
      .expect(200);
    expect(patchRes.body.city).toBe('Pune');

    // 4. Pagination
    const page1 = await request(app.getHttpServer())
      .get(`/api/v1/organizations/${orgAId}/clients?page=1&limit=2`)
      .set('Cookie', ownerA.cookies)
      .expect(200);
    expect(page1.body.items).toHaveLength(2);
    expect(page1.body.meta.total).toBe(3);
    expect(page1.body.meta.totalPages).toBe(2);

    // 5. Search by name, email, and GSTIN
    const byName = await request(app.getHttpServer())
      .get(`/api/v1/organizations/${orgAId}/clients?search=Kiran`)
      .set('Cookie', ownerA.cookies)
      .expect(200);
    expect(byName.body.items).toHaveLength(1);

    const byEmail = await request(app.getHttpServer())
      .get(`/api/v1/organizations/${orgAId}/clients?search=riya@example.com`)
      .set('Cookie', ownerA.cookies)
      .expect(200);
    expect(byEmail.body.items).toHaveLength(1);

    const byGstin = await request(app.getHttpServer())
      .get(`/api/v1/organizations/${orgAId}/clients?search=27ABCDE1234F1Z5`)
      .set('Cookie', ownerA.cookies)
      .expect(200);
    expect(byGstin.body.items).toHaveLength(1);

    // 6. Status filtering
    const inactiveRes = await request(app.getHttpServer())
      .get(`/api/v1/organizations/${orgAId}/clients?status=INACTIVE`)
      .set('Cookie', ownerA.cookies)
      .expect(200);
    expect(inactiveRes.body.items).toHaveLength(1);
    expect(inactiveRes.body.items[0].id).toBe(client2Id);

    // 7 & 8. Cross-organization isolation: Org B cannot read, update, or delete Org A's client
    await request(app.getHttpServer())
      .get(`/api/v1/organizations/${orgAId}/clients/${client1Id}`)
      .set('Cookie', ownerB.cookies)
      .expect(403);

    await request(app.getHttpServer())
      .get(`/api/v1/organizations/${orgBId}/clients/${client1Id}`)
      .set('Cookie', ownerB.cookies)
      .expect(404);

    await request(app.getHttpServer())
      .patch(`/api/v1/organizations/${orgBId}/clients/${client1Id}`)
      .set('Origin', 'http://localhost:3000')
      .set('Cookie', ownerB.cookies)
      .set('X-CSRF-Token', ownerB.csrfToken)
      .send({ name: 'Cross Org Tamper' })
      .expect(404);

    await request(app.getHttpServer())
      .delete(`/api/v1/organizations/${orgBId}/clients/${client1Id}`)
      .set('Origin', 'http://localhost:3000')
      .set('Cookie', ownerB.cookies)
      .set('X-CSRF-Token', ownerB.csrfToken)
      .expect(404);

    // 9. Staff without client.delete receives 403
    await request(app.getHttpServer())
      .delete(`/api/v1/organizations/${orgAId}/clients/${client2Id}`)
      .set('Origin', 'http://localhost:3000')
      .set('Cookie', staffA.cookies)
      .set('X-CSRF-Token', staffA.csrfToken)
      .expect(403);

    // 12. Invalid UUID -> 400; missing client -> 404
    await request(app.getHttpServer())
      .get(`/api/v1/organizations/${orgAId}/clients/not-a-uuid`)
      .set('Cookie', ownerA.cookies)
      .expect(400);

    await request(app.getHttpServer())
      .get(`/api/v1/organizations/${orgAId}/clients/00000000-0000-4000-8000-000000000000`)
      .set('Cookie', ownerA.cookies)
      .expect(404);

    // 14. Deletion by authorized owner succeeds
    await request(app.getHttpServer())
      .delete(`/api/v1/organizations/${orgAId}/clients/${client2Id}`)
      .set('Origin', 'http://localhost:3000')
      .set('Cookie', ownerA.cookies)
      .set('X-CSRF-Token', ownerA.csrfToken)
      .expect(200);

    await request(app.getHttpServer())
      .get(`/api/v1/organizations/${orgAId}/clients/${client2Id}`)
      .set('Cookie', ownerA.cookies)
      .expect(404);
  });
});
