'use client';

import { useCallback, useEffect, useState } from 'react';
import type { DashboardSummaryResponse } from '@invoicelite/shared';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { ApiError, dashboardApi } from '@/lib/api-client';
import {
  DASHBOARD_DATE_PRESETS,
  type DashboardDatePreset,
  formatCurrencyInr,
  getDatePresetRange,
} from '@/lib/dashboard-dates';

interface AnalyticsDashboardProps {
  organizationId: string;
  timezone: string;
}

export function AnalyticsDashboard({ organizationId, timezone }: AnalyticsDashboardProps) {
  const [preset, setPreset] = useState<DashboardDatePreset>('THIS_MONTH');
  const initialRange = getDatePresetRange('THIS_MONTH', timezone);
  const [startDate, setStartDate] = useState(initialRange.startDate);
  const [endDate, setEndDate] = useState(initialRange.endDate);
  const [dateError, setDateError] = useState<string | null>(null);

  const [summary, setSummary] = useState<DashboardSummaryResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const handlePresetChange = (nextPreset: DashboardDatePreset) => {
    setPreset(nextPreset);
    setDateError(null);
    if (nextPreset !== 'CUSTOM') {
      const range = getDatePresetRange(nextPreset, timezone);
      setStartDate(range.startDate);
      setEndDate(range.endDate);
    }
  };

  const fetchSummary = useCallback(
    async (signal?: AbortSignal) => {
      if (startDate > endDate) {
        setDateError('Start date cannot be after end date.');
        return;
      }
      setDateError(null);
      setLoading(true);
      setError(null);
      try {
        const data = await dashboardApi.getSummary(organizationId, {
          startDate,
          endDate,
          signal,
        });
        if (!signal?.aborted) {
          setSummary(data);
        }
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') {
          return;
        }
        if (!signal?.aborted) {
          setSummary(null);
          setError(err instanceof ApiError ? err.message : 'Unable to load dashboard analytics');
        }
      } finally {
        if (!signal?.aborted) {
          setLoading(false);
        }
      }
    },
    [organizationId, startDate, endDate],
  );

  useEffect(() => {
    const controller = new AbortController();
    void fetchSummary(controller.signal);
    return () => controller.abort();
  }, [fetchSummary]);

  const currency = summary?.currency ?? 'INR';
  const maxSeriesVal = summary
    ? Math.max(
        1,
        ...summary.invoicedVsReceived.flatMap((p) => [Number(p.invoiced), Number(p.received)]),
      )
    : 1;

  const totalOutstandingVal = summary
    ? Number(summary.outstandingBreakdown.notYetDueAmount) +
      Number(summary.outstandingBreakdown.overdueAmount)
    : 0;
  const overduePct =
    totalOutstandingVal > 0 && summary
      ? Math.round((Number(summary.outstandingBreakdown.overdueAmount) / totalOutstandingVal) * 100)
      : 0;

  return (
    <div className="space-y-6">
      {/* Header & Date Filter */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Business Dashboard</h1>
          <p className="text-sm text-muted-foreground">
            Period: {startDate} to {endDate} · Timezone: {timezone}
          </p>
        </div>

        <div className="flex flex-wrap items-end gap-2">
          <div className="w-44 space-y-1">
            <Label htmlFor="dashboard-preset" className="text-xs">
              Date Range
            </Label>
            <Select
              value={preset}
              onValueChange={(val) => handlePresetChange(val as DashboardDatePreset)}
            >
              <SelectTrigger id="dashboard-preset" aria-label="Date Range">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {DASHBOARD_DATE_PRESETS.map((opt) => (
                  <SelectItem key={opt.value} value={opt.value}>
                    {opt.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {preset === 'CUSTOM' ? (
            <>
              <div className="space-y-1">
                <Label htmlFor="dashboard-start" className="text-xs">
                  Start Date
                </Label>
                <Input
                  id="dashboard-start"
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="dashboard-end" className="text-xs">
                  End Date
                </Label>
                <Input
                  id="dashboard-end"
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                />
              </div>
            </>
          ) : null}
        </div>
      </div>

      {dateError ? (
        <div
          role="alert"
          className="rounded-md border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive"
        >
          {dateError}
        </div>
      ) : null}

      {loading ? (
        <div className="space-y-4" aria-label="Loading dashboard analytics">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, idx) => (
              <Card key={idx}>
                <CardHeader className="pb-2">
                  <Skeleton className="h-4 w-24" />
                </CardHeader>
                <CardContent>
                  <Skeleton className="h-7 w-32" />
                </CardContent>
              </Card>
            ))}
          </div>
          <Skeleton className="h-64 w-full" />
        </div>
      ) : error ? (
        <Card>
          <CardHeader>
            <CardTitle className="text-destructive">Unable to load dashboard analytics</CardTitle>
            <CardDescription>{error}</CardDescription>
          </CardHeader>
          <CardContent>
            <Button variant="outline" size="sm" onClick={() => void fetchSummary()}>
              Retry
            </Button>
          </CardContent>
        </Card>
      ) : summary ? (
        <>
          {/* 6 KPI Cards */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <Card>
              <CardHeader className="pb-2">
                <CardDescription>Total Invoiced (Period)</CardDescription>
                <CardTitle className="font-mono text-2xl">
                  {formatCurrencyInr(summary.kpis.totalInvoiced, currency)}
                </CardTitle>
              </CardHeader>
              <CardContent className="text-xs text-muted-foreground">
                Issued invoices in selected range
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardDescription>Total Received (Period)</CardDescription>
                <CardTitle className="font-mono text-2xl text-success">
                  {formatCurrencyInr(summary.kpis.totalReceived, currency)}
                </CardTitle>
              </CardHeader>
              <CardContent className="text-xs text-muted-foreground">
                Recorded payments by payment date
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardDescription>Outstanding (Current)</CardDescription>
                <CardTitle className="font-mono text-2xl">
                  {formatCurrencyInr(summary.kpis.outstandingAmount, currency)}
                </CardTitle>
              </CardHeader>
              <CardContent className="text-xs text-muted-foreground">
                Unpaid balance across issued invoices
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardDescription>Overdue (Current)</CardDescription>
                <CardTitle className="font-mono text-2xl text-destructive">
                  {formatCurrencyInr(summary.kpis.overdueAmount, currency)}
                </CardTitle>
              </CardHeader>
              <CardContent className="text-xs text-muted-foreground">
                {summary.kpis.overdueCount} overdue invoice(s) past due date
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardDescription>Total Invoices (Period)</CardDescription>
                <CardTitle className="font-mono text-2xl">
                  {summary.kpis.totalInvoicesCount}
                </CardTitle>
              </CardHeader>
              <CardContent className="text-xs text-muted-foreground">
                Issued invoices (excludes drafts & cancelled)
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardDescription>Paid Invoices (Period)</CardDescription>
                <CardTitle className="font-mono text-2xl">
                  {summary.kpis.paidInvoicesCount}
                </CardTitle>
              </CardHeader>
              <CardContent className="text-xs text-muted-foreground">
                Issued in period with PAID status
              </CardContent>
            </Card>
          </div>

          {/* Invoiced vs Received Chart */}
          <Card>
            <CardHeader>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <CardTitle className="text-base">Invoiced vs Received</CardTitle>
                  <CardDescription>
                    Grouped by {summary.groupBy} (invoiced by issue date, received by payment date)
                  </CardDescription>
                </div>
                <div className="flex items-center gap-4 text-xs">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-sm bg-primary" aria-hidden="true" />
                    Invoiced
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-sm bg-success" aria-hidden="true" />
                    Received
                  </span>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              {summary.invoicedVsReceived.length === 0 ? (
                <p className="py-8 text-center text-sm text-muted-foreground">
                  No issued invoices or recorded payments in the selected period.
                </p>
              ) : (
                <div className="overflow-x-auto pb-2">
                  <div className="flex min-w-[360px] items-end gap-3 pt-4">
                    {summary.invoicedVsReceived.map((pt) => {
                      const invH = Math.max(4, Math.round((Number(pt.invoiced) / maxSeriesVal) * 140));
                      const recH = Math.max(4, Math.round((Number(pt.received) / maxSeriesVal) * 140));
                      return (
                        <div
                          key={pt.period}
                          className="flex flex-1 flex-col items-center gap-1.5"
                        >
                          <div className="flex h-[144px] items-end gap-1">
                            <div
                              className="w-4 rounded-t bg-primary transition-all sm:w-5"
                              style={{ height: `${invH}px` }}
                              title={`Invoiced (${pt.label}): ${formatCurrencyInr(pt.invoiced, currency)}`}
                              aria-label={`Invoiced ${pt.label}: ${formatCurrencyInr(pt.invoiced, currency)}`}
                            />
                            <div
                              className="w-4 rounded-t bg-success transition-all sm:w-5"
                              style={{ height: `${recH}px` }}
                              title={`Received (${pt.label}): ${formatCurrencyInr(pt.received, currency)}`}
                              aria-label={`Received ${pt.label}: ${formatCurrencyInr(pt.received, currency)}`}
                            />
                          </div>
                          <span className="text-[11px] text-muted-foreground">{pt.label}</span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Payment Status Distribution & Outstanding Breakdown */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Payment Status Distribution</CardTitle>
                <CardDescription>
                  Current issued invoices (counts separated from monetary amounts)
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {summary.paymentStatusDistribution.map((item) => {
                  const label = item.status.replace('_', ' ');
                  const badgeVariant =
                    item.status === 'PAID'
                      ? 'success'
                      : item.status === 'PARTIALLY_PAID'
                        ? 'warning'
                        : 'secondary';
                  return (
                    <div
                      key={item.status}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border p-3 text-xs"
                    >
                      <div className="flex items-center gap-2">
                        <Badge variant={badgeVariant}>{label}</Badge>
                        <span className="font-medium">{item.count} invoice(s)</span>
                      </div>
                      <div className="text-right font-mono">
                        <p className="font-medium">
                          Total: {formatCurrencyInr(item.totalAmount, currency)}
                        </p>
                        {item.status !== 'PAID' ? (
                          <p className="text-muted-foreground">
                            Due: {formatCurrencyInr(item.outstandingAmount, currency)}
                          </p>
                        ) : null}
                      </div>
                    </div>
                  );
                })}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base">Outstanding &amp; Overdue Analysis</CardTitle>
                <CardDescription>
                  Current unpaid balance split by due date
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="h-3 w-full overflow-hidden rounded-full bg-muted">
                  {totalOutstandingVal > 0 ? (
                    <div
                      className="h-full bg-destructive"
                      style={{ width: `${overduePct}%` }}
                      aria-label={`Overdue ${overduePct}%`}
                    />
                  ) : null}
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="rounded-md border border-border p-3 text-xs">
                    <p className="text-muted-foreground">Not Yet Due</p>
                    <p className="mt-1 font-mono text-base font-semibold">
                      {formatCurrencyInr(summary.outstandingBreakdown.notYetDueAmount, currency)}
                    </p>
                    <p className="mt-0.5 text-muted-foreground">
                      {summary.outstandingBreakdown.notYetDueCount} invoice(s)
                    </p>
                  </div>
                  <div className="rounded-md border border-destructive/40 bg-destructive/5 p-3 text-xs">
                    <p className="text-destructive">Overdue</p>
                    <p className="mt-1 font-mono text-base font-semibold text-destructive">
                      {formatCurrencyInr(summary.outstandingBreakdown.overdueAmount, currency)}
                    </p>
                    <p className="mt-0.5 text-muted-foreground">
                      {summary.outstandingBreakdown.overdueCount} invoice(s)
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Top Clients & Recent Activity */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Top Clients (Period)</CardTitle>
                <CardDescription>Ranked by issued invoice value</CardDescription>
              </CardHeader>
              <CardContent>
                {summary.topClients.length === 0 ? (
                  <p className="py-6 text-center text-sm text-muted-foreground">
                    No client invoices in the selected period.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {summary.topClients.map((client) => (
                      <div
                        key={client.clientId}
                        className="flex items-center justify-between gap-2 rounded-md border border-border p-2.5 text-xs"
                      >
                        <div>
                          <p className="font-medium">{client.clientName}</p>
                          <p className="text-muted-foreground">
                            {client.invoiceCount} invoice(s) · Paid:{' '}
                            {formatCurrencyInr(client.paidAmount, currency)}
                          </p>
                        </div>
                        <p className="font-mono font-semibold">
                          {formatCurrencyInr(client.invoicedAmount, currency)}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base">Recent Activity</CardTitle>
                <CardDescription>Latest persisted invoice and payment events</CardDescription>
              </CardHeader>
              <CardContent>
                {summary.recentActivity.length === 0 ? (
                  <p className="py-6 text-center text-sm text-muted-foreground">
                    No invoice or payment activity yet.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {summary.recentActivity.map((act) => (
                      <div
                        key={act.id}
                        className="flex items-start justify-between gap-2 rounded-md border border-border p-2.5 text-xs"
                      >
                        <div>
                          <p className="font-medium">{act.title}</p>
                          <p className="text-muted-foreground">{act.description}</p>
                          <p className="text-[11px] text-muted-foreground">
                            {act.timestamp.slice(0, 10)}
                          </p>
                        </div>
                        {act.amount ? (
                          <span className="font-mono font-semibold">
                            {formatCurrencyInr(act.amount, currency)}
                          </span>
                        ) : null}
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </>
      ) : null}
    </div>
  );
}
