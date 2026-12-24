export type DashboardDatePreset =
  | 'TODAY'
  | 'LAST_7_DAYS'
  | 'LAST_30_DAYS'
  | 'THIS_MONTH'
  | 'LAST_MONTH'
  | 'THIS_FY'
  | 'CUSTOM';

export const DASHBOARD_DATE_PRESETS: ReadonlyArray<{
  value: DashboardDatePreset;
  label: string;
}> = [
  { value: 'TODAY', label: 'Today' },
  { value: 'LAST_7_DAYS', label: 'Last 7 days' },
  { value: 'LAST_30_DAYS', label: 'Last 30 days' },
  { value: 'THIS_MONTH', label: 'This month' },
  { value: 'LAST_MONTH', label: 'Last month' },
  { value: 'THIS_FY', label: 'This financial year' },
  { value: 'CUSTOM', label: 'Custom range' },
];

export function getTodayInOrgTimezone(timezone: string, now: Date = new Date()): string {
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

function addDays(dateStr: string, days: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y!, m! - 1, d! + days));
  return dt.toISOString().slice(0, 10);
}

export function getDatePresetRange(
  preset: Exclude<DashboardDatePreset, 'CUSTOM'>,
  timezone: string,
  now: Date = new Date(),
): { startDate: string; endDate: string } {
  const today = getTodayInOrgTimezone(timezone, now);
  const [year, month] = today.split('-').map(Number);

  switch (preset) {
    case 'TODAY':
      return { startDate: today, endDate: today };
    case 'LAST_7_DAYS':
      return { startDate: addDays(today, -6), endDate: today };
    case 'LAST_30_DAYS':
      return { startDate: addDays(today, -29), endDate: today };
    case 'THIS_MONTH':
      return { startDate: `${today.slice(0, 7)}-01`, endDate: today };
    case 'LAST_MONTH': {
      const firstOfThisMonth = new Date(Date.UTC(year!, month! - 1, 1));
      const lastOfPrevMonth = new Date(firstOfThisMonth.getTime() - 86_400_000);
      const prevStr = lastOfPrevMonth.toISOString().slice(0, 10);
      return { startDate: `${prevStr.slice(0, 7)}-01`, endDate: prevStr };
    }
    case 'THIS_FY': {
      const fyStartYear = month! >= 4 ? year! : year! - 1;
      return {
        startDate: `${fyStartYear}-04-01`,
        endDate: `${fyStartYear + 1}-03-31`,
      };
    }
  }
}

export function formatCurrencyInr(amountStr: string, currency = 'INR'): string {
  const num = Number(amountStr);
  if (!Number.isFinite(num)) {
    return `${currency} ${amountStr}`;
  }
  const formatted = new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(num);
  return currency.toUpperCase() === 'INR' ? `₹${formatted}` : `${currency} ${formatted}`;
}
