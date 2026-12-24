# Completed Tasks

## Phase 0 – Foundation
- **Phase 0.0–0.3:** Root `AGENTS.md`, `docs/` hub, architecture audit, monorepo scaffolding, Tailwind v4 design system + themes + festive overlays, Playwright E2E verification, and ADR-002 security baseline.

## Phase 1 – Core Business Functionality
- **Phase 1.1–1.4:** PostgreSQL 17 dev container, Prisma 7 schema (`User`, `Organization`, `Role`, `Permission`, `RolePermission`, `OrganizationMembership`, `RefreshToken`, `Client`), `AuthModule`, `OrganizationsModule`, `ClientsModule`, and frontend Auth/Org/Clients UIs.
- **Phase 1.5 (Item & Service Catalog):**
  - Added `Item`, `ItemType`, `ItemStatus`, `TaxTreatment` to Prisma schema and applied migration `20261224105110_add_items`.
  - Added `HSN_REGEX`, `SAC_REGEX`, `DECIMAL_PRICE_REGEX`, `isValidHsnFormat`, `isValidSacFormat`, `isValidGstRateSlab`, `isValidDecimalPrice` to `@invoicelite/shared`.
  - Implemented `ItemsModule` (`/api/v1/organizations/:organizationId/items`) with `OrganizationContextGuard`, `PermissionsGuard`, `decimal.js` + `Prisma.Decimal`, HSN/SAC/GST/tax-treatment validation, and SKU uniqueness.
  - Implemented `/items` UI (`ItemForm`, `ItemDetailsDialog`, responsive table/card list, search/type/status filters, pagination, delete confirmation).
  - Verified 15/15 live PostgreSQL integration tests, 51/51 unit tests, 20/20 Playwright E2E tests, `lint`, `typecheck`, and `build`.
- **Phase 1.6 (Invoice Management & GST Calculations):**
  - Added `stateCode` & `gstin` to `Organization`; added `InvoiceStatus`, `InvoiceNumberSequence`, `Invoice`, `InvoiceLineItem` to Prisma schema and applied migration `20261224105808_add_invoices`.
  - Implemented `GstCalculatorService` (`decimal.js`, `ROUND_HALF_UP`, `CGST+SGST` vs `IGST`, proportional invoice discounts, tax-inclusive extraction) and `InvoicesModule` with atomic Indian FY numbering (`INV-YYYY-YY-NNNN`), immutable snapshots, and `invoice.read/create/update/delete/send` RBAC.
  - Added `ClientsService` invoice-dependency deletion check (`409 Conflict`).
  - Implemented `/invoices` UI (`InvoiceBuilder`, `InvoiceDetailsDialog`, responsive list/filters, Create/Edit/Finalize/Cancel/Delete flows).
  - Verified 16/16 live PostgreSQL integration tests, 81/81 unit tests (`shared` 6 + `web` 25 + `api` 50), 22/22 Playwright E2E tests, `lint`, `typecheck`, and `build`.
- **Phase 1.7 (Professional PDF Invoice Generation):**
  - Implemented `InvoicePdfService` (`pdfkit@0.16.0` + `dejavu-fonts-ttf`) and Indian formatting/words helpers (`invoice-pdf.helpers.ts`).
  - Added `GET /api/v1/organizations/:organizationId/invoices/:invoiceId/pdf` (`invoice.read`, `ISSUED`-only, `inline` vs `?download=true` `attachment`, safe filename sanitization).
  - Integrated `apiRequestBlob`, `invoicesApi.getPdf`, and `InvoiceDetailsDialog` Preview & Download PDF UI.
  - Verified 16/16 live PostgreSQL integration tests, 88/88 unit tests (`shared` 6 + `web` 25 + `api` 57), 22/22 Playwright E2E tests, `lint`, `typecheck`, and `build`.
- **Phase 1.8 (Payment Tracking & Payment Management):**
  - Added `PaymentStatus`, `PaymentMethod`, `PaymentRecordStatus`, `Payment` model, and `Invoice.paidAmount`/`paymentStatus`; applied migration `20261224111444_add_payments`.
  - Added `payment.void` to `PERMISSION_CATALOG` and `syncStandardRolePermissions` in `seed.ts`.
  - Implemented `PaymentsModule` (`/api/v1/organizations/:organizationId/invoices/:invoiceId/payments`) with row locking (`FOR UPDATE`), `decimal.js` balance calculations, `Idempotency-Key` replay safety, and controlled voiding.
  - Integrated `Paid / Due` & `Payment` badges in `/invoices`, `RecordPaymentDialog`, and Payment History + Void flow in `InvoiceDetailsDialog`.
  - Verified 17/17 live PostgreSQL integration tests, 96/96 unit tests (`shared` 6 + `web` 28 + `api` 62), 22/22 Playwright E2E tests, `lint`, `typecheck`, and `build`.
- **Phase 1.9 (Dashboard & Business Analytics):**
  - Added `DashboardSummaryResponse` and analytics types to `@invoicelite/shared`.
  - Implemented `DashboardModule` (`GET /api/v1/organizations/:organizationId/dashboard/summary`) with `report.read` RBAC, PostgreSQL aggregation, `decimal.js`, timezone-aware date/Indian FY helpers, and draft/cancelled/voided exclusions.
  - Implemented `AnalyticsDashboard` on `/dashboard` with date presets, custom range validation, `AbortController` cancellation, 6 KPI cards, Invoiced vs Received chart, Payment Status Distribution, Outstanding/Overdue breakdown, Top Clients, and Recent Activity.
  - Verified 18/18 live PostgreSQL integration tests, 104/104 unit tests (`shared` 6 + `web` 31 + `api` 67), 24/24 Playwright E2E tests, `lint`, `typecheck`, and `build`.
