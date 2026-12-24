import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { PrismaService } from '../../prisma/prisma.service';
import { ClientsService } from './clients.service';

describe('ClientsService (Unit)', () => {
  let service: ClientsService;
  let prismaMock: {
    client: {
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
      client: {
        create: jest.fn(),
        findMany: jest.fn(),
        count: jest.fn(),
        findFirst: jest.fn(),
        update: jest.fn(),
        delete: jest.fn(),
      },
    };
    service = new ClientsService(prismaMock as unknown as PrismaService);
  });

  it('creates a client, normalizes GSTIN/PAN/email, and derives stateCode from GSTIN', async () => {
    prismaMock.client.create.mockResolvedValue({
      id: 'client-1',
      organizationId: orgId,
      name: 'Kiran Enterprises',
      clientType: 'BUSINESS',
      email: 'billing@kiran.in',
      phone: '+91 9820012345',
      alternatePhone: null,
      website: null,
      gstin: '27ABCDE1234F1Z5',
      pan: 'ABCDE1234F',
      billingLine1: null,
      billingLine2: null,
      city: 'Mumbai',
      state: 'Maharashtra',
      stateCode: '27',
      postalCode: '400050',
      countryCode: 'IN',
      notes: null,
      status: 'ACTIVE',
      createdAt: now,
      updatedAt: now,
    });

    const result = await service.createClient(orgId, {
      name: '  Kiran Enterprises  ',
      email: 'Billing@Kiran.in',
      gstin: '27abcde1234f1z5',
      pan: 'abcde1234f',
      postalCode: '400050',
    });

    expect(prismaMock.client.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          organizationId: orgId,
          name: 'Kiran Enterprises',
          email: 'billing@kiran.in',
          gstin: '27ABCDE1234F1Z5',
          pan: 'ABCDE1234F',
          stateCode: '27',
        }),
      }),
    );
    expect(result.gstin).toBe('27ABCDE1234F1Z5');
  });

  it('rejects invalid GSTIN, PAN, and Indian PIN formats', async () => {
    await expect(
      service.createClient(orgId, { name: 'Bad GSTIN', gstin: 'INVALID' }),
    ).rejects.toThrow(BadRequestException);

    await expect(
      service.createClient(orgId, { name: 'Bad PAN', pan: '12345' }),
    ).rejects.toThrow(BadRequestException);

    await expect(
      service.createClient(orgId, { name: 'Bad PIN', postalCode: '000001', countryCode: 'IN' }),
    ).rejects.toThrow(BadRequestException);
  });

  it('throws ConflictException on duplicate GSTIN within the same organization', async () => {
    prismaMock.client.create.mockRejectedValue(
      new Prisma.PrismaClientKnownRequestError('Unique constraint', {
        code: 'P2002',
        clientVersion: '7.10.1',
      }),
    );

    await expect(
      service.createClient(orgId, { name: 'Dup Client', gstin: '27ABCDE1234F1Z5' }),
    ).rejects.toThrow(ConflictException);
  });

  it('lists clients with organization scoping, search, status filter, and pagination', async () => {
    prismaMock.client.findMany.mockResolvedValue([]);
    prismaMock.client.count.mockResolvedValue(25);

    const res = await service.listClients(orgId, {
      page: 2,
      limit: 10,
      search: 'kiran',
      status: 'ACTIVE',
      sortBy: 'name',
      sortOrder: 'asc',
    });

    expect(prismaMock.client.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          organizationId: orgId,
          status: 'ACTIVE',
        }),
        skip: 10,
        take: 10,
        orderBy: { name: 'asc' },
      }),
    );
    expect(res.meta).toEqual({ total: 25, page: 2, limit: 10, totalPages: 3 });
  });

  it('throws NotFoundException when client does not exist in active organization', async () => {
    prismaMock.client.findFirst.mockResolvedValue(null);

    await expect(service.getClient(orgId, 'missing-id')).rejects.toThrow(NotFoundException);
    await expect(service.updateClient(orgId, 'missing-id', { name: 'X' })).rejects.toThrow(
      NotFoundException,
    );
    await expect(service.deleteClient(orgId, 'missing-id')).rejects.toThrow(NotFoundException);
  });
});
