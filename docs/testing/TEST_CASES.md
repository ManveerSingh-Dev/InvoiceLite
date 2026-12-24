# Test Cases

**Status:** Phase 1.9 Active (GST, Invoice Snapshot, PDF Generation, Payments, Dashboard Analytics & Multi-Tenancy Suites Implemented)

---

## Implemented Core Test Suites
- **GST Calculation Suite (`gst-calculator.service.spec.ts`):** Intra-state CGST+SGST split, inter-state IGST, 0%/5%/12%/18%/28% slabs, `EXEMPT`/`NIL_RATED`/`NON_GST` treatments, tax-inclusive extraction, line & proportional invoice discounts, `ROUND_HALF_UP` decimal rounding edge cases.
- **Invoice Lifecycle & Snapshot Suite (`invoices.service.spec.ts`, `invoices.integration.spec.ts`):** Draft create/update/delete, atomic FY numbering (`INV-YYYY-YY-NNNN`), immutable snapshots on client/item edits, client deletion protection (`409 Conflict`), cancellation rules.
- **Invoice PDF Generation Suite (`invoice-pdf.service.spec.ts`, `invoices.integration.spec.ts`, `e2e/invoices.spec.ts`):** `₹` Indian grouping, Indian English amount in words (`Crore`/`Lakh`/`Paise`), safe filename sanitization, intra-state/inter-state layouts, multi-page pagination, draft/cancelled rejection (`400`), cross-org rejection (`403`), and desktop/mobile preview & download.
- **Payment Lifecycle & Concurrency Suite (`payments.service.spec.ts`, `payments.integration.spec.ts`, `payments.spec.ts`, `e2e/invoices.spec.ts`):** Partial/full payments, `UNPAID`/`PARTIALLY_PAID`/`PAID` transitions, overpayment rejection, row-locked concurrency protection, `Idempotency-Key` replay safety, controlled voiding with reason, draft/cancelled rejection (`400`), and cross-org/RBAC enforcement (`403`).
- **Dashboard & Analytics Suite (`dashboard.service.spec.ts`, `dashboard.integration.spec.ts`, `dashboard-dates.spec.ts`, `e2e/dashboard.spec.ts`):** Timezone boundary handling, Indian FY (`Apr 1 – Mar 31`), draft/cancelled/voided exclusion, overdue breakdown, date range filtering, `report.read` RBAC (`403`), cross-org isolation, and desktop/mobile E2E states.
- **Multi-Tenancy & RBAC Security Suite (`*.integration.spec.ts`):** Cross-tenant isolation and permission enforcement across auth, organizations, clients, items, invoices, and payments.
