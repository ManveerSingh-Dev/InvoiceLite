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

describe('Invoices & Indian GST (Live PostgreSQL Integration)', () => {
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

  it('supports draft creation, GST calculation, cross-org isolation, concurrent finalization, immutable snapshots, and cancellation', async () => {
    const ownerA = await registerSession('Owner A', `inv-ownera-${suffix}@example.com`);
    const staffA = await registerSession('Staff A', `inv-staffa-${suffix}@example.com`);
    const ownerB = await registerSession('Owner B', `inv-ownerb-${suffix}@example.com`);

    // Create Org A (Maharashtra: 27) & Org B
    const orgARes = await request(app.getHttpServer())
      .post('/api/v1/organizations')
      .set('Origin', 'http://localhost:3000')
      .set('Cookie', ownerA.cookies)
      .set('X-CSRF-Token', ownerA.csrfToken)
      .send({ name: 'Org A Invoices', stateCode: '27', gstin: '27ABCDE1234F1Z5' })
      .expect(201);
    const orgAId = orgARes.body.organization.id as string;
    createdOrgIds.push(orgAId);

    const orgBRes = await request(app.getHttpServer())
      .post('/api/v1/organizations')
      .set('Origin', 'http://localhost:3000')
      .set('Cookie', ownerB.cookies)
      .set('X-CSRF-Token', ownerB.csrfToken)
      .send({ name: 'Org B Invoices', stateCode: '29' })
      .expect(201);
    const orgBId = orgBRes.body.organization.id as string;
    createdOrgIds.push(orgBId);

    // Invite & accept Staff A in Org A (STAFF lacks invoice.delete)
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
    const staffMembershipId = inv.body.member.id as string;

    await request(app.getHttpServer())
      .post(`/api/v1/organizations/invitations/${staffMembershipId}/accept`)
      .set('Origin', 'http://localhost:3000')
      .set('Cookie', staffA.cookies)
      .set('X-CSRF-Token', staffA.csrfToken)
      .expect(200);

    // Create Client & Item in Org A, and Client & Item in Org B
    const clientARes = await request(app.getHttpServer())
      .post(`/api/v1/organizations/${orgAId}/clients`)
      .set('Origin', 'http://localhost:3000')
      .set('Cookie', ownerA.cookies)
      .set('X-CSRF-Token', ownerA.csrfToken)
      .send({
        name: 'Original Client Name',
        gstin: '27AAAAA0000A1Z5',
        city: 'Mumbai',
        state: 'Maharashtra',
        stateCode: '27',
      })
      .expect(201);
    const clientAId = clientARes.body.id as string;

    const itemARes = await request(app.getHttpServer())
      .post(`/api/v1/organizations/${orgAId}/items`)
      .set('Origin', 'http://localhost:3000')
      .set('Cookie', ownerA.cookies)
      .set('X-CSRF-Token', ownerA.csrfToken)
      .send({
        name: 'Original Service Name',
        type: 'SERVICE',
        unitPrice: '1000.00',
        sacCode: '998314',
        gstRate: '18',
      })
      .expect(201);
    const itemAId = itemARes.body.id as string;

    const clientBRes = await request(app.getHttpServer())
      .post(`/api/v1/organizations/${orgBId}/clients`)
      .set('Origin', 'http://localhost:3000')
      .set('Cookie', ownerB.cookies)
      .set('X-CSRF-Token', ownerB.csrfToken)
      .send({ name: 'Org B Client' })
      .expect(201);
    const clientBId = clientBRes.body.id as string;

    const itemBRes = await request(app.getHttpServer())
      .post(`/api/v1/organizations/${orgBId}/items`)
      .set('Origin', 'http://localhost:3000')
      .set('Cookie', ownerB.cookies)
      .set('X-CSRF-Token', ownerB.csrfToken)
      .send({ name: 'Org B Item', unitPrice: '500' })
      .expect(201);
    const itemBId = itemBRes.body.id as string;

    // Cross-organization client and item references must be rejected
    await request(app.getHttpServer())
      .post(`/api/v1/organizations/${orgAId}/invoices`)
      .set('Origin', 'http://localhost:3000')
      .set('Cookie', ownerA.cookies)
      .set('X-CSRF-Token', ownerA.csrfToken)
      .send({
        clientId: clientBId,
        invoiceDate: '2026-12-24',
        placeOfSupplyStateCode: '27',
        lineItems: [{ itemId: itemAId, quantity: '1' }],
      })
      .expect(400);

    await request(app.getHttpServer())
      .post(`/api/v1/organizations/${orgAId}/invoices`)
      .set('Origin', 'http://localhost:3000')
      .set('Cookie', ownerA.cookies)
      .set('X-CSRF-Token', ownerA.csrfToken)
      .send({
        clientId: clientAId,
        invoiceDate: '2026-12-24',
        placeOfSupplyStateCode: '27',
        lineItems: [{ itemId: itemBId, quantity: '1' }],
      })
      .expect(400);

    // Create Draft 1 (Intra-state 27 -> 27, 18% GST)
    const draft1Res = await request(app.getHttpServer())
      .post(`/api/v1/organizations/${orgAId}/invoices`)
      .set('Origin', 'http://localhost:3000')
      .set('Cookie', ownerA.cookies)
      .set('X-CSRF-Token', ownerA.csrfToken)
      .send({
        clientId: clientAId,
        invoiceDate: '2026-12-24',
        dueDate: '2027-01-08',
        placeOfSupplyStateCode: '27',
        lineItems: [{ itemId: itemAId, quantity: '2' }],
      })
      .expect(201);
    const draft1Id = draft1Res.body.id as string;
    expect(draft1Res.body.status).toBe('DRAFT');
    expect(draft1Res.body.invoiceNumber).toBeNull();
    expect(draft1Res.body.cgstTotal).toBe('180.00');
    expect(draft1Res.body.sgstTotal).toBe('180.00');
    expect(draft1Res.body.grandTotal).toBe('2360.00');

    // Update Draft 1 to Inter-state (29) -> IGST 360.00
    const updRes = await request(app.getHttpServer())
      .patch(`/api/v1/organizations/${orgAId}/invoices/${draft1Id}`)
      .set('Origin', 'http://localhost:3000')
      .set('Cookie', ownerA.cookies)
      .set('X-CSRF-Token', ownerA.csrfToken)
      .send({ placeOfSupplyStateCode: '29' })
      .expect(200);
    expect(updRes.body.supplyType).toBe('INTER_STATE');
    expect(updRes.body.igstTotal).toBe('360.00');
    expect(updRes.body.cgstTotal).toBe('0.00');

    // Concurrent finalization of the SAME draft: exactly 1 succeeds, 1 fails
    const [finSame1, finSame2] = await Promise.all([
      request(app.getHttpServer())
        .post(`/api/v1/organizations/${orgAId}/invoices/${draft1Id}/finalize`)
        .set('Origin', 'http://localhost:3000')
        .set('Cookie', ownerA.cookies)
        .set('X-CSRF-Token', ownerA.csrfToken),
      request(app.getHttpServer())
        .post(`/api/v1/organizations/${orgAId}/invoices/${draft1Id}/finalize`)
        .set('Origin', 'http://localhost:3000')
        .set('Cookie', ownerA.cookies)
        .set('X-CSRF-Token', ownerA.csrfToken),
    ]);
    const sameStatuses = [finSame1.status, finSame2.status].sort();
    expect(sameStatuses).toEqual([200, 400]);
    const issued1 = finSame1.status === 200 ? finSame1.body : finSame2.body;
    expect(issued1.invoiceNumber).toBe('INV-2026-27-0001');
    expect(issued1.status).toBe('ISSUED');

    // Finalized invoice cannot be edited or deleted
    await request(app.getHttpServer())
      .patch(`/api/v1/organizations/${orgAId}/invoices/${draft1Id}`)
      .set('Origin', 'http://localhost:3000')
      .set('Cookie', ownerA.cookies)
      .set('X-CSRF-Token', ownerA.csrfToken)
      .send({ notes: 'Tamper finalized' })
      .expect(400);

    await request(app.getHttpServer())
      .delete(`/api/v1/organizations/${orgAId}/invoices/${draft1Id}`)
      .set('Origin', 'http://localhost:3000')
      .set('Cookie', ownerA.cookies)
      .set('X-CSRF-Token', ownerA.csrfToken)
      .expect(400);

    // Client with existing invoices cannot be deleted
    await request(app.getHttpServer())
      .delete(`/api/v1/organizations/${orgAId}/clients/${clientAId}`)
      .set('Origin', 'http://localhost:3000')
      .set('Cookie', ownerA.cookies)
      .set('X-CSRF-Token', ownerA.csrfToken)
      .expect(409);

    // Snapshot immutability: mutate Client & Item after finalization, verify Invoice keeps original snapshots
    await request(app.getHttpServer())
      .patch(`/api/v1/organizations/${orgAId}/clients/${clientAId}`)
      .set('Origin', 'http://localhost:3000')
      .set('Cookie', ownerA.cookies)
      .set('X-CSRF-Token', ownerA.csrfToken)
      .send({ name: 'Renamed Client After Issue', city: 'Delhi' })
      .expect(200);

    await request(app.getHttpServer())
      .patch(`/api/v1/organizations/${orgAId}/items/${itemAId}`)
      .set('Origin', 'http://localhost:3000')
      .set('Cookie', ownerA.cookies)
      .set('X-CSRF-Token', ownerA.csrfToken)
      .send({ name: 'Renamed Service After Issue', unitPrice: '9999.00', gstRate: '5' })
      .expect(200);

    const fetchedIssued = await request(app.getHttpServer())
      .get(`/api/v1/organizations/${orgAId}/invoices/${draft1Id}`)
      .set('Cookie', ownerA.cookies)
      .expect(200);
    expect(fetchedIssued.body.clientNameSnapshot).toBe('Original Client Name');
    expect(fetchedIssued.body.lineItems[0].itemName).toBe('Original Service Name');
    expect(fetchedIssued.body.lineItems[0].unitPrice).toBe('1000.00');
    expect(fetchedIssued.body.grandTotal).toBe('2360.00');

    // Concurrent finalization of TWO DIFFERENT drafts gets sequential unique numbers (0002 & 0003)
    const d2 = await request(app.getHttpServer())
      .post(`/api/v1/organizations/${orgAId}/invoices`)
      .set('Origin', 'http://localhost:3000')
      .set('Cookie', ownerA.cookies)
      .set('X-CSRF-Token', ownerA.csrfToken)
      .send({
        clientId: clientAId,
        invoiceDate: '2026-12-24',
        placeOfSupplyStateCode: '27',
        lineItems: [{ itemName: 'Custom A', quantity: '1', unitPrice: '100', gstRate: '18' }],
      })
      .expect(201);

    const d3 = await request(app.getHttpServer())
      .post(`/api/v1/organizations/${orgAId}/invoices`)
      .set('Origin', 'http://localhost:3000')
      .set('Cookie', ownerA.cookies)
      .set('X-CSRF-Token', ownerA.csrfToken)
      .send({
        clientId: clientAId,
        invoiceDate: '2026-12-24',
        placeOfSupplyStateCode: '27',
        lineItems: [{ itemName: 'Custom B', quantity: '1', unitPrice: '200', gstRate: '18' }],
      })
      .expect(201);

    const [fin2, fin3] = await Promise.all([
      request(app.getHttpServer())
        .post(`/api/v1/organizations/${orgAId}/invoices/${d2.body.id}/finalize`)
        .set('Origin', 'http://localhost:3000')
        .set('Cookie', ownerA.cookies)
        .set('X-CSRF-Token', ownerA.csrfToken),
      request(app.getHttpServer())
        .post(`/api/v1/organizations/${orgAId}/invoices/${d3.body.id}/finalize`)
        .set('Origin', 'http://localhost:3000')
        .set('Cookie', ownerA.cookies)
        .set('X-CSRF-Token', ownerA.csrfToken),
    ]);
    expect(fin2.status).toBe(200);
    expect(fin3.status).toBe(200);
    expect([fin2.body.invoiceNumber, fin3.body.invoiceNumber].sort()).toEqual([
      'INV-2026-27-0002',
      'INV-2026-27-0003',
    ]);

    // Official PDF generation for ISSUED invoice (inline preview + attachment download)
    const pdfInlineRes = await request(app.getHttpServer())
      .get(`/api/v1/organizations/${orgAId}/invoices/${draft1Id}/pdf`)
      .set('Cookie', ownerA.cookies)
      .buffer(true)
      .parse((res, cb) => {
        const chunks: Buffer[] = [];
        res.on('data', (chunk: Buffer) => chunks.push(chunk));
        res.on('end', () => cb(null, Buffer.concat(chunks)));
      })
      .expect(200);
    expect(pdfInlineRes.headers['content-type']).toContain('application/pdf');
    expect(pdfInlineRes.headers['content-disposition']).toBe(
      'inline; filename="INV-2026-27-0001.pdf"',
    );
    expect((pdfInlineRes.body as Buffer).subarray(0, 5).toString('ascii')).toBe('%PDF-');

    const pdfDownloadRes = await request(app.getHttpServer())
      .get(`/api/v1/organizations/${orgAId}/invoices/${draft1Id}/pdf?download=true`)
      .set('Cookie', ownerA.cookies)
      .expect(200);
    expect(pdfDownloadRes.headers['content-disposition']).toBe(
      'attachment; filename="INV-2026-27-0001.pdf"',
    );

    // Cross-organization PDF access must be rejected
    await request(app.getHttpServer())
      .get(`/api/v1/organizations/${orgAId}/invoices/${draft1Id}/pdf`)
      .set('Cookie', ownerB.cookies)
      .expect(403);

    // Cancel issued invoice
    const cancelRes = await request(app.getHttpServer())
      .post(`/api/v1/organizations/${orgAId}/invoices/${draft1Id}/cancel`)
      .set('Origin', 'http://localhost:3000')
      .set('Cookie', ownerA.cookies)
      .set('X-CSRF-Token', ownerA.csrfToken)
      .send({ reason: 'Client requested revision' })
      .expect(200);
    expect(cancelRes.body.status).toBe('CANCELLED');
    expect(cancelRes.body.invoiceNumber).toBe('INV-2026-27-0001');
    expect(cancelRes.body.cancellationReason).toBe('Client requested revision');

    // Draft deletion & RBAC (STAFF lacks invoice.delete)
    const d4 = await request(app.getHttpServer())
      .post(`/api/v1/organizations/${orgAId}/invoices`)
      .set('Origin', 'http://localhost:3000')
      .set('Cookie', ownerA.cookies)
      .set('X-CSRF-Token', ownerA.csrfToken)
      .send({
        clientId: clientAId,
        invoiceDate: '2026-12-24',
        placeOfSupplyStateCode: '27',
        lineItems: [{ itemName: 'Deletable Draft', quantity: '1', unitPrice: '50', gstRate: '0' }],
      })
      .expect(201);

    // Draft invoice PDF generation must be rejected
    await request(app.getHttpServer())
      .get(`/api/v1/organizations/${orgAId}/invoices/${d4.body.id}/pdf`)
      .set('Cookie', ownerA.cookies)
      .expect(400);

    await request(app.getHttpServer())
      .delete(`/api/v1/organizations/${orgAId}/invoices/${d4.body.id}`)
      .set('Origin', 'http://localhost:3000')
      .set('Cookie', staffA.cookies)
      .set('X-CSRF-Token', staffA.csrfToken)
      .expect(403);

    await request(app.getHttpServer())
      .delete(`/api/v1/organizations/${orgAId}/invoices/${d4.body.id}`)
      .set('Origin', 'http://localhost:3000')
      .set('Cookie', ownerA.cookies)
      .set('X-CSRF-Token', ownerA.csrfToken)
      .expect(200);

    // Search & filter
    const cancelledList = await request(app.getHttpServer())
      .get(`/api/v1/organizations/${orgAId}/invoices?status=CANCELLED&search=INV-2026-27-0001`)
      .set('Cookie', ownerA.cookies)
      .expect(200);
    expect(cancelledList.body.items).toHaveLength(1);

    // Cross-org access & suspended membership rejected
    await request(app.getHttpServer())
      .get(`/api/v1/organizations/${orgAId}/invoices/${draft1Id}`)
      .set('Cookie', ownerB.cookies)
      .expect(403);

    await request(app.getHttpServer())
      .patch(`/api/v1/organizations/${orgAId}/members/${staffMembershipId}`)
      .set('Origin', 'http://localhost:3000')
      .set('Cookie', ownerA.cookies)
      .set('X-CSRF-Token', ownerA.csrfToken)
      .send({ status: 'SUSPENDED' })
      .expect(200);

    await request(app.getHttpServer())
      .get(`/api/v1/organizations/${orgAId}/invoices`)
      .set('Cookie', staffA.cookies)
      .expect(403);
  });
});
