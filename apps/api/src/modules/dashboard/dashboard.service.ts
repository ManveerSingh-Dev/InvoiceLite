import { Injectable } from '@nestjs/common';
import type {
  DashboardInvoicedVsReceivedPoint,
  DashboardPaymentStatusItem,
  DashboardRecentActivityItem,
  DashboardSummaryResponse,
  DashboardTopClientItem,
  InvoicePaymentStatus,
} from '@invoicelite/shared';
import { Prisma } from '@prisma/client';
import Decimal from 'decimal.js';
import type { OrganizationContext } from '../../common/decorators/current-organization.decorator';
import { PrismaService } from '../../prisma/prisma.service';
import {
  formatPeriodLabel,
  parseCalendarDateUtc,
  resolveDashboardDateRange,
} from './dashboard-date.helpers';
import type { DashboardSummaryQueryDto } from './dto/dashboard-summary-query.dto';

function toDec(val: Prisma.Decimal | string | number | null | undefined): Decimal {
  if (val === null || val === undefined) {
    return new Decimal(0);
  }
  return new Decimal(val.toString());
}

@Injectable()
export class DashboardService {
  constructor(private readonly prismaService: PrismaService) {}

  async getSummary(
    orgCtx: OrganizationContext,
    query: DashboardSummaryQueryDto,
  ): Promise<DashboardSummaryResponse> {
    const orgId = orgCtx.organizationId;
    const timezone = orgCtx.organization.timezone || 'Asia/Kolkata';
    const { today, startDate, endDate, groupBy } = resolveDashboardDateRange(
      timezone,
      query.startDate,
      query.endDate,
      query.groupBy,
    );

    const startDateObj = parseCalendarDateUtc(startDate);
    const endDateObj = parseCalendarDateUtc(endDate);
    const todayDateObj = parseCalendarDateUtc(today);

    const truncUnit =
      groupBy === 'day'
        ? Prisma.sql`'day'`
        : groupBy === 'week'
          ? Prisma.sql`'week'`
          : Prisma.sql`'month'`;

    const [
      periodInvoiceAgg,
      periodPaidCount,
      periodPaymentAgg,
      outstandingAgg,
      overdueAgg,
      invoicedSeriesRows,
      receivedSeriesRows,
      paymentStatusRows,
      topClientRows,
      recentInvoices,
      recentPayments,
    ] = await Promise.all([
      // 1. Total invoiced & count within period (ISSUED only)
      this.prismaService.invoice.aggregate({
        where: {
          organizationId: orgId,
          status: 'ISSUED',
          invoiceDate: { gte: startDateObj, lte: endDateObj },
        },
        _sum: { grandTotal: true },
        _count: { id: true },
      }),

      // 2. Paid invoices count within period (ISSUED + PAID)
      this.prismaService.invoice.count({
        where: {
          organizationId: orgId,
          status: 'ISSUED',
          paymentStatus: 'PAID',
          invoiceDate: { gte: startDateObj, lte: endDateObj },
        },
      }),

      // 3. Total received within period (RECORDED payments only)
      this.prismaService.payment.aggregate({
        where: {
          organizationId: orgId,
          status: 'RECORDED',
          paymentDate: { gte: startDateObj, lte: endDateObj },
        },
        _sum: { amount: true },
      }),

      // 4. Current total outstanding across all ISSUED invoices
      this.prismaService.invoice.aggregate({
        where: {
          organizationId: orgId,
          status: 'ISSUED',
          paymentStatus: { in: ['UNPAID', 'PARTIALLY_PAID'] },
        },
        _sum: { grandTotal: true, paidAmount: true },
        _count: { id: true },
      }),

      // 5. Current overdue across ISSUED unpaid/partial invoices with dueDate < today
      this.prismaService.invoice.aggregate({
        where: {
          organizationId: orgId,
          status: 'ISSUED',
          paymentStatus: { in: ['UNPAID', 'PARTIALLY_PAID'] },
          dueDate: { lt: todayDateObj },
        },
        _sum: { grandTotal: true, paidAmount: true },
        _count: { id: true },
      }),

      // 6. Time-series: Invoiced by period
      this.prismaService.$queryRaw<Array<{ period: Date; total: Prisma.Decimal }>>`
        SELECT DATE_TRUNC(${truncUnit}, invoice_date)::date AS period,
               COALESCE(SUM(grand_total), 0) AS total
        FROM invoices
        WHERE organization_id = ${orgId}::uuid
          AND status = 'ISSUED'
          AND invoice_date >= ${startDateObj}::date
          AND invoice_date <= ${endDateObj}::date
        GROUP BY 1
        ORDER BY 1 ASC
      `,

      // 7. Time-series: Received by period
      this.prismaService.$queryRaw<Array<{ period: Date; total: Prisma.Decimal }>>`
        SELECT DATE_TRUNC(${truncUnit}, payment_date)::date AS period,
               COALESCE(SUM(amount), 0) AS total
        FROM payments
        WHERE organization_id = ${orgId}::uuid
          AND status = 'RECORDED'
          AND payment_date >= ${startDateObj}::date
          AND payment_date <= ${endDateObj}::date
        GROUP BY 1
        ORDER BY 1 ASC
      `,

      // 8. Current Payment Status Distribution across ISSUED invoices
      this.prismaService.invoice.groupBy({
        by: ['paymentStatus'],
        where: {
          organizationId: orgId,
          status: 'ISSUED',
        },
        _count: { id: true },
        _sum: { grandTotal: true, paidAmount: true },
      }),

      // 9. Top 5 Clients within selected period (by issued invoice total)
      this.prismaService.$queryRaw<
        Array<{
          client_id: string;
          client_name: string;
          invoiced_amount: Prisma.Decimal;
          paid_amount: Prisma.Decimal;
          invoice_count: bigint;
        }>
      >`
        SELECT client_id,
               MAX(client_name_snapshot) AS client_name,
               COALESCE(SUM(grand_total), 0) AS invoiced_amount,
               COALESCE(SUM(paid_amount), 0) AS paid_amount,
               COUNT(*)::bigint AS invoice_count
        FROM invoices
        WHERE organization_id = ${orgId}::uuid
          AND status = 'ISSUED'
          AND invoice_date >= ${startDateObj}::date
          AND invoice_date <= ${endDateObj}::date
        GROUP BY client_id
        ORDER BY invoiced_amount DESC
        LIMIT 5
      `,

      // 10. Recent invoice lifecycle events
      this.prismaService.invoice.findMany({
        where: {
          organizationId: orgId,
          status: { in: ['ISSUED', 'CANCELLED'] },
        },
        select: {
          id: true,
          invoiceNumber: true,
          clientNameSnapshot: true,
          grandTotal: true,
          status: true,
          finalizedAt: true,
          cancelledAt: true,
          cancellationReason: true,
          updatedAt: true,
        },
        orderBy: { updatedAt: 'desc' },
        take: 8,
      }),

      // 11. Recent payment events
      this.prismaService.payment.findMany({
        where: { organizationId: orgId },
        select: {
          id: true,
          amount: true,
          paymentMethod: true,
          status: true,
          voidReason: true,
          voidedAt: true,
          createdAt: true,
          invoice: {
            select: { invoiceNumber: true, clientNameSnapshot: true },
          },
        },
        orderBy: { updatedAt: 'desc' },
        take: 8,
      }),
    ]);

    const totalInvoiced = toDec(periodInvoiceAgg._sum.grandTotal);
    const totalReceived = toDec(periodPaymentAgg._sum.amount);

    const totalOutstanding = Decimal.max(
      new Decimal(0),
      toDec(outstandingAgg._sum.grandTotal).minus(toDec(outstandingAgg._sum.paidAmount)),
    );
    const totalUnpaidCount = outstandingAgg._count.id;

    const overdueAmount = Decimal.max(
      new Decimal(0),
      toDec(overdueAgg._sum.grandTotal).minus(toDec(overdueAgg._sum.paidAmount)),
    );
    const overdueCount = overdueAgg._count.id;

    const notYetDueAmount = Decimal.max(
      new Decimal(0),
      totalOutstanding.minus(overdueAmount),
    );
    const notYetDueCount = Math.max(0, totalUnpaidCount - overdueCount);

    // Merge time-series buckets chronologically
    const seriesMap = new Map<string, { invoiced: Decimal; received: Decimal }>();
    for (const row of invoicedSeriesRows) {
      const key = row.period.toISOString().slice(0, 10);
      const entry = seriesMap.get(key) ?? {
        invoiced: new Decimal(0),
        received: new Decimal(0),
      };
      entry.invoiced = toDec(row.total);
      seriesMap.set(key, entry);
    }
    for (const row of receivedSeriesRows) {
      const key = row.period.toISOString().slice(0, 10);
      const entry = seriesMap.get(key) ?? {
        invoiced: new Decimal(0),
        received: new Decimal(0),
      };
      entry.received = toDec(row.total);
      seriesMap.set(key, entry);
    }

    const invoicedVsReceived: DashboardInvoicedVsReceivedPoint[] = Array.from(
      seriesMap.entries(),
    )
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([period, vals]) => ({
        period,
        label: formatPeriodLabel(period, groupBy),
        invoiced: vals.invoiced.toFixed(2),
        received: vals.received.toFixed(2),
      }));

