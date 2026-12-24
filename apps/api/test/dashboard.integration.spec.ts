process.env.JWT_SECRET = process.env.JWT_SECRET ?? 'test-jwt-secret-at-least-32-chars!!';
process.env.JWT_REFRESH_SECRET =
  process.env.JWT_REFRESH_SECRET ?? 'test-refresh-secret-at-least-32-chars';
process.env.COOKIE_SECRET = process.env.COOKIE_SECRET ?? 'test-cookie-secret-at-least-32-chars';
process.env.CSRF_SECRET = process.env.CSRF_SECRET ?? 'test-csrf-secret-at-least-32-chars';
process.env.WEB_URL = process.env.WEB_URL ?? 'http://localhost:3000';
process.env.THROTTLE_LIMIT = '500';

import { type INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '@prisma/client';
import cookieParser from 'cookie-parser';
import { Pool } from 'pg';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import {
  seedPermissionCatalog,
  syncStandardRolePermissions,
} from '../src/prisma/permission-catalog';

jest.setTimeout(30000);

interface AuthSession {
  cookies: string[];
  csrfToken: string;
}

async function registerAndLogin(
  app: INestApplication,
  email: string,
  name: string,
): Promise<AuthSession> {
  const csrfRes = await request(app.getHttpServer()).get('/api/v1/auth/csrf').expect(200);
  const csrfToken = csrfRes.body.csrfToken as string;
  const csrfCookies = csrfRes.headers['set-cookie'] as unknown as string[];

  const regRes = await request(app.getHttpServer())
    .post('/api/v1/auth/register')
    .set('Origin', 'http://localhost:3000')
    .set('Cookie', csrfCookies)
    .set('X-CSRF-Token', csrfToken)
    .send({ name, email, password: 'Password123!' })
    .expect(201);

  return {
    cookies: [...csrfCookies, ...(regRes.headers['set-cookie'] as unknown as string[])],
    csrfToken,
  };
}

describe('Dashboard & Analytics (Live PostgreSQL Integration)', () => {
  let app: INestApplication;
  let prisma: PrismaClient;
  let pool: Pool;
  const createdOrgIds: string[] = [];
  const createdUserEmails: string[] = [];

  beforeAll(async () => {
    const connectionString = process.env.DATABASE_URL;
    if (!connectionString) {
      throw new Error('DATABASE_URL is required for integration tests.');
    }

    pool = new Pool({ connectionString });
    prisma = new PrismaClient({ adapter: new PrismaPg(pool) });
    await seedPermissionCatalog(prisma);
    await syncStandardRolePermissions(prisma);

    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleRef.createNestApplication();
    app.setGlobalPrefix('api/v1');
    app.use(cookieParser());
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    await app.init();
  });

  afterAll(async () => {
    if (createdOrgIds.length > 0) {
      await prisma.payment.deleteMany({
        where: { organizationId: { in: createdOrgIds } },
      });
      await prisma.invoice.deleteMany({
        where: { organizationId: { in: createdOrgIds } },
      });
      await prisma.client.deleteMany({
        where: { organizationId: { in: createdOrgIds } },
      });
      await prisma.organization.deleteMany({
        where: { id: { in: createdOrgIds } },
      });
    }
    if (createdUserEmails.length > 0) {
      await prisma.user.deleteMany({
        where: { normalizedEmail: { in: createdUserEmails.map((e) => e.toLowerCase()) } },
      });
    }
    await app?.close();
    await prisma.$disconnect();
    await pool.end();
  });

  it('aggregates KPIs, charts, top clients, overdue, voided-payment exclusion, date filtering, and enforces RBAC + tenant isolation', async () => {
    const ts = Date.now();
    const ownerEmail = `dash-owner-${ts}@example.com`;
    const staffEmail = `dash-staff-${ts}@example.com`;
    const otherEmail = `dash-other-${ts}@example.com`;
    createdUserEmails.push(ownerEmail, staffEmail, otherEmail);

    const owner = await registerAndLogin(app, ownerEmail, 'Dash Owner');
    const staff = await registerAndLogin(app, staffEmail, 'Dash Staff');
    const other = await registerAndLogin(app, otherEmail, 'Dash Other');

    const orgARes = await request(app.getHttpServer())
      .post('/api/v1/organizations')
      .set('Origin', 'http://localhost:3000')
      .set('Cookie', owner.cookies)
      .set('X-CSRF-Token', owner.csrfToken)
      .send({ name: `Dash Org A ${ts}`, stateCode: '27' })
      .expect(201);
    const orgAId = orgARes.body.organization.id as string;
    createdOrgIds.push(orgAId);

    const orgBRes = await request(app.getHttpServer())
      .post('/api/v1/organizations')
      .set('Origin', 'http://localhost:3000')
      .set('Cookie', other.cookies)
      .set('X-CSRF-Token', other.csrfToken)
      .send({ name: `Dash Org B ${ts}`, stateCode: '29' })
      .expect(201);
    const orgBId = orgBRes.body.organization.id as string;
    createdOrgIds.push(orgBId);

    // Invite & accept STAFF in Org A (STAFF lacks report.read)
    const rolesRes = await request(app.getHttpServer())
      .get(`/api/v1/organizations/${orgAId}/roles`)
      .set('Cookie', owner.cookies)
      .expect(200);
    const staffRoleId = (rolesRes.body as Array<{ id: string; key: string }>).find(
      (r) => r.key === 'STAFF',
    )!.id;

    const invRes = await request(app.getHttpServer())
      .post(`/api/v1/organizations/${orgAId}/members/invite`)
      .set('Origin', 'http://localhost:3000')
      .set('Cookie', owner.cookies)
      .set('X-CSRF-Token', owner.csrfToken)
      .send({ email: staffEmail, roleId: staffRoleId })
      .expect(201);

    await request(app.getHttpServer())
      .post(`/api/v1/organizations/invitations/${invRes.body.member.id}/accept`)
      .set('Origin', 'http://localhost:3000')
      .set('Cookie', staff.cookies)
      .set('X-CSRF-Token', staff.csrfToken)
      .expect(200);

    // Create Clients
    const clientARes = await request(app.getHttpServer())
      .post(`/api/v1/organizations/${orgAId}/clients`)
      .set('Origin', 'http://localhost:3000')
      .set('Cookie', owner.cookies)
      .set('X-CSRF-Token', owner.csrfToken)
      .send({ name: 'Alpha Client', stateCode: '27' })
      .expect(201);
    const clientAId = clientARes.body.id as string;

    const clientBRes = await request(app.getHttpServer())
      .post(`/api/v1/organizations/${orgBId}/clients`)
      .set('Origin', 'http://localhost:3000')
      .set('Cookie', other.cookies)
      .set('X-CSRF-Token', other.csrfToken)
      .send({ name: 'Org B Secret Client', stateCode: '29' })
      .expect(201);
    const clientBId = clientBRes.body.id as string;

    const createInv = (
      session: AuthSession,
      orgId: string,
      clientId: string,
      invoiceDate: string,
      dueDate: string,
      price: string,
    ) =>
      request(app.getHttpServer())
        .post(`/api/v1/organizations/${orgId}/invoices`)
        .set('Origin', 'http://localhost:3000')
        .set('Cookie', session.cookies)
        .set('X-CSRF-Token', session.csrfToken)
        .send({
          clientId,
          invoiceDate,
          dueDate,
          placeOfSupplyStateCode: '27',
          lineItems: [{ itemName: 'Service', quantity: '1', unitPrice: price, gstRate: '18' }],
        });

    // Draft (590.00 - excluded)
    await createInv(owner, orgAId, clientAId, '2026-12-10', '2026-12-20', '500.00').expect(201);

    // Cancelled (944.00 - excluded)
    const invCancel = (
      await createInv(owner, orgAId, clientAId, '2026-12-10', '2026-12-20', '800.00').expect(201)
    ).body;
    await request(app.getHttpServer())
      .post(`/api/v1/organizations/${orgAId}/invoices/${invCancel.id}/finalize`)
      .set('Origin', 'http://localhost:3000')
      .set('Cookie', owner.cookies)
      .set('X-CSRF-Token', owner.csrfToken)
      .expect(200);
    await request(app.getHttpServer())
      .post(`/api/v1/organizations/${orgAId}/invoices/${invCancel.id}/cancel`)
      .set('Origin', 'http://localhost:3000')
      .set('Cookie', owner.cookies)
      .set('X-CSRF-Token', owner.csrfToken)
      .send({ reason: 'Cancelled for test' })
      .expect(200);

    // Issued 1: Overdue (1180.00, due 2026-12-05, partial 500.00 + voided 200.00)
    const inv1 = (
      await createInv(owner, orgAId, clientAId, '2026-12-01', '2026-12-05', '1000.00').expect(201)
    ).body;
    await request(app.getHttpServer())
      .post(`/api/v1/organizations/${orgAId}/invoices/${inv1.id}/finalize`)
      .set('Origin', 'http://localhost:3000')
      .set('Cookie', owner.cookies)
      .set('X-CSRF-Token', owner.csrfToken)
      .expect(200);
    await request(app.getHttpServer())
      .post(`/api/v1/organizations/${orgAId}/invoices/${inv1.id}/payments`)
      .set('Origin', 'http://localhost:3000')
      .set('Cookie', owner.cookies)
      .set('X-CSRF-Token', owner.csrfToken)
      .send({ amount: '500.00', paymentDate: '2026-12-06', paymentMethod: 'UPI' })
      .expect(201);
    const pVoidRes = await request(app.getHttpServer())
      .post(`/api/v1/organizations/${orgAId}/invoices/${inv1.id}/payments`)
      .set('Origin', 'http://localhost:3000')
      .set('Cookie', owner.cookies)
      .set('X-CSRF-Token', owner.csrfToken)
      .send({ amount: '200.00', paymentDate: '2026-12-07', paymentMethod: 'CASH' })
      .expect(201);
    const voidTargetId = pVoidRes.body.payments[0].id as string;
    await request(app.getHttpServer())
      .post(`/api/v1/organizations/${orgAId}/invoices/${inv1.id}/payments/${voidTargetId}/void`)
      .set('Origin', 'http://localhost:3000')
      .set('Cookie', owner.cookies)
      .set('X-CSRF-Token', owner.csrfToken)
      .send({ reason: 'Voided test payment' })
      .expect(200);

    // Issued 2: Fully PAID (2360.00)
    const inv2 = (
      await createInv(owner, orgAId, clientAId, '2026-12-15', '2027-01-15', '2000.00').expect(201)
    ).body;
    await request(app.getHttpServer())
      .post(`/api/v1/organizations/${orgAId}/invoices/${inv2.id}/finalize`)
      .set('Origin', 'http://localhost:3000')
      .set('Cookie', owner.cookies)
      .set('X-CSRF-Token', owner.csrfToken)
      .expect(200);
    await request(app.getHttpServer())
      .post(`/api/v1/organizations/${orgAId}/invoices/${inv2.id}/payments`)
      .set('Origin', 'http://localhost:3000')
      .set('Cookie', owner.cookies)
      .set('X-CSRF-Token', owner.csrfToken)
      .send({ amount: '2360.00', paymentDate: '2026-12-16', paymentMethod: 'BANK_TRANSFER' })
      .expect(201);

    // Org B Invoice (must never leak into Org A)
    const invB = (
      await createInv(other, orgBId, clientBId, '2026-12-10', '2026-12-20', '5000.00').expect(201)
    ).body;
    await request(app.getHttpServer())
      .post(`/api/v1/organizations/${orgBId}/invoices/${invB.id}/finalize`)
      .set('Origin', 'http://localhost:3000')
      .set('Cookie', other.cookies)
      .set('X-CSRF-Token', other.csrfToken)
      .expect(200);

    // Query Org A Dashboard Summary for Dec 2026
    const dashRes = await request(app.getHttpServer())
      .get(`/api/v1/organizations/${orgAId}/dashboard/summary?startDate=2026-12-01&endDate=2026-12-31`)
      .set('Cookie', owner.cookies)
      .expect(200);

    expect(dashRes.body.kpis).toEqual({
      totalInvoiced: '3540.00',
      totalReceived: '2860.00',
      outstandingAmount: '680.00',
      overdueAmount: '680.00',
      overdueCount: 1,
      totalInvoicesCount: 2,
      paidInvoicesCount: 1,
    });
    expect(dashRes.body.topClients).toHaveLength(1);
    expect(dashRes.body.topClients[0].clientName).toBe('Alpha Client');
    expect(dashRes.body.topClients[0].invoicedAmount).toBe('3540.00');
    expect(dashRes.body.recentActivity.length).toBeGreaterThan(0);

    // Narrow date filter (2026-12-14..2026-12-20) excludes inv1
    const narrowRes = await request(app.getHttpServer())
      .get(`/api/v1/organizations/${orgAId}/dashboard/summary?startDate=2026-12-14&endDate=2026-12-20`)
      .set('Cookie', owner.cookies)
      .expect(200);
    expect(narrowRes.body.kpis.totalInvoiced).toBe('2360.00');
    expect(narrowRes.body.kpis.totalReceived).toBe('2360.00');
    expect(narrowRes.body.kpis.totalInvoicesCount).toBe(1);

    // STAFF without report.read -> 403
    await request(app.getHttpServer())
      .get(`/api/v1/organizations/${orgAId}/dashboard/summary`)
      .set('Cookie', staff.cookies)
      .expect(403);

    // Cross-organization access -> 403
    await request(app.getHttpServer())
      .get(`/api/v1/organizations/${orgAId}/dashboard/summary`)
      .set('Cookie', other.cookies)
      .expect(403);
  });
});
