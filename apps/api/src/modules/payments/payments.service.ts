import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type {
  InvoicePaymentHistoryResponse,
  PaymentSummary,
} from '@invoicelite/shared';
import { Prisma } from '@prisma/client';
import Decimal from 'decimal.js';
import type { OrganizationContext } from '../../common/decorators/current-organization.decorator';
import { PrismaService } from '../../prisma/prisma.service';
import type { RecordPaymentDto } from './dto/record-payment.dto';
import type { VoidPaymentDto } from './dto/void-payment.dto';
import {
  computeInvoicePaymentState,
  validatePaymentAmount,
} from './payment-balance.helpers';

type PaymentWithUsers = Prisma.PaymentGetPayload<{
  include: {
    createdBy: { select: { name: true } };
    voidedBy: { select: { name: true } };
  };
}>;

@Injectable()
export class PaymentsService {
  constructor(private readonly prismaService: PrismaService) {}

  private toPaymentSummary(payment: PaymentWithUsers): PaymentSummary {
    return {
      id: payment.id,
      organizationId: payment.organizationId,
      invoiceId: payment.invoiceId,
      amount: new Decimal(payment.amount.toString()).toFixed(2),
      paymentDate: payment.paymentDate.toISOString().slice(0, 10),
      paymentMethod: payment.paymentMethod,
      referenceNumber: payment.referenceNumber,
      notes: payment.notes,
      status: payment.status,
      voidReason: payment.voidReason,
      voidedAt: payment.voidedAt ? payment.voidedAt.toISOString() : null,
      voidedById: payment.voidedById,
      voidedByName: payment.voidedBy?.name ?? null,
      createdById: payment.createdById,
      createdByName: payment.createdBy?.name ?? null,
      createdAt: payment.createdAt.toISOString(),
      updatedAt: payment.updatedAt.toISOString(),
    };
  }

  private async buildHistoryResponse(
    db: Prisma.TransactionClient | PrismaService,
    organizationId: string,
    invoiceId: string,
  ): Promise<InvoicePaymentHistoryResponse> {
    const invoice = await db.invoice.findFirst({
      where: { id: invoiceId, organizationId },
      select: {
        id: true,
        invoiceNumber: true,
        currency: true,
        grandTotal: true,
      },
    });

    if (!invoice) {
      throw new NotFoundException('Invoice not found');
    }

    const payments = await db.payment.findMany({
      where: { invoiceId: invoice.id, organizationId },
      include: {
        createdBy: { select: { name: true } },
        voidedBy: { select: { name: true } },
      },
      orderBy: [{ paymentDate: 'desc' }, { createdAt: 'desc' }],
    });

    const recordedAmounts = payments
      .filter((p) => p.status === 'RECORDED')
      .map((p) => p.amount.toString());

    const state = computeInvoicePaymentState(invoice.grandTotal.toString(), recordedAmounts);

    return {
      invoiceId: invoice.id,
      invoiceNumber: invoice.invoiceNumber,
      currency: invoice.currency,
      grandTotal: state.grandTotal.toFixed(2),
      paidAmount: state.paidAmount.toFixed(2),
      outstandingBalance: state.outstandingBalance.toFixed(2),
      paymentStatus: state.paymentStatus,
      payments: payments.map((p) => this.toPaymentSummary(p)),
    };
  }

  async listInvoicePayments(
    organizationId: string,
    invoiceId: string,
  ): Promise<InvoicePaymentHistoryResponse> {
    return this.buildHistoryResponse(this.prismaService, organizationId, invoiceId);
  }

