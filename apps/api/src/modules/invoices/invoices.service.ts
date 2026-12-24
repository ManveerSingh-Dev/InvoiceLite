import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type {
  InvoiceCalculationPreview,
  InvoiceLineItemSummary,
  InvoiceSummary,
  PaginatedInvoicesResponse,
} from '@invoicelite/shared';
import { Prisma } from '@prisma/client';
import Decimal from 'decimal.js';
import type { OrganizationContext } from '../../common/decorators/current-organization.decorator';
import { PrismaService } from '../../prisma/prisma.service';
import type { CalculateInvoiceDto } from './dto/calculate-invoice.dto';
import type { CancelInvoiceDto } from './dto/cancel-invoice.dto';
import type { CreateInvoiceDto } from './dto/create-invoice.dto';
import type { InvoiceLineItemDto } from './dto/invoice-line-item.dto';
import type { ListInvoicesQueryDto } from './dto/list-invoices-query.dto';
import type { UpdateInvoiceDto } from './dto/update-invoice.dto';
import { GstCalculatorService } from './gst-calculator.service';
import { buildSafePdfFilename } from './invoice-pdf.helpers';
import { InvoicePdfService } from './invoice-pdf.service';

type InvoiceWithLines = Prisma.InvoiceGetPayload<{
  include: { lineItems: true };
}>;

/**
 * Computes Indian Financial Year label (Apr 1 - Mar 31), e.g., 2026-27.
 */
export function getIndianFinancialYear(date: Date): string {
  const year = date.getUTCFullYear();
  const month = date.getUTCMonth(); // 0-indexed: 3 = April
  const startYear = month >= 3 ? year : year - 1;
  const endShort = String(startYear + 1).slice(-2);
  return `${startYear}-${endShort}`;
}

@Injectable()
export class InvoicesService {
  constructor(
    private readonly prismaService: PrismaService,
    private readonly gstCalculator: GstCalculatorService,
    private readonly invoicePdfService: InvoicePdfService,
  ) {}

  private formatDecimal(value: Prisma.Decimal | Decimal, places = 2): string {
    return new Decimal(value.toString()).toFixed(places);
  }

  private toLineSummary(line: InvoiceWithLines['lineItems'][number]): InvoiceLineItemSummary {
    return {
      id: line.id,
      invoiceId: line.invoiceId,
      itemId: line.itemId,
      itemName: line.itemName,
      itemDescription: line.itemDescription,
      itemType: line.itemType,
      hsnSacCode: line.hsnSacCode,
      unit: line.unit,
      quantity: this.formatDecimal(line.quantity, 3),
      unitPrice: this.formatDecimal(line.unitPrice, 2),
      grossAmount: this.formatDecimal(line.grossAmount, 2),
      discountPercent: this.formatDecimal(line.discountPercent, 2),
      discountAmount: this.formatDecimal(line.discountAmount, 2),
      taxableAmount: this.formatDecimal(line.taxableAmount, 2),
      gstRate: this.formatDecimal(line.gstRate, 2),
      taxTreatment: line.taxTreatment,
      isTaxInclusive: line.isTaxInclusive,
      cgstAmount: this.formatDecimal(line.cgstAmount, 2),
      sgstAmount: this.formatDecimal(line.sgstAmount, 2),
      igstAmount: this.formatDecimal(line.igstAmount, 2),
      totalTax: this.formatDecimal(line.totalTax, 2),
      totalAmount: this.formatDecimal(line.totalAmount, 2),
      sortOrder: line.sortOrder,
    };
  }

