import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  INDIAN_STATES,
  isValidGstinFormat,
  isValidPanFormat,
  isValidPostalCode,
  type ClientSummary,
  type PaginatedClientsResponse,
} from '@invoicelite/shared';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import type { CreateClientDto } from './dto/create-client.dto';
import type { ListClientsQueryDto } from './dto/list-clients-query.dto';
import type { UpdateClientDto } from './dto/update-client.dto';

const VALID_STATE_CODES = new Set(INDIAN_STATES.map((s) => s.code));

@Injectable()
export class ClientsService {
  constructor(private readonly prismaService: PrismaService) {}

  private toClientSummary(client: {
    id: string;
    organizationId: string;
    name: string;
    clientType: ClientSummary['clientType'];
    email: string | null;
    phone: string | null;
    alternatePhone: string | null;
    website: string | null;
    gstin: string | null;
    pan: string | null;
    billingLine1: string | null;
    billingLine2: string | null;
    city: string | null;
    state: string | null;
    stateCode: string | null;
    postalCode: string | null;
    countryCode: string;
    notes: string | null;
    status: ClientSummary['status'];
    createdAt: Date;
    updatedAt: Date;
  }): ClientSummary {
    return {
      ...client,
      createdAt: client.createdAt.toISOString(),
      updatedAt: client.updatedAt.toISOString(),
    };
  }

  private normalizeOptionalText(value: string | null | undefined): string | null | undefined {
    if (value === undefined) return undefined;
    if (value === null) return null;
    const trimmed = value.trim();
    return trimmed.length > 0 ? trimmed : null;
  }

  private validateTaxAndLocationFields(input: {
    gstin?: string | null;
    pan?: string | null;
    postalCode?: string | null;
    stateCode?: string | null;
    countryCode: string;
  }): { gstin?: string | null; pan?: string | null; stateCode?: string | null } {
    let normalizedGstin = input.gstin;
    if (typeof normalizedGstin === 'string') {
      normalizedGstin = normalizedGstin.trim().toUpperCase();
      if (!isValidGstinFormat(normalizedGstin)) {
        throw new BadRequestException('Invalid Indian GSTIN format');
      }
    }

    let normalizedPan = input.pan;
    if (typeof normalizedPan === 'string') {
      normalizedPan = normalizedPan.trim().toUpperCase();
      if (!isValidPanFormat(normalizedPan)) {
        throw new BadRequestException('Invalid Indian PAN format');
      }
    }

    if (typeof input.postalCode === 'string' && input.postalCode.length > 0) {
      if (!isValidPostalCode(input.postalCode, input.countryCode)) {
        throw new BadRequestException(
          input.countryCode === 'IN'
            ? 'Invalid Indian PIN code (expected 6 digits)'
            : 'Invalid postal code format',
        );
      }
    }

    let normalizedStateCode = input.stateCode;
    if (typeof normalizedStateCode === 'string') {
      normalizedStateCode = normalizedStateCode.trim();
      if (!VALID_STATE_CODES.has(normalizedStateCode)) {
        throw new BadRequestException('Invalid Indian GST state code');
      }
    }

    if (typeof normalizedGstin === 'string') {
      const gstinState = normalizedGstin.slice(0, 2);
      if (typeof normalizedStateCode === 'string' && normalizedStateCode !== gstinState) {
        throw new BadRequestException('State code does not match the GSTIN state prefix');
      }
      if (normalizedStateCode === undefined) {
        normalizedStateCode = gstinState;
      }
    }

    return {
      gstin: normalizedGstin,
      pan: normalizedPan,
      stateCode: normalizedStateCode,
    };
  }