  async recordPayment(
    orgCtx: OrganizationContext,
    invoiceId: string,
    dto: RecordPaymentDto,
    idempotencyKeyHeader?: string,
  ): Promise<InvoicePaymentHistoryResponse> {
    const idempotencyKey =
      (idempotencyKeyHeader ?? dto.idempotencyKey)?.trim() || null;

    return this.prismaService.$transaction(async (tx) => {
      // Lock the invoice row to serialize concurrent payment attempts against the same invoice
      const lockedInvoices = await tx.$queryRaw<
        Array<{ id: string; status: string; grand_total: Prisma.Decimal }>
      >`
        SELECT id, status, grand_total
        FROM invoices
        WHERE id = ${invoiceId}::uuid
          AND organization_id = ${orgCtx.organizationId}::uuid
        FOR UPDATE
      `;

      const lockedInvoice = lockedInvoices[0];
      if (!lockedInvoice) {
        throw new NotFoundException('Invoice not found');
      }

      if (lockedInvoice.status !== 'ISSUED') {
        throw new BadRequestException(
          'Payments can only be recorded against issued invoices',
        );
      }

      if (idempotencyKey) {
        const existingIdempotent = await tx.payment.findUnique({
          where: {
            organizationId_invoiceId_idempotencyKey: {
              organizationId: orgCtx.organizationId,
              invoiceId: lockedInvoice.id,
              idempotencyKey,
            },
          },
          select: { id: true },
        });

        if (existingIdempotent) {
          return this.buildHistoryResponse(tx, orgCtx.organizationId, lockedInvoice.id);
        }
      }

      const existingRecorded = await tx.payment.findMany({
        where: {
          organizationId: orgCtx.organizationId,
          invoiceId: lockedInvoice.id,
          status: 'RECORDED',
        },
        select: { amount: true },
      });

      const currentState = computeInvoicePaymentState(
        lockedInvoice.grand_total.toString(),
        existingRecorded.map((p) => p.amount.toString()),
      );

      const validatedAmount = validatePaymentAmount(
        dto.amount,
        currentState.outstandingBalance,
      );

      await tx.payment.create({
        data: {
          organizationId: orgCtx.organizationId,
          invoiceId: lockedInvoice.id,
          amount: new Prisma.Decimal(validatedAmount.toFixed(2)),
          paymentDate: new Date(dto.paymentDate),
          paymentMethod: dto.paymentMethod,
          referenceNumber: dto.referenceNumber?.trim() || null,
          notes: dto.notes?.trim() || null,
          idempotencyKey,
          status: 'RECORDED',
          createdById: orgCtx.userId,
        },
      });

      const nextState = computeInvoicePaymentState(
        lockedInvoice.grand_total.toString(),
        [...existingRecorded.map((p) => p.amount.toString()), validatedAmount],
      );

      await tx.invoice.update({
        where: { id: lockedInvoice.id },
        data: {
          paidAmount: new Prisma.Decimal(nextState.paidAmount.toFixed(2)),
          paymentStatus: nextState.paymentStatus,
        },
      });

      return this.buildHistoryResponse(tx, orgCtx.organizationId, lockedInvoice.id);
    });
  }

  async voidPayment(
    orgCtx: OrganizationContext,
    invoiceId: string,
    paymentId: string,
    dto: VoidPaymentDto,
  ): Promise<InvoicePaymentHistoryResponse> {
    const trimmedReason = dto.reason.trim();
    if (!trimmedReason) {
      throw new BadRequestException('Void reason is required');
    }

    return this.prismaService.$transaction(async (tx) => {
      const lockedInvoices = await tx.$queryRaw<
        Array<{ id: string; grand_total: Prisma.Decimal }>
      >`
        SELECT id, grand_total
        FROM invoices
        WHERE id = ${invoiceId}::uuid
          AND organization_id = ${orgCtx.organizationId}::uuid
        FOR UPDATE
      `;

      const lockedInvoice = lockedInvoices[0];
      if (!lockedInvoice) {
        throw new NotFoundException('Invoice not found');
      }

      const payment = await tx.payment.findFirst({
        where: {
          id: paymentId,
          invoiceId: lockedInvoice.id,
          organizationId: orgCtx.organizationId,
        },
      });

      if (!payment) {
        throw new NotFoundException('Payment not found');
      }

      if (payment.status === 'VOIDED') {
        throw new BadRequestException('Payment is already voided');
      }

      await tx.payment.update({
        where: { id: payment.id },
        data: {
          status: 'VOIDED',
          voidReason: trimmedReason,
          voidedAt: new Date(),
          voidedById: orgCtx.userId,
        },
      });

      const remainingRecorded = await tx.payment.findMany({
        where: {
          organizationId: orgCtx.organizationId,
          invoiceId: lockedInvoice.id,
          status: 'RECORDED',
        },
        select: { amount: true },
      });

      const nextState = computeInvoicePaymentState(
        lockedInvoice.grand_total.toString(),
        remainingRecorded.map((p) => p.amount.toString()),
      );

      await tx.invoice.update({
        where: { id: lockedInvoice.id },
        data: {
          paidAmount: new Prisma.Decimal(nextState.paidAmount.toFixed(2)),
          paymentStatus: nextState.paymentStatus,
        },
      });

      return this.buildHistoryResponse(tx, orgCtx.organizationId, lockedInvoice.id);
    });
  }
}