  private toInvoiceSummary(invoice: InvoiceWithLines): InvoiceSummary {
    const grandTotal = new Decimal(invoice.grandTotal.toString());
    const paidAmount = new Decimal(invoice.paidAmount.toString());
    const outstandingBalance = Decimal.max(new Decimal(0), grandTotal.minus(paidAmount));

    return {
      id: invoice.id,
      organizationId: invoice.organizationId,
      clientId: invoice.clientId,
      invoiceNumber: invoice.invoiceNumber,
      invoiceDate: invoice.invoiceDate.toISOString().slice(0, 10),
      dueDate: invoice.dueDate ? invoice.dueDate.toISOString().slice(0, 10) : null,
      status: invoice.status,
      currency: invoice.currency,
      supplierStateCode: invoice.supplierStateCode,
      supplierGstinSnapshot: invoice.supplierGstinSnapshot,
      supplierNameSnapshot: invoice.supplierNameSnapshot,
      placeOfSupplyStateCode: invoice.placeOfSupplyStateCode,
      supplyType: invoice.supplyType as InvoiceSummary['supplyType'],
      clientNameSnapshot: invoice.clientNameSnapshot,
      clientGstinSnapshot: invoice.clientGstinSnapshot,
      clientEmailSnapshot: invoice.clientEmailSnapshot,
      clientAddressSnapshot: invoice.clientAddressSnapshot,
      subtotal: this.formatDecimal(invoice.subtotal, 2),
      lineDiscountTotal: this.formatDecimal(invoice.lineDiscountTotal, 2),
      invoiceDiscount: this.formatDecimal(invoice.invoiceDiscount, 2),
      discountTotal: this.formatDecimal(invoice.discountTotal, 2),
      taxableAmount: this.formatDecimal(invoice.taxableAmount, 2),
      cgstTotal: this.formatDecimal(invoice.cgstTotal, 2),
      sgstTotal: this.formatDecimal(invoice.sgstTotal, 2),
      igstTotal: this.formatDecimal(invoice.igstTotal, 2),
      totalTax: this.formatDecimal(invoice.totalTax, 2),
      grandTotal: grandTotal.toFixed(2),
      paidAmount: paidAmount.toFixed(2),
      outstandingBalance: outstandingBalance.toFixed(2),
      paymentStatus: invoice.paymentStatus,
      notes: invoice.notes,
      termsAndConditions: invoice.termsAndConditions,
      finalizedAt: invoice.finalizedAt ? invoice.finalizedAt.toISOString() : null,
      cancelledAt: invoice.cancelledAt ? invoice.cancelledAt.toISOString() : null,
      cancellationReason: invoice.cancellationReason,
      createdById: invoice.createdById,
      createdAt: invoice.createdAt.toISOString(),
      updatedAt: invoice.updatedAt.toISOString(),
      lineItems: invoice.lineItems
        .slice()
        .sort((a, b) => a.sortOrder - b.sortOrder)
        .map((l) => this.toLineSummary(l)),
    };
  }

  private formatClientAddress(client: {
    billingLine1: string | null;
    billingLine2: string | null;
    city: string | null;
    state: string | null;
    stateCode: string | null;
    postalCode: string | null;
    countryCode: string;
  }): string | null {
    const parts = [
      client.billingLine1,
      client.billingLine2,
      client.city,
      client.state ? `${client.state}${client.stateCode ? ` (${client.stateCode})` : ''}` : null,
      client.postalCode,
      client.countryCode,
    ].filter(Boolean);
    return parts.length > 0 ? parts.join(', ') : null;
  }

  private async resolveLineItemsWithCatalog(
    organizationId: string,
    lineDtos: InvoiceLineItemDto[],
  ) {
    const itemIds = Array.from(
      new Set(lineDtos.map((l) => l.itemId).filter((id): id is string => Boolean(id))),
    );

    const catalogItems =
      itemIds.length > 0
        ? await this.prismaService.item.findMany({
            where: { id: { in: itemIds }, organizationId },
          })
        : [];

    if (catalogItems.length !== itemIds.length) {
      throw new BadRequestException(
        'One or more selected items do not exist in this organization',
      );
    }

    const itemById = new Map(catalogItems.map((item) => [item.id, item]));

    return lineDtos.map((dto, index) => {
      const catalog = dto.itemId ? itemById.get(dto.itemId) : undefined;
      const itemName = dto.itemName?.trim() || catalog?.name;
      if (!itemName) {
        throw new BadRequestException(`lineItems[${index}].itemName is required`);
      }

      const itemType = dto.itemType ?? catalog?.type ?? 'SERVICE';
      const hsnSacCode =
        dto.hsnSacCode?.trim() ??
        (catalog ? (catalog.type === 'PRODUCT' ? catalog.hsnCode : catalog.sacCode) : null) ??
        null;

      const unitPrice =
        dto.unitPrice?.trim() ??
        (catalog ? new Decimal(catalog.unitPrice.toString()).toFixed(2) : undefined);
      if (!unitPrice) {
        throw new BadRequestException(`lineItems[${index}].unitPrice is required`);
      }

      const gstRate =
        dto.gstRate?.trim() ??
        (catalog ? new Decimal(catalog.gstRate.toString()).toFixed(0) : '0');

      const taxTreatment = dto.taxTreatment ?? catalog?.taxTreatment ?? 'TAXABLE';
      const isTaxInclusive = dto.isTaxInclusive ?? catalog?.isTaxInclusive ?? false;

      return {
        itemId: catalog?.id ?? null,
        itemName,
        itemDescription: dto.itemDescription?.trim() ?? catalog?.description ?? null,
        itemType,
        hsnSacCode,
        unit: dto.unit?.trim() ?? catalog?.unit ?? null,
        quantity: dto.quantity,
        unitPrice,
        discountPercent: dto.discountPercent,
        discountAmount: dto.discountAmount,
        gstRate,
        taxTreatment,
        isTaxInclusive,
      };
    });
  }

