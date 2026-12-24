import { BadRequestException, NotFoundException } from '@nestjs/common';
import { PaymentMethod, Prisma } from '@prisma/client';
import Decimal from 'decimal.js';
import type { OrganizationContext } from '../../common/decorators/current-organization.decorator';
import type { PrismaService } from '../../prisma/prisma.service';
import {
  computeInvoicePaymentState,
  validatePaymentAmount,
} from './payment-balance.helpers';
import { PaymentsService } from './payments.service';

describe('PaymentsService & Balance Helpers (Unit)', () => {
  const orgId = '11111111-1111-4111-8111-111111111111';
  const invoiceId = '22222222-2222-4222-8222-222222222222';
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
    permissions: new Set(['payment.read', 'payment.record', 'payment.void']),
  };

  it('computes UNPAID, PARTIALLY_PAID, and PAID states accurately using Decimal', () => {
    const unpaid = computeInvoicePaymentState('10000.00', []);
    expect(unpaid.paidAmount.toFixed(2)).toBe('0.00');
    expect(unpaid.outstandingBalance.toFixed(2)).toBe('10000.00');
    expect(unpaid.paymentStatus).toBe('UNPAID');

    const partial = computeInvoicePaymentState('10000.00', ['3000.00']);
    expect(partial.paidAmount.toFixed(2)).toBe('3000.00');
    expect(partial.outstandingBalance.toFixed(2)).toBe('7000.00');
    expect(partial.paymentStatus).toBe('PARTIALLY_PAID');

    const paid = computeInvoicePaymentState('10000.00', ['6000.00', '4000.00']);
    expect(paid.paidAmount.toFixed(2)).toBe('10000.00');
    expect(paid.outstandingBalance.toFixed(2)).toBe('0.00');
    expect(paid.paymentStatus).toBe('PAID');
  });

  it('rejects zero, negative, and overpayment amounts', () => {
    expect(() => validatePaymentAmount('0', new Decimal('1000.00'))).toThrow(BadRequestException);
    expect(() => validatePaymentAmount('-50', new Decimal('1000.00'))).toThrow(BadRequestException);
    expect(() => validatePaymentAmount('1000.01', new Decimal('1000.00'))).toThrow(
      BadRequestException,
    );
    expect(validatePaymentAmount('1000.00', new Decimal('1000.00')).toFixed(2)).toBe('1000.00');
  });

  it('rejects recording payment against DRAFT or CANCELLED invoices', async () => {
    const txMock = {
      $queryRaw: jest.fn().mockResolvedValue([
        { id: invoiceId, status: 'DRAFT', grand_total: new Prisma.Decimal('1000.00') },
      ]),
    };
    const prismaMock = {
      $transaction: jest.fn((fn: (tx: unknown) => Promise<unknown>) => fn(txMock)),
    } as unknown as PrismaService;

    const service = new PaymentsService(prismaMock);
    await expect(
      service.recordPayment(orgCtx, invoiceId, {
        amount: '500.00',
        paymentDate: '2026-12-24',
        paymentMethod: PaymentMethod.UPI,
      }),
    ).rejects.toThrow(BadRequestException);

    txMock.$queryRaw.mockResolvedValue([
      { id: invoiceId, status: 'CANCELLED', grand_total: new Prisma.Decimal('1000.00') },
    ]);
    await expect(
      service.recordPayment(orgCtx, invoiceId, {
        amount: '500.00',
        paymentDate: '2026-12-24',
        paymentMethod: PaymentMethod.CASH,
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it('returns existing payment history on idempotent retry without creating duplicate payment', async () => {
    const txMock = {
      $queryRaw: jest.fn().mockResolvedValue([
        { id: invoiceId, status: 'ISSUED', grand_total: new Prisma.Decimal('1000.00') },
      ]),
      payment: {
        findUnique: jest.fn().mockResolvedValue({ id: 'pmt-existing' }),
        create: jest.fn(),
        findMany: jest.fn().mockResolvedValue([
          {
            id: 'pmt-existing',
            organizationId: orgId,
            invoiceId,
            amount: new Prisma.Decimal('500.00'),
            paymentDate: new Date('2026-12-24'),
            paymentMethod: PaymentMethod.UPI,
            referenceNumber: 'UTR-1',
            notes: null,
            status: 'RECORDED',
            voidReason: null,
            voidedAt: null,
            voidedById: null,
            createdById: 'user-1',
            createdBy: { name: 'Owner' },
            voidedBy: null,
            createdAt: new Date('2026-12-24T10:00:00Z'),
            updatedAt: new Date('2026-12-24T10:00:00Z'),
          },
        ]),
      },
      invoice: {
        findFirst: jest.fn().mockResolvedValue({
          id: invoiceId,
          invoiceNumber: 'INV-2026-27-0001',
          currency: 'INR',
          grandTotal: new Prisma.Decimal('1000.00'),
        }),
      },
    };
    const prismaMock = {
      $transaction: jest.fn((fn: (tx: unknown) => Promise<unknown>) => fn(txMock)),
    } as unknown as PrismaService;

    const service = new PaymentsService(prismaMock);
    const result = await service.recordPayment(
      orgCtx,
      invoiceId,
      {
        amount: '500.00',
        paymentDate: '2026-12-24',
        paymentMethod: PaymentMethod.UPI,
      },
      'idem-123',
    );

    expect(txMock.payment.create).not.toHaveBeenCalled();
    expect(result.paidAmount).toBe('500.00');
    expect(result.outstandingBalance).toBe('500.00');
    expect(result.paymentStatus).toBe('PARTIALLY_PAID');
  });

  it('rejects voiding an already VOIDED or missing payment', async () => {
    const txMock = {
      $queryRaw: jest.fn().mockResolvedValue([
        { id: invoiceId, grand_total: new Prisma.Decimal('1000.00') },
      ]),
      payment: {
        findFirst: jest.fn().mockResolvedValue(null),
      },
    };
    const prismaMock = {
      $transaction: jest.fn((fn: (tx: unknown) => Promise<unknown>) => fn(txMock)),
    } as unknown as PrismaService;

    const service = new PaymentsService(prismaMock);
    await expect(
      service.voidPayment(orgCtx, invoiceId, 'pmt-missing', { reason: 'Error' }),
    ).rejects.toThrow(NotFoundException);

    txMock.payment.findFirst.mockResolvedValue({ id: 'pmt-1', status: 'VOIDED' });
    await expect(
      service.voidPayment(orgCtx, invoiceId, 'pmt-1', { reason: 'Error' }),
    ).rejects.toThrow(BadRequestException);
  });
});
