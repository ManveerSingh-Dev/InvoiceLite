import { BadRequestException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { OrganizationContext } from '../../common/decorators/current-organization.decorator';
import type { PrismaService } from '../../prisma/prisma.service';
import {
  getIndianFinancialYearRange,
  getTodayInTimezone,
  resolveDashboardDateRange,
} from './dashboard-date.helpers';
import { DashboardService } from './dashboard.service';

describe('Dashboard Date Helpers & Service (Unit)', () => {
  it('computes today in organization timezone across UTC day boundaries', () => {
    // 2026-12-24T20:00:00Z is 2026-12-25 01:30 IST (Asia/Kolkata)
    const utcEvening = new Date('2026-12-24T20:00:00.000Z');
    expect(getTodayInTimezone('Asia/Kolkata', utcEvening)).toBe('2026-12-25');
    expect(getTodayInTimezone('UTC', utcEvening)).toBe('2026-12-24');
  });

  it('computes Indian Financial Year range (Apr 1 - Mar 31)', () => {
    expect(getIndianFinancialYearRange('2026-12-24')).toEqual({
      startDate: '2026-04-01',
      endDate: '2027-03-31',
    });
    expect(getIndianFinancialYearRange('2027-03-31')).toEqual({
      startDate: '2026-04-01',
      endDate: '2027-03-31',
    });
    expect(getIndianFinancialYearRange('2026-03-31')).toEqual({
      startDate: '2025-04-01',
      endDate: '2026-03-31',
    });
  });

  it('validates custom date ranges and auto-selects grouping', () => {
    const dayRange = resolveDashboardDateRange(
      'Asia/Kolkata',
      '2026-12-01',
      '2026-12-24',
    );
    expect(dayRange.groupBy).toBe('day');

    const weekRange = resolveDashboardDateRange(
      'Asia/Kolkata',
      '2026-10-01',
      '2026-12-24',
    );
    expect(weekRange.groupBy).toBe('week');

    const monthRange = resolveDashboardDateRange(
      'Asia/Kolkata',
      '2026-04-01',
      '2027-03-31',
    );
    expect(monthRange.groupBy).toBe('month');

    expect(() =>
      resolveDashboardDateRange('Asia/Kolkata', '2026-12-25', '2026-12-01'),
    ).toThrow(BadRequestException);
    expect(() =>
      resolveDashboardDateRange('Asia/Kolkata', '2020-01-01', '2026-12-01'),
    ).toThrow(BadRequestException);
  });

  it('aggregates empty organization dashboard cleanly using Decimal strings', async () => {
    const prismaMock = {
      invoice: {
        aggregate: jest
          .fn()
          .mockResolvedValue({ _sum: { grandTotal: null, paidAmount: null }, _count: { id: 0 } }),
        count: jest.fn().mockResolvedValue(0),
        groupBy: jest.fn().mockResolvedValue([]),
        findMany: jest.fn().mockResolvedValue([]),
      },
      payment: {
        aggregate: jest.fn().mockResolvedValue({ _sum: { amount: null } }),
        findMany: jest.fn().mockResolvedValue([]),
      },
      $queryRaw: jest.fn().mockResolvedValue([]),
    } as unknown as PrismaService;

    const orgCtx: OrganizationContext = {
      organizationId: '11111111-1111-4111-8111-111111111111',
      membershipId: 'mem-1',
      userId: 'user-1',
      organization: {
        id: '11111111-1111-4111-8111-111111111111',
        name: 'Acme Studio',
        slug: 'acme',
        businessName: null,
        email: null,
        phone: null,
        timezone: 'Asia/Kolkata',
        currency: 'INR',
        countryCode: 'IN',
        stateCode: '27',
        gstin: null,
        status: 'ACTIVE',
        createdAt: '2026-12-24T00:00:00.000Z',
        updatedAt: '2026-12-24T00:00:00.000Z',
      },
      role: { id: 'r1', key: 'OWNER', name: 'Owner', description: null, isSystem: true },
      permissions: new Set(['report.read']),
    };

    const service = new DashboardService(prismaMock);
    const result = await service.getSummary(orgCtx, {
      startDate: '2026-12-01',
      endDate: '2026-12-24',
    });

    expect(result.kpis).toEqual({
      totalInvoiced: '0.00',
      totalReceived: '0.00',
      outstandingAmount: '0.00',
      overdueAmount: '0.00',
      overdueCount: 0,
      totalInvoicesCount: 0,
      paidInvoicesCount: 0,
    });
    expect(result.paymentStatusDistribution).toHaveLength(3);
    expect(result.invoicedVsReceived).toEqual([]);
    expect(result.topClients).toEqual([]);
    expect(result.recentActivity).toEqual([]);
  });

  it('computes overdue and not-yet-due breakdown accurately with Decimal', async () => {
    const aggMock = jest
      .fn()
      // 1. periodInvoiceAgg
      .mockResolvedValueOnce({
        _sum: { grandTotal: new Prisma.Decimal('5000.00') },
        _count: { id: 3 },
      })
      // 2. outstandingAgg
      .mockResolvedValueOnce({
        _sum: {
          grandTotal: new Prisma.Decimal('5000.00'),
          paidAmount: new Prisma.Decimal('1500.00'),
        },
        _count: { id: 2 },
      })
      // 3. overdueAgg
      .mockResolvedValueOnce({
        _sum: {
          grandTotal: new Prisma.Decimal('2000.00'),
          paidAmount: new Prisma.Decimal('500.00'),
        },
        _count: { id: 1 },
      });

    const prismaMock = {
      invoice: {
        aggregate: aggMock,
        count: jest.fn().mockResolvedValue(1),
        groupBy: jest.fn().mockResolvedValue([]),
        findMany: jest.fn().mockResolvedValue([]),
      },
      payment: {
        aggregate: jest.fn().mockResolvedValue({ _sum: { amount: new Prisma.Decimal('1500.00') } }),
        findMany: jest.fn().mockResolvedValue([]),
      },
      $queryRaw: jest.fn().mockResolvedValue([]),
    } as unknown as PrismaService;

    const orgCtx: OrganizationContext = {
      organizationId: '11111111-1111-4111-8111-111111111111',
      membershipId: 'mem-1',
      userId: 'user-1',
      organization: {
        id: '11111111-1111-4111-8111-111111111111',
        name: 'Acme Studio',
        slug: 'acme',
        businessName: null,
        email: null,
        phone: null,
        timezone: 'Asia/Kolkata',
        currency: 'INR',
        countryCode: 'IN',
        stateCode: '27',
        gstin: null,
        status: 'ACTIVE',
        createdAt: '2026-12-24T00:00:00.000Z',
        updatedAt: '2026-12-24T00:00:00.000Z',
      },
      role: { id: 'r1', key: 'OWNER', name: 'Owner', description: null, isSystem: true },
      permissions: new Set(['report.read']),
    };

    const service = new DashboardService(prismaMock);
    const result = await service.getSummary(orgCtx, {
      startDate: '2026-12-01',
      endDate: '2026-12-24',
    });

    expect(result.kpis.outstandingAmount).toBe('3500.00');
    expect(result.kpis.overdueAmount).toBe('1500.00');
    expect(result.outstandingBreakdown).toEqual({
      notYetDueAmount: '2000.00',
      notYetDueCount: 1,
      overdueAmount: '1500.00',
      overdueCount: 1,
    });
  });
});
