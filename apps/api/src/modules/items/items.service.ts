import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  isValidDecimalPrice,
  isValidGstRateSlab,
  isValidHsnFormat,
  isValidSacFormat,
  type ItemSummary,
  type PaginatedItemsResponse,
} from '@invoicelite/shared';
import { Prisma } from '@prisma/client';
import Decimal from 'decimal.js';
import { PrismaService } from '../../prisma/prisma.service';
import type { CreateItemDto } from './dto/create-item.dto';
import type { ListItemsQueryDto } from './dto/list-items-query.dto';
import type { UpdateItemDto } from './dto/update-item.dto';

@Injectable()
export class ItemsService {
  constructor(private readonly prismaService: PrismaService) {}

  private toItemSummary(item: {
    id: string;
    organizationId: string;
    name: string;
    description: string | null;
    type: ItemSummary['type'];
    sku: string | null;
    unit: string | null;
    unitPrice: Prisma.Decimal;
    hsnCode: string | null;
    sacCode: string | null;
    gstRate: Prisma.Decimal;
    taxTreatment: ItemSummary['taxTreatment'];
    isTaxInclusive: boolean;
    status: ItemSummary['status'];
    createdAt: Date;
    updatedAt: Date;
  }): ItemSummary {
    return {
      ...item,
      unitPrice: new Decimal(item.unitPrice.toString()).toFixed(2),
      gstRate: new Decimal(item.gstRate.toString()).toFixed(2),
      createdAt: item.createdAt.toISOString(),
      updatedAt: item.updatedAt.toISOString(),
    };
  }

  private normalizeOptionalText(value: string | null | undefined): string | null | undefined {
    if (value === undefined) return undefined;
    if (value === null) return null;
    const trimmed = value.trim();
    return trimmed.length > 0 ? trimmed : null;
  }

  private parseDecimalPrice(rawPrice: string): Prisma.Decimal {
    const trimmed = rawPrice.trim();
    if (!isValidDecimalPrice(trimmed)) {
      throw new BadRequestException(
        'Unit price must be a non-negative decimal with up to 2 decimal places',
      );
    }
    const dec = new Decimal(trimmed);
    return new Prisma.Decimal(dec.toFixed(2));
  }

  private validateTaxConfiguration(input: {
    type: 'PRODUCT' | 'SERVICE';
    hsnCode: string | null;
    sacCode: string | null;
    gstRate: string;
    taxTreatment: 'TAXABLE' | 'EXEMPT' | 'NIL_RATED' | 'NON_GST';
  }): Prisma.Decimal {
    if (input.type === 'PRODUCT') {
      if (input.sacCode !== null) {
        throw new BadRequestException('SAC code is only applicable to SERVICE items');
      }
      if (input.hsnCode !== null && !isValidHsnFormat(input.hsnCode)) {
        throw new BadRequestException('Invalid HSN code format (expected 4, 6, or 8 digits)');
      }
    } else {
      if (input.hsnCode !== null) {
        throw new BadRequestException('HSN code is only applicable to PRODUCT items');
      }
      if (input.sacCode !== null && !isValidSacFormat(input.sacCode)) {
        throw new BadRequestException('Invalid SAC code format (expected 6 digits starting with 99)');
      }
    }

    if (!isValidGstRateSlab(input.gstRate)) {
      throw new BadRequestException('GST rate must be one of the standard slabs: 0, 5, 12, 18, 28');
    }

    const rateDecimal = new Decimal(input.gstRate.trim());
    if (input.taxTreatment !== 'TAXABLE' && !rateDecimal.isZero()) {
      throw new BadRequestException(
        `GST rate must be 0 when tax treatment is ${input.taxTreatment}`,
      );
    }

    return new Prisma.Decimal(rateDecimal.toFixed(2));
  }

