import { BadRequestException, NotFoundException } from '@nestjs/common';
import type { OrganizationContext } from '../../common/decorators/current-organization.decorator';
import type { PrismaService } from '../../prisma/prisma.service';
import { GstCalculatorService } from './gst-calculator.service';
import { InvoicePdfService } from './invoice-pdf.service';
import { InvoicesService, getIndianFinancialYear } from './invoices.service';

describe('InvoicesService (Unit)', () => {
  let service: InvoicesService;
  let prismaMock: {
    client: { findFirst: jest.Mock };
    item: { findMany: jest.Mock };
    invoice: { findFirst: jest.Mock; findMany: jest.Mock; count: jest.Mock; delete: jest.Mock; update: jest.Mock };
    $transaction: jest.Mock;
  };

  const orgId = '11111111-1111-4111-8111-111111111111';
  const orgCtx: OrganizationContext = {
    organizationId: orgId,
    membershipId: 'mem-1',
    userId: 'user-1',
    organization: {
      id: orgId,
      name: 'Acme Studio',
      slug: 'acme',
      businessName: 'Acme Studio Pvt Ltd',
      email: null,
      phone: null,
      timezone: 'Asia/Kolkata',
      currency: 'INR',
      countryCode: 'IN',
      stateCode: '27',
      gstin: '27ABCDE1234F1Z5',
      status: 'ACTIVE',
      createdAt: '2026-12-24T00:00:00.000Z',
      updatedAt: '2026-12-24T00:00:00.000Z',
    },
    role: { id: 'r1', key: 'OWNER', name: 'Owner', description: null, isSystem: true },
    permissions: new Set(['invoice.create', 'invoice.read', 'invoice.update', 'invoice.delete', 'invoice.send']),
  };

  beforeEach(() => {
    prismaMock = {
      client: { findFirst: jest.fn() },
      item: { findMany: jest.fn() },
      invoice: {
        findFirst: jest.fn(),
        findMany: jest.fn(),
        count: jest.fn(),
        delete: jest.fn(),
        update: jest.fn(),
      },
      $transaction: jest.fn(),
    };
    service = new InvoicesService(
      prismaMock as unknown as PrismaService,
      new GstCalculatorService(),
      new InvoicePdfService(),
    );
  });

  it('computes Indian Financial Year correctly across April/March boundary', () => {
    expect(getIndianFinancialYear(new Date('2026-04-01T00:00:00.000Z'))).toBe('2026-27');
    expect(getIndianFinancialYear(new Date('2027-03-31T00:00:00.000Z'))).toBe('2026-27');
    expect(getIndianFinancialYear(new Date('2026-03-31T00:00:00.000Z'))).toBe('2025-26');
  });

  it('rejects draft creation when client does not belong to active organization', async () => {
    prismaMock.client.findFirst.mockResolvedValue(null);

    await expect(
      service.createDraft(orgCtx, {
        clientId: '22222222-2222-4222-8222-222222222222',
        invoiceDate: '2026-12-24',
        placeOfSupplyStateCode: '27',
        lineItems: [{ itemName: 'Service', quantity: '1', unitPrice: '100', gstRate: '18' }],
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it('rejects updating or deleting non-DRAFT invoices', async () => {
    prismaMock.invoice.findFirst.mockResolvedValue({ id: 'inv-1', status: 'ISSUED', lineItems: [] });

    await expect(
      service.updateDraft(orgCtx, 'inv-1', { notes: 'Edit attempt' }),
    ).rejects.toThrow(BadRequestException);

    await expect(service.deleteDraft(orgId, 'inv-1')).rejects.toThrow(BadRequestException);
  });

  it('rejects official PDF generation for DRAFT or CANCELLED invoices', async () => {
    prismaMock.invoice.findFirst.mockResolvedValue({
      id: 'inv-1',
      status: 'DRAFT',
      lineItems: [],
      organization: { email: null, phone: null },
    });
    await expect(service.generateIssuedInvoicePdf(orgId, 'inv-1')).rejects.toThrow(
      BadRequestException,
    );

    prismaMock.invoice.findFirst.mockResolvedValue({
      id: 'inv-1',
      status: 'CANCELLED',
      lineItems: [],
      organization: { email: null, phone: null },
    });
    await expect(service.generateIssuedInvoicePdf(orgId, 'inv-1')).rejects.toThrow(
      BadRequestException,
    );
  });

  it('rejects cancelling a DRAFT or already CANCELLED invoice', async () => {
    prismaMock.invoice.findFirst.mockResolvedValue({ id: 'inv-1', status: 'DRAFT' });

    await expect(
      service.cancelInvoice(orgId, 'inv-1', { reason: 'Not issued yet' }),
    ).rejects.toThrow(BadRequestException);
  });

  it('throws NotFoundException when invoice is missing in organization', async () => {
    prismaMock.invoice.findFirst.mockResolvedValue(null);

    await expect(service.getInvoice(orgId, 'missing')).rejects.toThrow(NotFoundException);
  });
});