    // Payment Status Distribution (always include all 3 statuses for consistent UI)
    const statusMap = new Map<
      InvoicePaymentStatus,
      { count: number; totalAmount: Decimal; outstandingAmount: Decimal }
    >([
      ['UNPAID', { count: 0, totalAmount: new Decimal(0), outstandingAmount: new Decimal(0) }],
      [
        'PARTIALLY_PAID',
        { count: 0, totalAmount: new Decimal(0), outstandingAmount: new Decimal(0) },
      ],
      ['PAID', { count: 0, totalAmount: new Decimal(0), outstandingAmount: new Decimal(0) }],
    ]);

    for (const row of paymentStatusRows) {
      const total = toDec(row._sum.grandTotal);
      const paid = toDec(row._sum.paidAmount);
      const outstanding = Decimal.max(new Decimal(0), total.minus(paid));
      statusMap.set(row.paymentStatus, {
        count: row._count.id,
        totalAmount: total,
        outstandingAmount: outstanding,
      });
    }

    const paymentStatusDistribution: DashboardPaymentStatusItem[] = (
      ['UNPAID', 'PARTIALLY_PAID', 'PAID'] as const
    ).map((status) => {
      const entry = statusMap.get(status)!;
      return {
        status,
        count: entry.count,
        totalAmount: entry.totalAmount.toFixed(2),
        outstandingAmount: entry.outstandingAmount.toFixed(2),
      };
    });

