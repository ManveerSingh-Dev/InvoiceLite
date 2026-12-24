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

describe('Payments & Balance Tracking (Live PostgreSQL Integration)', () => {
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

  it('records partial/full payments, prevents overpayment and concurrency races, enforces idempotency, voids payments, and isolates tenants', async () => {
    const ts = Date.now();
    const ownerEmail = `pay-owner-${ts}@example.com`;
    const staffEmail = `pay-staff-${ts}@example.com`;
    const otherEmail = `pay-other-${ts}@example.com`;
    createdUserEmails.push(ownerEmail, staffEmail, otherEmail);

    const owner = await registerAndLogin(app, ownerEmail, 'Owner User');
    const staff = await registerAndLogin(app, staffEmail, 'Staff User');
    const other = await registerAndLogin(app, otherEmail, 'Other User');

    const orgARes = await request(app.getHttpServer())
      .post('/api/v1/organizations')
      .set('Origin', 'http://localhost:3000')
      .set('Cookie', owner.cookies)
      .set('X-CSRF-Token', owner.csrfToken)
      .send({ name: `Pay Org A ${ts}`, stateCode: '27' })
      .expect(201);
    const orgAId = orgARes.body.organization.id as string;
    createdOrgIds.push(orgAId);

    const orgBRes = await request(app.getHttpServer())
      .post('/api/v1/organizations')
      .set('Origin', 'http://localhost:3000')
      .set('Cookie', other.cookies)
      .set('X-CSRF-Token', other.csrfToken)
      .send({ name: `Pay Org B ${ts}`, stateCode: '29' })
      .expect(201);
    createdOrgIds.push(orgBRes.body.organization.id as string);

    // Invite & accept STAFF in Org A (STAFF has payment.read + payment.record, NOT payment.void)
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

    const staffMembershipId = invRes.body.member.id as string;
    await request(app.getHttpServer())
      .post(`/api/v1/organizations/invitations/${staffMembershipId}/accept`)
      .set('Origin', 'http://localhost:3000')
      .set('Cookie', staff.cookies)
      .set('X-CSRF-Token', staff.csrfToken)
      .expect(200);

    // Create Client & Invoices (Draft, Issued 1180.00, Cancelled)
    const clientRes = await request(app.getHttpServer())
      .post(`/api/v1/organizations/${orgAId}/clients`)
      .set('Origin', 'http://localhost:3000')
      .set('Cookie', owner.cookies)
      .set('X-CSRF-Token', owner.csrfToken)
      .send({ name: 'Acme Client', stateCode: '27' })
      .expect(201);
    const clientId = clientRes.body.id as string;

    const createInv = (name: string) =>
      request(app.getHttpServer())
        .post(`/api/v1/organizations/${orgAId}/invoices`)
        .set('Origin', 'http://localhost:3000')
        .set('Cookie', owner.cookies)
        .set('X-CSRF-Token', owner.csrfToken)
        .send({
          clientId,
          invoiceDate: '2026-12-24',
          placeOfSupplyStateCode: '27',
          lineItems: [{ itemName: name, quantity: '1', unitPrice: '1000.00', gstRate: '18' }],
        });

    const draftInv = (await createInv('Draft Item').expect(201)).body;
    const issuedInv = (await createInv('Issued Item').expect(201)).body;
    const cancelInv = (await createInv('Cancelled Item').expect(201)).body;

    await request(app.getHttpServer())
      .post(`/api/v1/organizations/${orgAId}/invoices/${issuedInv.id}/finalize`)
      .set('Origin', 'http://localhost:3000')
      .set('Cookie', owner.cookies)
      .set('X-CSRF-Token', owner.csrfToken)
      .expect(200);

    await request(app.getHttpServer())
      .post(`/api/v1/organizations/${orgAId}/invoices/${cancelInv.id}/finalize`)
      .set('Origin', 'http://localhost:3000')
      .set('Cookie', owner.cookies)
      .set('X-CSRF-Token', owner.csrfToken)
      .expect(200);
    await request(app.getHttpServer())
      .post(`/api/v1/organizations/${orgAId}/invoices/${cancelInv.id}/cancel`)
      .set('Origin', 'http://localhost:3000')
      .set('Cookie', owner.cookies)
      .set('X-CSRF-Token', owner.csrfToken)
      .send({ reason: 'Test cancellation' })
      .expect(200);

    // Reject payments on DRAFT and CANCELLED invoices
    await request(app.getHttpServer())
      .post(`/api/v1/organizations/${orgAId}/invoices/${draftInv.id}/payments`)
      .set('Origin', 'http://localhost:3000')
      .set('Cookie', owner.cookies)
      .set('X-CSRF-Token', owner.csrfToken)
      .send({ amount: '100.00', paymentDate: '2026-12-24', paymentMethod: 'CASH' })
      .expect(400);

    await request(app.getHttpServer())
      .post(`/api/v1/organizations/${orgAId}/invoices/${cancelInv.id}/payments`)
      .set('Origin', 'http://localhost:3000')
      .set('Cookie', owner.cookies)
      .set('X-CSRF-Token', owner.csrfToken)
      .send({ amount: '100.00', paymentDate: '2026-12-24', paymentMethod: 'CASH' })
      .expect(400);

    // Record partial payment (500.00) with Idempotency-Key
    const p1Res = await request(app.getHttpServer())
      .post(`/api/v1/organizations/${orgAId}/invoices/${issuedInv.id}/payments`)
      .set('Origin', 'http://localhost:3000')
      .set('Cookie', owner.cookies)
      .set('X-CSRF-Token', owner.csrfToken)
      .set('Idempotency-Key', 'retry-key-1')
      .send({
        amount: '500.00',
        paymentDate: '2026-12-24',
        paymentMethod: 'UPI',
        referenceNumber: 'UTR-1001',
      })
      .expect(201);
    expect(p1Res.body.paidAmount).toBe('500.00');
    expect(p1Res.body.outstandingBalance).toBe('680.00');
    expect(p1Res.body.paymentStatus).toBe('PARTIALLY_PAID');

    // Idempotent retry must not create duplicate payment
    const p1RetryRes = await request(app.getHttpServer())
      .post(`/api/v1/organizations/${orgAId}/invoices/${issuedInv.id}/payments`)
      .set('Origin', 'http://localhost:3000')
      .set('Cookie', owner.cookies)
      .set('X-CSRF-Token', owner.csrfToken)
      .set('Idempotency-Key', 'retry-key-1')
      .send({
        amount: '500.00',
        paymentDate: '2026-12-24',
        paymentMethod: 'UPI',
      })
      .expect(201);
    expect(p1RetryRes.body.payments).toHaveLength(1);

    // Overpayment rejected
    await request(app.getHttpServer())
      .post(`/api/v1/organizations/${orgAId}/invoices/${issuedInv.id}/payments`)
      .set('Origin', 'http://localhost:3000')
      .set('Cookie', owner.cookies)
      .set('X-CSRF-Token', owner.csrfToken)
      .send({ amount: '700.00', paymentDate: '2026-12-24', paymentMethod: 'CASH' })
      .expect(400);

    // Concurrent attempts against 680.00 remaining balance: two 500.00 requests -> exactly 1 succeeds, 1 fails
    const [concA, concB] = await Promise.all([
      request(app.getHttpServer())
        .post(`/api/v1/organizations/${orgAId}/invoices/${issuedInv.id}/payments`)
        .set('Origin', 'http://localhost:3000')
        .set('Cookie', owner.cookies)
        .set('X-CSRF-Token', owner.csrfToken)
        .send({ amount: '500.00', paymentDate: '2026-12-24', paymentMethod: 'BANK_TRANSFER' }),
      request(app.getHttpServer())
        .post(`/api/v1/organizations/${orgAId}/invoices/${issuedInv.id}/payments`)
        .set('Origin', 'http://localhost:3000')
        .set('Cookie', owner.cookies)
        .set('X-CSRF-Token', owner.csrfToken)
        .send({ amount: '500.00', paymentDate: '2026-12-24', paymentMethod: 'CARD' }),
    ]);
    expect([concA.status, concB.status].sort()).toEqual([201, 400]);

    // Pay remaining 180.00 -> PAID
    const finalPayRes = await request(app.getHttpServer())
      .post(`/api/v1/organizations/${orgAId}/invoices/${issuedInv.id}/payments`)
      .set('Origin', 'http://localhost:3000')
      .set('Cookie', staff.cookies)
      .set('X-CSRF-Token', staff.csrfToken)
      .send({ amount: '180.00', paymentDate: '2026-12-24', paymentMethod: 'CASH' })
      .expect(201);
    expect(finalPayRes.body.paidAmount).toBe('1180.00');
    expect(finalPayRes.body.outstandingBalance).toBe('0.00');
    expect(finalPayRes.body.paymentStatus).toBe('PAID');

    const paymentToVoidId = finalPayRes.body.payments[0].id as string;

    // STAFF lacks payment.void permission -> 403
    await request(app.getHttpServer())
      .post(`/api/v1/organizations/${orgAId}/invoices/${issuedInv.id}/payments/${paymentToVoidId}/void`)
      .set('Origin', 'http://localhost:3000')
      .set('Cookie', staff.cookies)
      .set('X-CSRF-Token', staff.csrfToken)
      .send({ reason: 'Unauthorized void' })
      .expect(403);

    // Cross-org read/record/void rejected -> 403
    await request(app.getHttpServer())
      .get(`/api/v1/organizations/${orgAId}/invoices/${issuedInv.id}/payments`)
      .set('Cookie', other.cookies)
      .expect(403);

    // OWNER voids the 180.00 payment -> preserves VOIDED record and reverts to PARTIALLY_PAID
    const voidRes = await request(app.getHttpServer())
      .post(`/api/v1/organizations/${orgAId}/invoices/${issuedInv.id}/payments/${paymentToVoidId}/void`)
      .set('Origin', 'http://localhost:3000')
      .set('Cookie', owner.cookies)
      .set('X-CSRF-Token', owner.csrfToken)
      .send({ reason: 'Entered by mistake' })
      .expect(200);
    expect(voidRes.body.paidAmount).toBe('1000.00');
    expect(voidRes.body.outstandingBalance).toBe('180.00');
    expect(voidRes.body.paymentStatus).toBe('PARTIALLY_PAID');
    expect(voidRes.body.payments.some((p: { status: string }) => p.status === 'VOIDED')).toBe(true);
  });
});
