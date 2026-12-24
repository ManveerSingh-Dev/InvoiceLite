# Feature: Payments & Payment History

**Phase:** Phase 1.8 / Phase 2 – Invoice Lifecycle  
**Status:** Implemented & Verified

---

## 1. Purpose
Track incoming full and partial payments against `ISSUED` invoices while keeping invoice lifecycle status (`DRAFT`/`ISSUED`/`CANCELLED`) strictly separate from payment status (`UNPAID`/`PARTIALLY_PAID`/`PAID`).

## 2. Implemented Capabilities
- **Separate Payment Status:** `Invoice.paymentStatus` (`UNPAID`, `PARTIALLY_PAID`, `PAID`) and `Invoice.paidAmount` (`Decimal(14,2)`) are maintained transactionally without altering `Invoice.status` (`DRAFT`/`ISSUED`/`CANCELLED`).
- **Recording Payments:**
  - Allowed only for `ISSUED` invoices (`DRAFT` and `CANCELLED` return `400 Bad Request`).
  - Validates `amount > 0` and `amount <= outstandingBalance` using `decimal.js` (`ROUND_HALF_UP`).
  - Supports Indian small-business payment methods: `CASH`, `UPI`, `BANK_TRANSFER`, `CHEQUE`, `CARD`, `OTHER` (no sensitive card numbers, PINs, or credentials stored).
  - Supports optional `referenceNumber`, `notes`, and `Idempotency-Key` (header or body) backed by `@@unique([organizationId, invoiceId, idempotencyKey])` to prevent duplicate records on retries.
- **Concurrency Safety:** `PaymentsService.recordPayment` and `voidPayment` lock the parent `Invoice` row using `SELECT ... FOR UPDATE` inside `prisma.$transaction`, preventing concurrent overpayment races and keeping `Invoice.paidAmount` / `paymentStatus` consistent with `RECORDED` payment rows.
- **Controlled Voiding (No Hard Deletes):**
  - `POST .../payments/:paymentId/void` requires a mandatory non-empty `reason` and `payment.void` permission.
  - Preserves the `Payment` record with `status = VOIDED`, `voidReason`, `voidedAt`, and `voidedById`, excludes it from `paidAmount`, and recalculates `outstandingBalance` and `paymentStatus`.
- **RBAC Permissions:** `payment.read`, `payment.record`, `payment.void` enforced via `JwtAuthGuard`, `OrganizationContextGuard`, `PermissionsGuard`, and `CsrfGuard`.
- **Frontend UI:**
  - `/invoices` table & mobile cards display `Paid / Due` and `Payment` status badge.
  - `InvoiceDetailsDialog` shows Payment Summary, chronological Payment History (including `VOIDED` records), **Record Payment** dialog (`RecordPaymentDialog`), and **Void** confirmation dialog.

## 3. Known Limitations
- Payment gateway integrations, automated bank reconciliation, refunds, and organization-wide standalone payment ledger exports are out of scope for Phase 1.8.