  private handlePrismaError(error: unknown): never {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      throw new ConflictException('An item with this SKU already exists in this organization');
    }
    throw error;
  }

  async createItem(organizationId: string, dto: CreateItemDto): Promise<ItemSummary> {
    const type = dto.type ?? 'SERVICE';
    const taxTreatment = dto.taxTreatment ?? 'TAXABLE';
    const hsnCode = this.normalizeOptionalText(dto.hsnCode) ?? null;
    const sacCode = this.normalizeOptionalText(dto.sacCode) ?? null;
    const sku = this.normalizeOptionalText(dto.sku)?.toUpperCase() ?? null;
    const unit = this.normalizeOptionalText(dto.unit) ?? (type === 'SERVICE' ? 'hrs' : 'pcs');
    const unitPrice = this.parseDecimalPrice(dto.unitPrice);
    const gstRate = this.validateTaxConfiguration({
      type,
      hsnCode,
      sacCode,
      gstRate: dto.gstRate ?? '0',
      taxTreatment,
    });

    try {
      const created = await this.prismaService.item.create({
        data: {
          organizationId,
          name: dto.name.trim(),
          description: this.normalizeOptionalText(dto.description) ?? null,
          type,
          sku,
          unit,
          unitPrice,
          hsnCode,
          sacCode,
          gstRate,
          taxTreatment,
          isTaxInclusive: dto.isTaxInclusive ?? false,
          status: dto.status ?? 'ACTIVE',
        },
      });
      return this.toItemSummary(created);
    } catch (error) {
      this.handlePrismaError(error);
    }
  }

  async listItems(
    organizationId: string,
    query: ListItemsQueryDto,
  ): Promise<PaginatedItemsResponse> {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const skip = (page - 1) * limit;
    const search = query.search?.trim();

    const where: Prisma.ItemWhereInput = {
      organizationId,
      ...(query.type ? { type: query.type } : {}),
      ...(query.status ? { status: query.status } : {}),
      ...(search
        ? {
            OR: [
              { name: { contains: search, mode: 'insensitive' } },
              { sku: { contains: search, mode: 'insensitive' } },
              { hsnCode: { contains: search, mode: 'insensitive' } },
              { sacCode: { contains: search, mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    const sortBy = query.sortBy ?? 'createdAt';
    const sortOrder = query.sortOrder ?? 'desc';

    const [items, total] = await Promise.all([
      this.prismaService.item.findMany({
        where,
        orderBy: { [sortBy]: sortOrder },
        skip,
        take: limit,
      }),
      this.prismaService.item.count({ where }),
    ]);

    return {
      items: items.map((item) => this.toItemSummary(item)),
      meta: {
        total,
        page,
        limit,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    };
  }

  async getItem(organizationId: string, itemId: string): Promise<ItemSummary> {
    const item = await this.prismaService.item.findFirst({
      where: { id: itemId, organizationId },
    });

    if (!item) {
      throw new NotFoundException('Item not found');
    }

    return this.toItemSummary(item);
  }

  async updateItem(
    organizationId: string,
    itemId: string,
    dto: UpdateItemDto,
  ): Promise<ItemSummary> {
    const existing = await this.prismaService.item.findFirst({
      where: { id: itemId, organizationId },
    });

    if (!existing) {
      throw new NotFoundException('Item not found');
    }

    const effectiveType = dto.type ?? existing.type;
    const effectiveTaxTreatment = dto.taxTreatment ?? existing.taxTreatment;
    const normalizedHsn = this.normalizeOptionalText(dto.hsnCode);
    const normalizedSac = this.normalizeOptionalText(dto.sacCode);
    const effectiveHsn = normalizedHsn === undefined ? existing.hsnCode : normalizedHsn;
    const effectiveSac = normalizedSac === undefined ? existing.sacCode : normalizedSac;
    const effectiveGstRate = dto.gstRate ?? new Decimal(existing.gstRate.toString()).toFixed(0);

    const validatedGstRate = this.validateTaxConfiguration({
      type: effectiveType,
      hsnCode: effectiveHsn,
      sacCode: effectiveSac,
      gstRate: effectiveGstRate,
      taxTreatment: effectiveTaxTreatment,
    });

    const parsedUnitPrice =
      dto.unitPrice !== undefined ? this.parseDecimalPrice(dto.unitPrice) : undefined;

    const normalizedSku = this.normalizeOptionalText(dto.sku);
    const skuValue = typeof normalizedSku === 'string' ? normalizedSku.toUpperCase() : normalizedSku;

    try {
      const updated = await this.prismaService.item.update({
        where: { id: existing.id },
        data: {
          ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
          ...(dto.description !== undefined
            ? { description: this.normalizeOptionalText(dto.description) }
            : {}),
          ...(dto.type !== undefined ? { type: dto.type } : {}),
          ...(skuValue !== undefined ? { sku: skuValue } : {}),
          ...(dto.unit !== undefined ? { unit: this.normalizeOptionalText(dto.unit) } : {}),
          ...(parsedUnitPrice !== undefined ? { unitPrice: parsedUnitPrice } : {}),
          ...(normalizedHsn !== undefined ? { hsnCode: normalizedHsn } : {}),
          ...(normalizedSac !== undefined ? { sacCode: normalizedSac } : {}),
          ...(dto.gstRate !== undefined || dto.taxTreatment !== undefined
            ? { gstRate: validatedGstRate }
            : {}),
          ...(dto.taxTreatment !== undefined ? { taxTreatment: dto.taxTreatment } : {}),
          ...(dto.isTaxInclusive !== undefined ? { isTaxInclusive: dto.isTaxInclusive } : {}),
          ...(dto.status !== undefined ? { status: dto.status } : {}),
        },
      });
      return this.toItemSummary(updated);
    } catch (error) {
      this.handlePrismaError(error);
    }
  }

  async deleteItem(organizationId: string, itemId: string): Promise<{ success: true }> {
    const existing = await this.prismaService.item.findFirst({
      where: { id: itemId, organizationId },
      select: { id: true },
    });

    if (!existing) {
      throw new NotFoundException('Item not found');
    }

    await this.prismaService.item.delete({
      where: { id: existing.id },
    });

    return { success: true };
  }
}
