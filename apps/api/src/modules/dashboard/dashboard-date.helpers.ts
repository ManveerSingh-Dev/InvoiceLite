import { BadRequestException } from '@nestjs/common';
import type { DashboardGroupBy } from '@invoicelite/shared';

const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const MAX_RANGE_DAYS = 731;

/**
 * Returns today's calendar date (YYYY-MM-DD) in the given IANA timezone,
 * falling back to Asia/Kolkata if the timezone string is invalid.
 */
export function getTodayInTimezone(timezone: string, now: Date = new Date()): string {
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: timezone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(now);
  } catch {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Kolkata',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(now);
  }
}

export function parseCalendarDateUtc(dateStr: string): Date {
  if (!DATE_REGEX.test(dateStr)) {
    throw new BadRequestException(`Invalid date format "${dateStr}". Expected YYYY-MM-DD.`);
  }
  const [yStr, mStr, dStr] = dateStr.split('-');
  const year = Number(yStr);
  const month = Number(mStr);
  const day = Number(dStr);
  const dt = new Date(Date.UTC(year, month - 1, day));
  if (
    dt.getUTCFullYear() !== year ||
    dt.getUTCMonth() !== month - 1 ||
    dt.getUTCDate() !== day
  ) {
    throw new BadRequestException(`Invalid calendar date "${dateStr}".`);
  }
  return dt;
}

export function getIndianFinancialYearRange(todayStr: string): {
  startDate: string;
  endDate: string;
} {
  const dt = parseCalendarDateUtc(todayStr);
  const year = dt.getUTCFullYear();
  const month = dt.getUTCMonth() + 1; // 1..12
  const fyStartYear = month >= 4 ? year : year - 1;
  return {
    startDate: `${fyStartYear}-04-01`,
    endDate: `${fyStartYear + 1}-03-31`,
  };
}

export function resolveDashboardDateRange(
  timezone: string,
  startDateParam?: string,
  endDateParam?: string,
  groupByParam?: DashboardGroupBy,
  now: Date = new Date(),
): {
  today: string;
  startDate: string;
  endDate: string;
  groupBy: DashboardGroupBy;
} {
  const today = getTodayInTimezone(timezone, now);
  const defaultStart = `${today.slice(0, 7)}-01`;
  const startDate = startDateParam ?? defaultStart;
  const endDate = endDateParam ?? today;

  const startUtc = parseCalendarDateUtc(startDate);
  const endUtc = parseCalendarDateUtc(endDate);

  if (startUtc.getTime() > endUtc.getTime()) {
    throw new BadRequestException('startDate cannot be after endDate');
  }

  const diffDays = Math.floor((endUtc.getTime() - startUtc.getTime()) / 86_400_000) + 1;
  if (diffDays > MAX_RANGE_DAYS) {
    throw new BadRequestException(`Date range cannot exceed ${MAX_RANGE_DAYS} days`);
  }

  const groupBy: DashboardGroupBy =
    groupByParam ?? (diffDays <= 31 ? 'day' : diffDays <= 120 ? 'week' : 'month');

  return { today, startDate, endDate, groupBy };
}

export function formatPeriodLabel(periodStr: string, groupBy: DashboardGroupBy): string {
  const dt = parseCalendarDateUtc(periodStr);
  if (groupBy === 'month') {
    return dt.toLocaleDateString('en-IN', {
      month: 'short',
      year: '2-digit',
      timeZone: 'UTC',
    });
  }
  return dt.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    timeZone: 'UTC',
  });
}
