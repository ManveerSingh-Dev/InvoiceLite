# Feature: Business Dashboard & Analytics

**Phase:** Phase 1.9 / Phase 3 – Dashboard  
**Status:** Implemented & Verified

---

## 1. Purpose
Provide freelancers and small business owners with an authoritative, organization-scoped view of invoiced revenue, collections, receivables, overdue risk, top clients, and recent activity.

## 2. KPI Definitions (Authoritative PostgreSQL + `decimal.js`)
1. **Total Invoiced (Period):** Sum of `grand_total` across `ISSUED` invoices with `invoice_date BETWEEN startDate AND endDate` (excludes `DRAFT` and `CANCELLED`).
2. **Total Received (Period):** Sum of `amount` across `RECORDED` payments with `payment_date BETWEEN startDate AND endDate` (excludes `VOIDED`).
3. **Outstanding (Current):** Current unpaid balance (`SUM(grand_total - paid_amount)`) across all `ISSUED` invoices with `payment_status IN ('UNPAID', 'PARTIALLY_PAID')`.
4. **Overdue (Current):** Current unpaid balance and count across `ISSUED` unpaid/partially-paid invoices where `due_date < todayInOrgTimezone`.
5. **Total Invoices (Period):** Count of `ISSUED` invoices with `invoice_date BETWEEN startDate AND endDate`.
6. **Paid Invoices (Period):** Count of `ISSUED` invoices with `invoice_date BETWEEN startDate AND endDate` and `payment_status = 'PAID'`.

## 3. Date Range & Timezone Semantics
- **Presets:** `TODAY`, `LAST_7_DAYS`, `LAST_30_DAYS`, `THIS_MONTH` (default), `LAST_MONTH`, `THIS_FY` (Indian Financial Year: **April 1 – March 31**), and `CUSTOM`.
- **Timezone:** Calendar boundaries are resolved using the organization's configured IANA `timezone` (`Asia/Kolkata` default) via `Intl.DateTimeFormat('en-CA')` to avoid UTC/local boundary drift.
- **Grouping:** `day` (<= 31 days), `week` (32–120 days), `month` (> 120 days), or explicit `groupBy` query parameter. Max custom span: `731` days.

## 4. Charts & Analytics
- **Invoiced vs Received:** PostgreSQL `DATE_TRUNC` aggregation by `invoice_date` (`ISSUED`) and `payment_date` (`RECORDED`), merged chronologically with `decimal.js`.
- **Payment Status Distribution:** Current `ISSUED` invoices grouped by `UNPAID`, `PARTIALLY_PAID`, `PAID`, separating invoice counts from monetary totals/balances.
- **Outstanding & Overdue Breakdown:** Current unpaid balance split into `Not Yet Due` and `Overdue` (`amount` + `count`).
- **Top Clients (Period):** Top 5 clients by issued invoice value using persisted `client_name_snapshot` and `client_id`.
- **Recent Activity:** Latest 8 persisted events from `Invoice` (`finalizedAt`, `cancelledAt`) and `Payment` (`createdAt`, `voidedAt`).

## 5. Known Limitations
- Recent Activity reflects persisted invoice/payment timestamps rather than a separate fine-grained audit log table (e.g., draft edits or client profile updates are not logged).
- GST tax-slab breakdown (CGST/SGST/IGST summary report) is deferred to future reporting enhancements.