    const topClients: DashboardTopClientItem[] = topClientRows.map((row) => ({
      clientId: row.client_id,
      clientName: row.client_name,
      invoicedAmount: toDec(row.invoiced_amount).toFixed(2),
      paidAmount: toDec(row.paid_amount).toFixed(2),
      invoiceCount: Number(row.invoice_count),
    }));

    const activityItems: DashboardRecentActivityItem[] = [];
    for (const inv of recentInvoices) {
      if (inv.finalizedAt) {
        activityItems.push({
          id: `inv-issued-${inv.id}`,
          type: 'INVOICE_ISSUED',
          timestamp: inv.finalizedAt.toISOString(),
          title: `Invoice ${inv.invoiceNumber ?? ''} issued`.trim(),
          description: inv.clientNameSnapshot,
          amount: toDec(inv.grandTotal).toFixed(2),
        });
      }
      if (inv.status === 'CANCELLED' && inv.cancelledAt) {
        activityItems.push({
          id: `inv-cancelled-${inv.id}`,
          type: 'INVOICE_CANCELLED',
          timestamp: inv.cancelledAt.toISOString(),
          title: `Invoice ${inv.invoiceNumber ?? ''} cancelled`.trim(),
          description: inv.cancellationReason ?? inv.clientNameSnapshot,
          amount: toDec(inv.grandTotal).toFixed(2),
        });
      }
    }
    for (const pmt of recentPayments) {
      activityItems.push({
        id: `pmt-rec-${pmt.id}`,
        type: 'PAYMENT_RECORDED',
        timestamp: pmt.createdAt.toISOString(),
        title: `Payment recorded (${pmt.paymentMethod})`,
        description: `${pmt.invoice.invoiceNumber ?? 'Invoice'} · ${pmt.invoice.clientNameSnapshot}`,
        amount: toDec(pmt.amount).toFixed(2),
      });
      if (pmt.status === 'VOIDED' && pmt.voidedAt) {
        activityItems.push({
          id: `pmt-void-${pmt.id}`,
          type: 'PAYMENT_VOIDED',
          timestamp: pmt.voidedAt.toISOString(),
          title: 'Payment voided',
          description: `${pmt.invoice.invoiceNumber ?? 'Invoice'}${pmt.voidReason ? ` · ${pmt.voidReason}` : ''}`,
          amount: toDec(pmt.amount).toFixed(2),
        });
      }
    }

    const recentActivity = activityItems
      .sort((a, b) => b.timestamp.localeCompare(a.timestamp))
      .slice(0, 8);

    return {
      organizationId: orgId,
      currency: orgCtx.organization.currency,
      timezone,
      startDate,
      endDate,
      groupBy,
      kpis: {
        totalInvoiced: totalInvoiced.toFixed(2),
        totalReceived: totalReceived.toFixed(2),
        outstandingAmount: totalOutstanding.toFixed(2),
        overdueAmount: overdueAmount.toFixed(2),
        overdueCount,
        totalInvoicesCount: periodInvoiceAgg._count.id,
        paidInvoicesCount: periodPaidCount,
      },
      invoicedVsReceived,
      paymentStatusDistribution,
      outstandingBreakdown: {
        notYetDueAmount: notYetDueAmount.toFixed(2),
        notYetDueCount,
        overdueAmount: overdueAmount.toFixed(2),
        overdueCount,
      },
      topClients,
      recentActivity,
    };
  }
}