  async calculatePreview(
    orgCtx: OrganizationContext,
    dto: CalculateInvoiceDto,
  ): Promise<InvoiceCalculationPreview> {
    const resolvedLines = await this.resolveLineItemsWithCatalog(
      orgCtx.organizationId,
      dto.lineItems,
    );

    const supplierStateCode = dto.supplierStateCode ?? orgCtx.organization.stateCode;
    const calc = this.gstCalculator.calculate({
      supplierStateCode,
      placeOfSupplyStateCode: dto.placeOfSupplyStateCode,
      invoiceDiscount: dto.invoiceDiscount,
      lines: resolvedLines,
    });

    return {
      supplyType: calc.supplyType,
      supplierStateCode: calc.supplierStateCode,
      placeOfSupplyStateCode: calc.placeOfSupplyStateCode,
      subtotal: calc.subtotal.toFixed(2),
      lineDiscountTotal: calc.lineDiscountTotal.toFixed(2),
      invoiceDiscount: calc.invoiceDiscount.toFixed(2),
      discountTotal: calc.discountTotal.toFixed(2),
      taxableAmount: calc.taxableAmount.toFixed(2),
      cgstTotal: calc.cgstTotal.toFixed(2),
      sgstTotal: calc.sgstTotal.toFixed(2),
      igstTotal: calc.igstTotal.toFixed(2),
      totalTax: calc.totalTax.toFixed(2),
      grandTotal: calc.grandTotal.toFixed(2),
      lineItems: calc.lines.map((l) => ({
        sortOrder: l.sortOrder,
        grossAmount: l.grossAmount.toFixed(2),
        discountAmount: l.discountAmount.toFixed(2),
        taxableAmount: l.taxableAmount.toFixed(2),
        gstRate: l.gstRate.toFixed(2),
        taxTreatment: l.taxTreatment,
        cgstAmount: l.cgstAmount.toFixed(2),
        sgstAmount: l.sgstAmount.toFixed(2),
        igstAmount: l.igstAmount.toFixed(2),
        totalTax: l.totalTax.toFixed(2),
        totalAmount: l.totalAmount.toFixed(2),
      })),
    };
  }

