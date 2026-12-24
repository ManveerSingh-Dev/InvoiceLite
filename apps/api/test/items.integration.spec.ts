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

describe('Items & Service Catalog (Live PostgreSQL Integration)', () => {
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

  it('supports product/service CRUD, HSN/SAC & GST validation, Decimal pricing, SKU uniqueness, RBAC, and cross-org isolation', async () => {
    const ownerA = await registerSession('Owner A', `item-ownera-${suffix}@example.com`);
    const staffA = await registerSession('Staff A', `item-staffa-${suffix}@example.com`);
    const ownerB = await registerSession('Owner B', `item-ownerb-${suffix}@example.com`);

    const orgARes = await request(app.getHttpServer())
      .post('/api/v1/organizations')
      .set('Origin', 'http://localhost:3000')
      .set('Cookie', ownerA.cookies)
      .set('X-CSRF-Token', ownerA.csrfToken)
      .send({ name: 'Org A Items' })
      .expect(201);
    const orgAId = orgARes.body.organization.id as string;
    createdOrgIds.push(orgAId);

    const orgBRes = await request(app.getHttpServer())
      .post('/api/v1/organizations')
      .set('Origin', 'http://localhost:3000')
      .set('Cookie', ownerB.cookies)
      .set('X-CSRF-Token', ownerB.csrfToken)
      .send({ name: 'Org B Items' })
      .expect(201);
    const orgBId = orgBRes.body.organization.id as string;
    createdOrgIds.push(orgBId);

    // Invite & accept Staff A (STAFF has item.read, lacks item.create/update/delete)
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

    // 1. Create a PRODUCT with HSN, Decimal price, and GST-inclusive
    const prodRes = await request(app.getHttpServer())
      .post(`/api/v1/organizations/${orgAId}/items`)
      .set('Origin', 'http://localhost:3000')
      .set('Cookie', ownerA.cookies)
      .set('X-CSRF-Token', ownerA.csrfToken)
      .send({
        name: 'USB-C Dock',
        type: 'PRODUCT',
        sku: 'PRD-HUB-01',
        unit: 'pcs',
        unitPrice: '1499.95',
        hsnCode: '847130',
        gstRate: '18',
        taxTreatment: 'TAXABLE',
        isTaxInclusive: true,
      })
      .expect(201);
    const prodId = prodRes.body.id as string;
    expect(prodRes.body.unitPrice).toBe('1499.95');
    expect(prodRes.body.gstRate).toBe('18.00');
    expect(prodRes.body.isTaxInclusive).toBe(true);

    // 2. Create a SERVICE with SAC and GST-exclusive
    const srvRes = await request(app.getHttpServer())
      .post(`/api/v1/organizations/${orgAId}/items`)
      .set('Origin', 'http://localhost:3000')
      .set('Cookie', ownerA.cookies)
      .set('X-CSRF-Token', ownerA.csrfToken)
      .send({
        name: 'Consulting Hour',
        type: 'SERVICE',
        unitPrice: '2500.00',
        sacCode: '998314',
        gstRate: '18',
        taxTreatment: 'TAXABLE',
        isTaxInclusive: false,
      })
      .expect(201);
    const srvId = srvRes.body.id as string;
    expect(srvRes.body.isTaxInclusive).toBe(false);

    // 14 & 8. Exempt & Non-GST items with multiple null SKUs
    await request(app.getHttpServer())
      .post(`/api/v1/organizations/${orgAId}/items`)
      .set('Origin', 'http://localhost:3000')
      .set('Cookie', ownerA.cookies)
      .set('X-CSRF-Token', ownerA.csrfToken)
      .send({
        name: 'Exempt Training',
        type: 'SERVICE',
        unitPrice: '5000.00',
        gstRate: '0',
        taxTreatment: 'EXEMPT',
        status: 'INACTIVE',
      })
      .expect(201);

    await request(app.getHttpServer())
      .post(`/api/v1/organizations/${orgAId}/items`)
      .set('Origin', 'http://localhost:3000')
      .set('Cookie', ownerA.cookies)
      .set('X-CSRF-Token', ownerA.csrfToken)
      .send({
        name: 'Non-GST Item',
        type: 'PRODUCT',
        unitPrice: '100.50',
        gstRate: '0',
        taxTreatment: 'NON_GST',
      })
      .expect(201);

    // 3. Retrieve both
    await request(app.getHttpServer())
      .get(`/api/v1/organizations/${orgAId}/items/${prodId}`)
      .set('Cookie', ownerA.cookies)
      .expect(200);
    await request(app.getHttpServer())
      .get(`/api/v1/organizations/${orgAId}/items/${srvId}`)
      .set('Cookie', ownerA.cookies)
      .expect(200);

    // 4. Update item
    const updRes = await request(app.getHttpServer())
      .patch(`/api/v1/organizations/${orgAId}/items/${srvId}`)
      .set('Origin', 'http://localhost:3000')
      .set('Cookie', ownerA.cookies)
      .set('X-CSRF-Token', ownerA.csrfToken)
      .send({ unitPrice: '3000.25' })
      .expect(200);
    expect(updRes.body.unitPrice).toBe('3000.25');

    // 5 & 6. Search, filter, pagination, sorting
    const searchHsn = await request(app.getHttpServer())
      .get(`/api/v1/organizations/${orgAId}/items?search=847130`)
      .set('Cookie', ownerA.cookies)
      .expect(200);
    expect(searchHsn.body.items).toHaveLength(1);

    const filterType = await request(app.getHttpServer())
      .get(`/api/v1/organizations/${orgAId}/items?type=PRODUCT&status=ACTIVE`)
      .set('Cookie', ownerA.cookies)
      .expect(200);
    expect(filterType.body.items).toHaveLength(2);

    const pageSorted = await request(app.getHttpServer())
      .get(`/api/v1/organizations/${orgAId}/items?page=1&limit=2&sortBy=unitPrice&sortOrder=asc`)
      .set('Cookie', ownerA.cookies)
      .expect(200);
    expect(pageSorted.body.items).toHaveLength(2);
    expect(pageSorted.body.items[0].unitPrice).toBe('100.50');
    expect(pageSorted.body.meta.total).toBe(4);

    // 7. Duplicate SKU in same org -> 409; same SKU in Org B -> 201
    await request(app.getHttpServer())
      .post(`/api/v1/organizations/${orgAId}/items`)
      .set('Origin', 'http://localhost:3000')
      .set('Cookie', ownerA.cookies)
      .set('X-CSRF-Token', ownerA.csrfToken)
      .send({ name: 'Dup SKU', type: 'PRODUCT', sku: 'PRD-HUB-01', unitPrice: '100' })
      .expect(409);

    await request(app.getHttpServer())
      .post(`/api/v1/organizations/${orgBId}/items`)
      .set('Origin', 'http://localhost:3000')
      .set('Cookie', ownerB.cookies)
      .set('X-CSRF-Token', ownerB.csrfToken)
      .send({ name: 'Same SKU Org B', type: 'PRODUCT', sku: 'PRD-HUB-01', unitPrice: '100' })
      .expect(201);

    // 9 & 10. Cross-organization access, update, delete rejected
    await request(app.getHttpServer())
      .get(`/api/v1/organizations/${orgAId}/items/${prodId}`)
      .set('Cookie', ownerB.cookies)
      .expect(403);

    await request(app.getHttpServer())
      .patch(`/api/v1/organizations/${orgBId}/items/${prodId}`)
      .set('Origin', 'http://localhost:3000')
      .set('Cookie', ownerB.cookies)
      .set('X-CSRF-Token', ownerB.csrfToken)
      .send({ name: 'Tamper' })
      .expect(404);

    await request(app.getHttpServer())
      .delete(`/api/v1/organizations/${orgBId}/items/${prodId}`)
      .set('Origin', 'http://localhost:3000')
      .set('Cookie', ownerB.cookies)
      .set('X-CSRF-Token', ownerB.csrfToken)
      .expect(404);

    // 11. Staff can read, cannot create/update/delete
    await request(app.getHttpServer())
      .get(`/api/v1/organizations/${orgAId}/items`)
      .set('Cookie', staffA.cookies)
      .expect(200);

    await request(app.getHttpServer())
      .post(`/api/v1/organizations/${orgAId}/items`)
      .set('Origin', 'http://localhost:3000')
      .set('Cookie', staffA.cookies)
      .set('X-CSRF-Token', staffA.csrfToken)
      .send({ name: 'Staff Item', unitPrice: '100' })
      .expect(403);

    // 12 & 13. Invalid GST rates and HSN/SAC rejected
    await request(app.getHttpServer())
      .post(`/api/v1/organizations/${orgAId}/items`)
      .set('Origin', 'http://localhost:3000')
      .set('Cookie', ownerA.cookies)
      .set('X-CSRF-Token', ownerA.csrfToken)
      .send({ name: 'Bad GST', unitPrice: '100', gstRate: '15' })
      .expect(400);

    await request(app.getHttpServer())
      .post(`/api/v1/organizations/${orgAId}/items`)
      .set('Origin', 'http://localhost:3000')
      .set('Cookie', ownerA.cookies)
      .set('X-CSRF-Token', ownerA.csrfToken)
      .send({ name: 'Bad HSN', type: 'PRODUCT', unitPrice: '100', hsnCode: '12' })
      .expect(400);

    await request(app.getHttpServer())
      .post(`/api/v1/organizations/${orgAId}/items`)
      .set('Origin', 'http://localhost:3000')
      .set('Cookie', ownerA.cookies)
      .set('X-CSRF-Token', ownerA.csrfToken)
      .send({ name: 'Bad SAC', type: 'SERVICE', unitPrice: '100', sacCode: '123456' })
      .expect(400);
  });
});
