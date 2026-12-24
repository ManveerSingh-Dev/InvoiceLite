# Changelog

All notable changes to **InvoiceLite** will be documented in this file.

## [Unreleased]
### Added
- Root `AGENTS.md` and structured `docs/` documentation hub.
- **Phase 0.2–0.3:** Monorepo scaffolding, Tailwind v4 design system, Zero-FOUC themes, festive overlays, Playwright E2E, and `ADR-002`.
- **Phase 1.1–1.4:** Prisma 7 schema, `AuthModule`, `OrganizationsModule`, `ClientsModule`, and frontend Auth/Org/Clients UIs.
- **Phase 1.5 Item & Service Catalog:**
  - `packages/shared`: `ItemSummary`, `PaginatedItemsResponse`, `HSN_REGEX`, `SAC_REGEX`, `DECIMAL_PRICE_REGEX`, `TAX_TREATMENTS`, and validation helpers.
  - `apps/api`: `Item` model + migration `20261224105110_add_items`, `ItemsModule` (`/api/v1/organizations/:organizationId/items`), `items.service.spec.ts`, `items.integration.spec.ts`.
  - `apps/web`: `/items` page, `ItemForm`, `ItemDetailsDialog`, `item-validation.ts`, `itemsApi`, `items.spec.ts`, and `e2e/items.spec.ts`.
- **Phase 1.6 Invoice Management & GST Calculations:**
  - `packages/shared`: `InvoiceLifecycleStatus`, `InvoiceLineItemSummary`, `InvoiceSummary`, `PaginatedInvoicesResponse`, `InvoiceCalculationPreview`, and `stateCode`/`gstin` on `OrganizationSummary`.
  - `apps/api`: `Invoice`, `InvoiceLineItem`, `InvoiceNumberSequence`, `Organization` GST fields + migration `20261224105808_add_invoices`, `GstCalculatorService` (`decimal.js`), `InvoicesModule`, `ClientsService` deletion guard, `gst-calculator.service.spec.ts`, `invoices.service.spec.ts`, `invoices.integration.spec.ts`.
  - `apps/web`: `/invoices` page, `InvoiceBuilder`, `InvoiceDetailsDialog`, `invoice-validation.ts`, `invoicesApi`, `AppShell` navigation link, `invoices.spec.ts`, and `e2e/invoices.spec.ts`.
- **Phase 1.7 Professional PDF Invoice Generation:**
  - `apps/api`: `InvoicePdfService` (`pdfkit` + `dejavu-fonts-ttf`), `invoice-pdf.helpers.ts`, `GET .../invoices/:invoiceId/pdf`, `invoice-pdf.service.spec.ts`, and PDF integration tests in `invoices.integration.spec.ts`.
  - `apps/web`: `apiRequestBlob`, `invoicesApi.getPdf`, `InvoiceDetailsDialog` PDF Preview & Download UI, and Playwright E2E PDF preview/download checks.
- **Phase 1.8 Payment Tracking & Payment Management:**
  - `packages/shared`: `InvoicePaymentStatus`, `PaymentRecordStatus`, `PaymentMethod`, `PaymentSummary`, `InvoicePaymentHistoryResponse`, and `paidAmount`/`outstandingBalance`/`paymentStatus` on `InvoiceSummary`.
  - `apps/api`: `Payment` model + migration `20261224111444_add_payments`, `payment.void` permission + `syncStandardRolePermissions`, `PaymentsModule` (`GET/POST .../payments`, `POST .../payments/:paymentId/void`), `payments.service.spec.ts`, `payments.integration.spec.ts`.
  - `apps/web`: `paymentsApi`, `payment-validation.ts`, `RecordPaymentDialog`, Payment Summary/History/Void in `InvoiceDetailsDialog`, `Paid / Due` & `Payment` columns in `/invoices`, `payments.spec.ts`, and `e2e/invoices.spec.ts`.
- **Phase 1.9 Dashboard & Business Analytics:**
  - `packages/shared`: `DashboardGroupBy`, `DashboardSummaryResponse`, KPI, chart, top client, and activity types.
  - `apps/api`: `DashboardModule` (`GET .../dashboard/summary`), `dashboard-date.helpers.ts`, `dashboard.service.spec.ts`, and `dashboard.integration.spec.ts`.
  - `apps/web`: `dashboardApi`, `dashboard-dates.ts`, `AnalyticsDashboard` in `/dashboard`, `dashboard-dates.spec.ts`, and `e2e/dashboard.spec.ts`.