  async createDraft(
    orgCtx: OrganizationContext,
    dto: CreateInvoiceDto,
  ): Promise<InvoiceSummary> {
    const client = await this.prismaService.client.findFirst({
      where: { id: dto.clientId, organizationId: orgCtx.organizationId },
    });

    if (!client) {
      throw new BadRequestException('Selected client does not exist in this organization');
    }

    const invoiceDate = new Date(dto.invoiceDate);
    const dueDate = dto.dueDate ? new Date(dto.dueDate) : null;
    if (dueDate && dueDate < invoiceDate) {
      throw new BadRequestException('Due date cannot be earlier than invoice date');
    }

    const resolvedLines = await this.resolveLineItemsWithCatalog(
      orgCtx.organizationId,
      dto.lineItems,
    );

    const supplierStateCode = dto.supplierStateCode ?? orgCtx.organization.stateCode;
    const calc = this.gstCalculator.calculate({
      supplierStateCode,
      placeOfSupplyStateCode: dto.placeOfSupplyStateCode,
      invoiceDiscount: dto.invoiceDiscount,
      lines: resolvedLines,
    });

    const created = await this.prismaService.$transaction(async (tx) => {
      return tx.invoice.create({
        data: {
          organizationId: orgCtx.organizationId,
          clientId: client.id,
          invoiceNumber: null,
          invoiceDate,
          dueDate,
          status: 'DRAFT',
          currency: orgCtx.organization.currency,
          supplierStateCode: calc.supplierStateCode,
          supplierGstinSnapshot: orgCtx.organization.gstin,
          supplierNameSnapshot: orgCtx.organization.businessName ?? orgCtx.organization.name,
          placeOfSupplyStateCode: calc.placeOfSupplyStateCode,
          supplyType: calc.supplyType,
          clientNameSnapshot: client.name,
          clientGstinSnapshot: client.gstin,
          clientEmailSnapshot: client.email,
          clientAddressSnapshot: this.formatClientAddress(client),
          subtotal: new Prisma.Decimal(calc.subtotal.toFixed(2)),
          lineDiscountTotal: new Prisma.Decimal(calc.lineDiscountTotal.toFixed(2)),
          invoiceDiscount: new Prisma.Decimal(calc.invoiceDiscount.toFixed(2)),
          discountTotal: new Prisma.Decimal(calc.discountTotal.toFixed(2)),
          taxableAmount: new Prisma.Decimal(calc.taxableAmount.toFixed(2)),
          cgstTotal: new Prisma.Decimal(calc.cgstTotal.toFixed(2)),
          sgstTotal: new Prisma.Decimal(calc.sgstTotal.toFixed(2)),
          igstTotal: new Prisma.Decimal(calc.igstTotal.toFixed(2)),
          totalTax: new Prisma.Decimal(calc.totalTax.toFixed(2)),
          grandTotal: new Prisma.Decimal(calc.grandTotal.toFixed(2)),
          notes: dto.notes?.trim() || null,
          termsAndConditions: dto.termsAndConditions?.trim() || null,
          createdById: orgCtx.userId,
          lineItems: {
            create: calc.lines.map((line, idx) => {
              const meta = resolvedLines[idx]!;
              return {
                itemId: meta.itemId,
                itemName: meta.itemName,
                itemDescription: meta.itemDescription,
                itemType: meta.itemType,
                hsnSacCode: meta.hsnSacCode,
                unit: meta.unit,
                quantity: new Prisma.Decimal(line.quantity.toFixed(3)),
                unitPrice: new Prisma.Decimal(line.unitPrice.toFixed(2)),
                grossAmount: new Prisma.Decimal(line.grossAmount.toFixed(2)),
                discountPercent: new Prisma.Decimal(line.discountPercent.toFixed(2)),
                discountAmount: new Prisma.Decimal(line.discountAmount.toFixed(2)),
                taxableAmount: new Prisma.Decimal(line.taxableAmount.toFixed(2)),
                gstRate: new Prisma.Decimal(line.gstRate.toFixed(2)),
                taxTreatment: line.taxTreatment,
                isTaxInclusive: line.isTaxInclusive,
                cgstAmount: new Prisma.Decimal(line.cgstAmount.toFixed(2)),
                sgstAmount: new Prisma.Decimal(line.sgstAmount.toFixed(2)),
                igstAmount: new Prisma.Decimal(line.igstAmount.toFixed(2)),
                totalTax: new Prisma.Decimal(line.totalTax.toFixed(2)),
                totalAmount: new Prisma.Decimal(line.totalAmount.toFixed(2)),
                sortOrder: line.sortOrder,
              };
            }),
          },
        },
        include: { lineItems: true },
      });
    });

    return this.toInvoiceSummary(created);
  }

