import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { PrismaService } from '../../prisma/prisma.service';
import { ItemsService } from './items.service';

describe('ItemsService (Unit)', () => {
  let service: ItemsService;
  let prismaMock: {
    item: {
      create: jest.Mock;
      findMany: jest.Mock;
      count: jest.Mock;
      findFirst: jest.Mock;
      update: jest.Mock;
      delete: jest.Mock;
    };
  };

  const orgId = '11111111-1111-4111-8111-111111111111';
  const now = new Date('2026-12-24T10:00:00.000Z');

  beforeEach(() => {
    prismaMock = {
      item: {
        create: jest.fn(),
        findMany: jest.fn(),
        count: jest.fn(),
        findFirst: jest.fn(),
        update: jest.fn(),
        delete: jest.fn(),
      },
    };
    service = new ItemsService(prismaMock as unknown as PrismaService);
  });

  it('creates a product with Decimal price, normalized SKU, and HSN', async () => {
    prismaMock.item.create.mockResolvedValue({
      id: 'item-1',
      organizationId: orgId,
      name: 'USB-C Hub',
      description: null,
      type: 'PRODUCT',
      sku: 'SKU-HUB-1',
      unit: 'pcs',
      unitPrice: new Prisma.Decimal('1499.95'),
      hsnCode: '8471',
      sacCode: null,
      gstRate: new Prisma.Decimal('18.00'),
      taxTreatment: 'TAXABLE',
      isTaxInclusive: true,
      status: 'ACTIVE',
      createdAt: now,
      updatedAt: now,
    });

    const result = await service.createItem(orgId, {
      name: '  USB-C Hub  ',
      type: 'PRODUCT',
      sku: 'sku-hub-1',
      unitPrice: '1499.95',
      hsnCode: '8471',
      gstRate: '18',
      isTaxInclusive: true,
    });

    expect(result.unitPrice).toBe('1499.95');
    expect(result.gstRate).toBe('18.00');
    expect(result.sku).toBe('SKU-HUB-1');
  });

  it('rejects invalid GST rates, invalid prices, and mismatched HSN/SAC codes', async () => {
    await expect(
      service.createItem(orgId, {
        name: 'Bad Rate',
        unitPrice: '100.00',
        gstRate: '15',
      }),
    ).rejects.toThrow(BadRequestException);

    await expect(
      service.createItem(orgId, {
        name: 'Non-zero Exempt',
        unitPrice: '100.00',
        taxTreatment: 'EXEMPT',
        gstRate: '18',
      }),
    ).rejects.toThrow(BadRequestException);

    await expect(
      service.createItem(orgId, {
        name: 'Bad Price',
        unitPrice: '-50',
      }),
    ).rejects.toThrow(BadRequestException);

    await expect(
      service.createItem(orgId, {
        name: 'Product with SAC',
        type: 'PRODUCT',
        unitPrice: '100.00',
        sacCode: '998314',
      }),
    ).rejects.toThrow(BadRequestException);

    await expect(
      service.createItem(orgId, {
        name: 'Bad HSN',
        type: 'PRODUCT',
        unitPrice: '100.00',
        hsnCode: '84',
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it('throws ConflictException on duplicate SKU within the same organization', async () => {
    prismaMock.item.create.mockRejectedValue(
      new Prisma.PrismaClientKnownRequestError('Unique constraint', {
        code: 'P2002',
        clientVersion: '7.10.1',
      }),
    );

    await expect(
      service.createItem(orgId, { name: 'Dup SKU', sku: 'SKU-1', unitPrice: '100' }),
    ).rejects.toThrow(ConflictException);
  });

  it('lists items with organization scoping, search, type/status filters, and pagination', async () => {
    prismaMock.item.findMany.mockResolvedValue([]);
    prismaMock.item.count.mockResolvedValue(12);

    const res = await service.listItems(orgId, {
      page: 2,
      limit: 5,
      search: 'retainer',
      type: 'SERVICE',
      status: 'ACTIVE',
      sortBy: 'unitPrice',
      sortOrder: 'asc',
    });

    expect(prismaMock.item.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          organizationId: orgId,
          type: 'SERVICE',
          status: 'ACTIVE',
        }),
        skip: 5,
        take: 5,
        orderBy: { unitPrice: 'asc' },
      }),
    );
    expect(res.meta).toEqual({ total: 12, page: 2, limit: 5, totalPages: 3 });
  });

  it('throws NotFoundException when item does not exist in active organization', async () => {
    prismaMock.item.findFirst.mockResolvedValue(null);

    await expect(service.getItem(orgId, 'missing')).rejects.toThrow(NotFoundException);
    await expect(service.updateItem(orgId, 'missing', { name: 'X' })).rejects.toThrow(
      NotFoundException,
    );
    await expect(service.deleteItem(orgId, 'missing')).rejects.toThrow(NotFoundException);
  });
});