  private handlePrismaError(error: unknown): never {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      throw new ConflictException('A client with this GSTIN already exists in this organization');
    }
    throw error;
  }

  async createClient(organizationId: string, dto: CreateClientDto): Promise<ClientSummary> {
    const countryCode = (dto.countryCode?.trim() || 'IN').toUpperCase();
    const email = this.normalizeOptionalText(dto.email)?.toLowerCase() ?? null;
    const phone = this.normalizeOptionalText(dto.phone) ?? null;
    const alternatePhone = this.normalizeOptionalText(dto.alternatePhone) ?? null;
    const website = this.normalizeOptionalText(dto.website) ?? null;
    const billingLine1 = this.normalizeOptionalText(dto.billingLine1) ?? null;
    const billingLine2 = this.normalizeOptionalText(dto.billingLine2) ?? null;
    const city = this.normalizeOptionalText(dto.city) ?? null;
    const state = this.normalizeOptionalText(dto.state) ?? null;
    const postalCode = this.normalizeOptionalText(dto.postalCode) ?? null;
    const notes = this.normalizeOptionalText(dto.notes) ?? null;

    const validated = this.validateTaxAndLocationFields({
      gstin: this.normalizeOptionalText(dto.gstin) ?? null,
      pan: this.normalizeOptionalText(dto.pan) ?? null,
      postalCode,
      stateCode: this.normalizeOptionalText(dto.stateCode),
      countryCode,
    });

    try {
      const created = await this.prismaService.client.create({
        data: {
          organizationId,
          name: dto.name.trim(),
          clientType: dto.clientType ?? 'BUSINESS',
          email,
          phone,
          alternatePhone,
          website,
          gstin: validated.gstin ?? null,
          pan: validated.pan ?? null,
          billingLine1,
          billingLine2,
          city,
          state,
          stateCode: validated.stateCode ?? null,
          postalCode,
          countryCode,
          notes,
          status: dto.status ?? 'ACTIVE',
        },
      });
      return this.toClientSummary(created);
    } catch (error) {
      this.handlePrismaError(error);
    }
  }

  async listClients(
    organizationId: string,
    query: ListClientsQueryDto,
  ): Promise<PaginatedClientsResponse> {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const skip = (page - 1) * limit;
    const search = query.search?.trim();

    const where: Prisma.ClientWhereInput = {
      organizationId,
      ...(query.status ? { status: query.status } : {}),
      ...(search
        ? {
            OR: [
              { name: { contains: search, mode: 'insensitive' } },
              { email: { contains: search, mode: 'insensitive' } },
              { phone: { contains: search, mode: 'insensitive' } },
              { gstin: { contains: search, mode: 'insensitive' } },
              { city: { contains: search, mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    const sortBy = query.sortBy ?? 'createdAt';
    const sortOrder = query.sortOrder ?? 'desc';

    const [items, total] = await Promise.all([
      this.prismaService.client.findMany({
        where,
        orderBy: { [sortBy]: sortOrder },
        skip,
        take: limit,
      }),
      this.prismaService.client.count({ where }),
    ]);

    return {
      items: items.map((item) => this.toClientSummary(item)),
      meta: {
        total,
        page,
        limit,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    };
  }

  async getClient(organizationId: string, clientId: string): Promise<ClientSummary> {
    const client = await this.prismaService.client.findFirst({
      where: { id: clientId, organizationId },
    });

    if (!client) {
      throw new NotFoundException('Client not found');
    }

    return this.toClientSummary(client);
  }

  async updateClient(
    organizationId: string,
    clientId: string,
    dto: UpdateClientDto,
  ): Promise<ClientSummary> {
    const existing = await this.prismaService.client.findFirst({
      where: { id: clientId, organizationId },
    });

    if (!existing) {
      throw new NotFoundException('Client not found');
    }

    const countryCode = (dto.countryCode?.trim() || existing.countryCode).toUpperCase();
    const email = this.normalizeOptionalText(dto.email);
    const normalizedEmail = typeof email === 'string' ? email.toLowerCase() : email;
    const postalCode = this.normalizeOptionalText(dto.postalCode);
    const effectivePostalCode = postalCode === undefined ? existing.postalCode : postalCode;

    const validated = this.validateTaxAndLocationFields({
      gstin: this.normalizeOptionalText(dto.gstin),
      pan: this.normalizeOptionalText(dto.pan),
      postalCode: effectivePostalCode,
      stateCode: this.normalizeOptionalText(dto.stateCode),
      countryCode,
    });

    try {
      const updated = await this.prismaService.client.update({
        where: { id: existing.id },
        data: {
          ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
          ...(dto.clientType !== undefined ? { clientType: dto.clientType } : {}),
          ...(normalizedEmail !== undefined ? { email: normalizedEmail } : {}),
          ...(dto.phone !== undefined ? { phone: this.normalizeOptionalText(dto.phone) } : {}),
          ...(dto.alternatePhone !== undefined
            ? { alternatePhone: this.normalizeOptionalText(dto.alternatePhone) }
            : {}),
          ...(dto.website !== undefined
            ? { website: this.normalizeOptionalText(dto.website) }
            : {}),
          ...(validated.gstin !== undefined ? { gstin: validated.gstin } : {}),
          ...(validated.pan !== undefined ? { pan: validated.pan } : {}),
          ...(dto.billingLine1 !== undefined
            ? { billingLine1: this.normalizeOptionalText(dto.billingLine1) }
            : {}),
          ...(dto.billingLine2 !== undefined
            ? { billingLine2: this.normalizeOptionalText(dto.billingLine2) }
            : {}),
          ...(dto.city !== undefined ? { city: this.normalizeOptionalText(dto.city) } : {}),
          ...(dto.state !== undefined ? { state: this.normalizeOptionalText(dto.state) } : {}),
          ...(validated.stateCode !== undefined ? { stateCode: validated.stateCode } : {}),
          ...(postalCode !== undefined ? { postalCode } : {}),
          ...(dto.countryCode !== undefined ? { countryCode } : {}),
          ...(dto.notes !== undefined ? { notes: this.normalizeOptionalText(dto.notes) } : {}),
          ...(dto.status !== undefined ? { status: dto.status } : {}),
        },
      });
      return this.toClientSummary(updated);
    } catch (error) {
      this.handlePrismaError(error);
    }
  }

  async deleteClient(organizationId: string, clientId: string): Promise<{ success: true }> {
    const existing = await this.prismaService.client.findFirst({
      where: { id: clientId, organizationId },
      select: { id: true },
    });

    if (!existing) {
      throw new NotFoundException('Client not found');
    }

    const invoiceCount = await this.prismaService.invoice.count({
      where: { clientId: existing.id, organizationId },
    });
    if (invoiceCount > 0) {
      throw new ConflictException('Cannot delete a client with existing invoices');
    }

    await this.prismaService.client.delete({
      where: { id: existing.id },
    });

    return { success: true };
  }
}