  async listInvoices(
    organizationId: string,
    query: ListInvoicesQueryDto,
  ): Promise<PaginatedInvoicesResponse> {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const skip = (page - 1) * limit;
    const search = query.search?.trim();

    const where: Prisma.InvoiceWhereInput = {
      organizationId,
      ...(query.status ? { status: query.status } : {}),
      ...(query.clientId ? { clientId: query.clientId } : {}),
      ...(query.invoiceDateFrom || query.invoiceDateTo
        ? {
            invoiceDate: {
              ...(query.invoiceDateFrom ? { gte: new Date(query.invoiceDateFrom) } : {}),
              ...(query.invoiceDateTo ? { lte: new Date(query.invoiceDateTo) } : {}),
            },
          }
        : {}),
      ...(query.dueDateFrom || query.dueDateTo
        ? {
            dueDate: {
              ...(query.dueDateFrom ? { gte: new Date(query.dueDateFrom) } : {}),
              ...(query.dueDateTo ? { lte: new Date(query.dueDateTo) } : {}),
            },
          }
        : {}),
      ...(search
        ? {
            OR: [
              { invoiceNumber: { contains: search, mode: 'insensitive' } },
              { clientNameSnapshot: { contains: search, mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    const sortBy = query.sortBy ?? 'createdAt';
    const sortOrder = query.sortOrder ?? 'desc';

    const [items, total] = await Promise.all([
      this.prismaService.invoice.findMany({
        where,
        orderBy: { [sortBy]: sortOrder },
        skip,
        take: limit,
        include: { lineItems: true },
      }),
      this.prismaService.invoice.count({ where }),
    ]);

    return {
      items: items.map((inv) => this.toInvoiceSummary(inv)),
      meta: {
        total,
        page,
        limit,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    };
  }

  async getInvoice(organizationId: string, invoiceId: string): Promise<InvoiceSummary> {
    const invoice = await this.prismaService.invoice.findFirst({
      where: { id: invoiceId, organizationId },
      include: { lineItems: true },
    });

    if (!invoice) {
      throw new NotFoundException('Invoice not found');
    }

    return this.toInvoiceSummary(invoice);
  }

  async updateDraft(
    orgCtx: OrganizationContext,
    invoiceId: string,
    dto: UpdateInvoiceDto,
  ): Promise<InvoiceSummary> {
    const existing = await this.prismaService.invoice.findFirst({
      where: { id: invoiceId, organizationId: orgCtx.organizationId },
      include: { lineItems: true },
    });

    if (!existing) {
      throw new NotFoundException('Invoice not found');
    }

    if (existing.status !== 'DRAFT') {
      throw new BadRequestException('Only DRAFT invoices can be edited');
    }

    const targetClientId = dto.clientId ?? existing.clientId;
    const client = await this.prismaService.client.findFirst({
      where: { id: targetClientId, organizationId: orgCtx.organizationId },
    });

    if (!client) {
      throw new BadRequestException('Selected client does not exist in this organization');
    }

    const invoiceDate = dto.invoiceDate ? new Date(dto.invoiceDate) : existing.invoiceDate;
    const dueDate =
      dto.dueDate === undefined ? existing.dueDate : dto.dueDate ? new Date(dto.dueDate) : null;
    if (dueDate && dueDate < invoiceDate) {
      throw new BadRequestException('Due date cannot be earlier than invoice date');
    }

    const resolvedLines = dto.lineItems
      ? await this.resolveLineItemsWithCatalog(orgCtx.organizationId, dto.lineItems)
      : existing.lineItems
          .slice()
          .sort((a, b) => a.sortOrder - b.sortOrder)
          .map((l) => ({
            itemId: l.itemId,
            itemName: l.itemName,
            itemDescription: l.itemDescription,
            itemType: l.itemType,
            hsnSacCode: l.hsnSacCode,
            unit: l.unit,
            quantity: l.quantity.toString(),
            unitPrice: l.unitPrice.toString(),
            discountPercent: l.discountPercent.gt(0) ? l.discountPercent.toString() : undefined,
            discountAmount: l.discountPercent.gt(0) ? undefined : l.discountAmount.toString(),
            gstRate: l.gstRate.toString(),
            taxTreatment: l.taxTreatment,
            isTaxInclusive: l.isTaxInclusive,
          }));

    const supplierStateCode = dto.supplierStateCode ?? existing.supplierStateCode;
    const placeOfSupplyStateCode = dto.placeOfSupplyStateCode ?? existing.placeOfSupplyStateCode;
    const invoiceDiscount =
      dto.invoiceDiscount ?? new Decimal(existing.invoiceDiscount.toString()).toFixed(2);

    const calc = this.gstCalculator.calculate({
      supplierStateCode,
      placeOfSupplyStateCode,
      invoiceDiscount,
      lines: resolvedLines,
    });

    const updated = await this.prismaService.$transaction(async (tx) => {
      await tx.invoiceLineItem.deleteMany({
        where: { invoiceId: existing.id },
      });

      return tx.invoice.update({
        where: { id: existing.id },
        data: {
          clientId: client.id,
          invoiceDate,
          dueDate,
          supplierStateCode: calc.supplierStateCode,
          supplierGstinSnapshot: orgCtx.organization.gstin,
          supplierNameSnapshot: orgCtx.organization.businessName ?? orgCtx.organization.name,
          placeOfSupplyStateCode: calc.placeOfSupplyStateCode,
          supplyType: calc.supplyType,
          clientNameSnapshot: client.name,
          clientGstinSnapshot: client.gstin,
          clientEmailSnapshot: client.email,
          clientAddressSnapshot: this.formatClientAddress(client),
          subtotal: new Prisma.Decimal(calc.subtotal.toFixed(2)),
          lineDiscountTotal: new Prisma.Decimal(calc.lineDiscountTotal.toFixed(2)),
          invoiceDiscount: new Prisma.Decimal(calc.invoiceDiscount.toFixed(2)),
          discountTotal: new Prisma.Decimal(calc.discountTotal.toFixed(2)),
          taxableAmount: new Prisma.Decimal(calc.taxableAmount.toFixed(2)),
          cgstTotal: new Prisma.Decimal(calc.cgstTotal.toFixed(2)),
          sgstTotal: new Prisma.Decimal(calc.sgstTotal.toFixed(2)),
          igstTotal: new Prisma.Decimal(calc.igstTotal.toFixed(2)),
          totalTax: new Prisma.Decimal(calc.totalTax.toFixed(2)),
          grandTotal: new Prisma.Decimal(calc.grandTotal.toFixed(2)),
          ...(dto.notes !== undefined ? { notes: dto.notes ? dto.notes.trim() : null } : {}),
          ...(dto.termsAndConditions !== undefined
            ? {
                termsAndConditions: dto.termsAndConditions
                  ? dto.termsAndConditions.trim()
                  : null,
              }
            : {}),
          lineItems: {
            create: calc.lines.map((line, idx) => {
              const meta = resolvedLines[idx]!;
              return {
                itemId: meta.itemId,
                itemName: meta.itemName,
                itemDescription: meta.itemDescription,
                itemType: meta.itemType,
                hsnSacCode: meta.hsnSacCode,
                unit: meta.unit,
                quantity: new Prisma.Decimal(line.quantity.toFixed(3)),
                unitPrice: new Prisma.Decimal(line.unitPrice.toFixed(2)),
                grossAmount: new Prisma.Decimal(line.grossAmount.toFixed(2)),
                discountPercent: new Prisma.Decimal(line.discountPercent.toFixed(2)),
                discountAmount: new Prisma.Decimal(line.discountAmount.toFixed(2)),
                taxableAmount: new Prisma.Decimal(line.taxableAmount.toFixed(2)),
                gstRate: new Prisma.Decimal(line.gstRate.toFixed(2)),
                taxTreatment: line.taxTreatment,
                isTaxInclusive: line.isTaxInclusive,
                cgstAmount: new Prisma.Decimal(line.cgstAmount.toFixed(2)),
                sgstAmount: new Prisma.Decimal(line.sgstAmount.toFixed(2)),
                igstAmount: new Prisma.Decimal(line.igstAmount.toFixed(2)),
                totalTax: new Prisma.Decimal(line.totalTax.toFixed(2)),
                totalAmount: new Prisma.Decimal(line.totalAmount.toFixed(2)),
                sortOrder: line.sortOrder,
              };
            }),
          },
        },
        include: { lineItems: true },
      });
    });

    return this.toInvoiceSummary(updated);
  }

  async deleteDraft(organizationId: string, invoiceId: string): Promise<{ success: true }> {
    const existing = await this.prismaService.invoice.findFirst({
      where: { id: invoiceId, organizationId },
      select: { id: true, status: true },
    });

    if (!existing) {
      throw new NotFoundException('Invoice not found');
    }

    if (existing.status !== 'DRAFT') {
      throw new BadRequestException(
        'Finalized or cancelled invoices cannot be deleted; use cancel for issued invoices',
      );
    }

    await this.prismaService.invoice.delete({
      where: { id: existing.id },
    });

    return { success: true };
  }

  async finalizeInvoice(
    orgCtx: OrganizationContext,
    invoiceId: string,
  ): Promise<InvoiceSummary> {
    const finalized = await this.prismaService.$transaction(async (tx) => {
      // Lock the invoice row to prevent concurrent duplicate finalization of the same draft
      const locked = await tx.$queryRaw<Array<{ id: string; status: string }>>`
        SELECT id, status
        FROM invoices
        WHERE id = ${invoiceId}::uuid
          AND organization_id = ${orgCtx.organizationId}::uuid
        FOR UPDATE
      `;

      const row = locked[0];
      if (!row) {
        throw new NotFoundException('Invoice not found');
      }

      if (row.status !== 'DRAFT') {
        throw new BadRequestException('Only DRAFT invoices can be finalized');
      }

      const invoice = await tx.invoice.findUniqueOrThrow({
        where: { id: row.id },
        include: { lineItems: true, client: true },
      });

      if (invoice.lineItems.length === 0) {
        throw new BadRequestException('Cannot finalize an invoice without line items');
      }

      const fy = getIndianFinancialYear(invoice.invoiceDate);

      // Concurrency-safe atomic sequence allocation per (organizationId, financialYear)
      const seqRows = await tx.$queryRaw<Array<{ last_number: number }>>`
        INSERT INTO invoice_number_sequences (id, organization_id, financial_year, last_number, updated_at)
        VALUES (gen_random_uuid(), ${orgCtx.organizationId}::uuid, ${fy}, 1, NOW())
        ON CONFLICT (organization_id, financial_year)
        DO UPDATE SET
          last_number = invoice_number_sequences.last_number + 1,
          updated_at = NOW()
        RETURNING last_number
      `;

      const nextNum = seqRows[0]?.last_number;
      if (!nextNum) {
        throw new BadRequestException('Unable to allocate invoice number');
      }

      const invoiceNumber = `INV-${fy}-${String(nextNum).padStart(4, '0')}`;

      return tx.invoice.update({
        where: { id: invoice.id },
        data: {
          invoiceNumber,
          status: 'ISSUED',
          finalizedAt: new Date(),
          supplierGstinSnapshot: orgCtx.organization.gstin,
          supplierNameSnapshot: orgCtx.organization.businessName ?? orgCtx.organization.name,
          clientNameSnapshot: invoice.client.name,
          clientGstinSnapshot: invoice.client.gstin,
          clientEmailSnapshot: invoice.client.email,
          clientAddressSnapshot: this.formatClientAddress(invoice.client),
        },
        include: { lineItems: true },
      });
    });

    return this.toInvoiceSummary(finalized);
  }

  async cancelInvoice(
    organizationId: string,
    invoiceId: string,
    dto: CancelInvoiceDto,
  ): Promise<InvoiceSummary> {
    const existing = await this.prismaService.invoice.findFirst({
      where: { id: invoiceId, organizationId },
      select: { id: true, status: true },
    });

    if (!existing) {
      throw new NotFoundException('Invoice not found');
    }

    if (existing.status !== 'ISSUED') {
      throw new BadRequestException('Only ISSUED invoices can be cancelled');
    }

    const cancelled = await this.prismaService.invoice.update({
      where: { id: existing.id },
      data: {
        status: 'CANCELLED',
        cancelledAt: new Date(),
        cancellationReason: dto.reason.trim(),
      },
      include: { lineItems: true },
    });

    return this.toInvoiceSummary(cancelled);
  }

  async generateIssuedInvoicePdf(
    organizationId: string,
    invoiceId: string,
  ): Promise<{ buffer: Buffer; filename: string }> {
    const invoice = await this.prismaService.invoice.findFirst({
      where: { id: invoiceId, organizationId },
      include: {
        lineItems: true,
        organization: {
          select: {
            email: true,
            phone: true,
          },
        },
      },
    });

    if (!invoice) {
      throw new NotFoundException('Invoice not found');
    }

    if (invoice.status !== 'ISSUED') {
      throw new BadRequestException(
        'Official invoice PDFs can only be generated for issued invoices',
      );
    }

    const summary = this.toInvoiceSummary(invoice);
    const buffer = await this.invoicePdfService.generateInvoicePdf(summary, {
      email: invoice.organization.email,
      phone: invoice.organization.phone,
    });

    return {
      buffer,
      filename: buildSafePdfFilename(summary.invoiceNumber, summary.id),
    };
  }
}
