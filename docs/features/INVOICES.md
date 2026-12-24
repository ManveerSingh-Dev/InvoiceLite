# Feature: Invoices & Indian GST Calculation

**Phase:** Phase 1.6 (Creation, Lifecycle & GST — Implemented) & Phase 1.7 (PDF — Implemented)  
**Status:** Phase 1.7 Implemented & Verified

---

## 1. Purpose
Enable creation, calculation, drafting, finalization, and cancellation of GST-compliant invoices with authoritative backend decimal math, Indian financial-year sequential numbering, and immutable financial/entity snapshots.

## 2. Implemented Capabilities (Phase 1.6)
- **Lifecycle Statuses:** `DRAFT`, `ISSUED`, `CANCELLED` (payment statuses such as `PAID` / `PARTIALLY_PAID` are reserved for Phase 1.8).
  - `DRAFT`: Editable line items, discounts, dates, place of supply, notes/terms; can be hard-deleted.
  - `ISSUED`: Finalized inside a serializable/locked PostgreSQL transaction; assigns an organization-scoped invoice number (`INV-YYYY-YY-NNNN`, Indian FY Apr–Mar); freezes seller, client, and line-item snapshots; rejects edits and hard-deletion.
  - `CANCELLED`: Transitions from `ISSUED` with `cancelledAt` and `cancellationReason`; preserves historical numbers and snapshots without renumbering or deletion.
- **Indian GST Calculation Engine (`GstCalculatorService` using `decimal.js`, `ROUND_HALF_UP`):**
  - **Intra-state** (`supplierStateCode === placeOfSupplyCode`): splits GST equally into **CGST + SGST**, `IGST = 0`.
  - **Inter-state** (`supplierStateCode !== placeOfSupplyCode`): applies **IGST**, `CGST = 0`, `SGST = 0`.
  - **Tax Treatments:** `TAXABLE`, `EXEMPT`, `NIL_RATED`, `NON_GST` (non-taxable treatments always yield zero GST).
  - **Tax-Inclusive & Tax-Exclusive Line Pricing:** Extracts base amount when `isTaxInclusive = true` before applying GST; prevents negative taxable amounts.
  - **Discounts:** Supports line-level discount percentages (`0–100%`) and optional invoice-level flat discounts (`invoiceDiscountAmount`) allocated proportionally across taxable line bases so GST is calculated on the discounted taxable amount.
  - **Header Reconciliation:** Invoice header totals (`subtotal`, `discountTotal`, `taxableAmount`, `cgstTotal`, `sgstTotal`, `igstTotal`, `totalTax`, `grandTotal`) are summed directly from rounded line-level amounts.
- **Immutable Snapshots:**
  - Captures supplier (`supplierName`, `supplierGstin`, `supplierStateCode`), client (`clientName`, `clientGstin`, `clientPan`, `clientEmail`, `clientPhone`, `clientBillingAddress`, `clientStateCode`), and line-item (`itemName`, `itemDescription`, `itemType`, `hsnSacCode`, `unit`, `unitPrice`, `gstRate`, `taxTreatment`, `isTaxInclusive`) values on the invoice.
  - Deleting a catalog `Item` sets `itemId = null` while preserving line snapshots (`onDelete: SetNull`). Deleting a `Client` with existing invoices is blocked (`onDelete: Restrict` + `409 Conflict`).
- **Backend Authority & RBAC:**
  - All endpoints under `/api/v1/organizations/:organizationId/invoices` enforce `JwtAuthGuard`, `OrganizationContextGuard`, `PermissionsGuard`, and `CsrfGuard` (mutations).
  - Permissions: `invoice.read`, `invoice.create`, `invoice.update`, `invoice.delete`, `invoice.send` (required for `finalize` and `cancel`).
- **Frontend (`/invoices`):**
  - Responsive invoice list with search, status/client filters, pagination, desktop table + mobile cards.
  - Reusable `InvoiceBuilder` for creating/editing drafts with catalog item auto-fill and live debounced backend `/invoices/calculate` preview.
  - `InvoiceDetailsDialog` displaying immutable snapshots and permission-gated lifecycle actions.

## 3. Implemented PDF Generation (Phase 1.7)
- **PDF Technology & Trade-offs:** Uses `pdfkit` (`0.16.0`) with `dejavu-fonts-ttf` (`DejaVuSans.ttf` / `DejaVuSans-Bold.ttf`) on the NestJS backend.
  - **Why `pdfkit`:** Zero browser/Chromium runtime overhead (keeps free-tier hosting viable), deterministic server-side A4 layout, multi-page `bufferPages` pagination (`Page X of Y`), full Unicode & Indian Rupee (`₹`) glyph support via DejaVu Sans, and strict text wrapping. Trade-off: programmatic coordinate layout instead of HTML/CSS templates.
- **Endpoint:** `GET /api/v1/organizations/:organizationId/invoices/:invoiceId/pdf` (`invoice.read` permission, `OrganizationContextGuard`). Supports `?download=true` for `Content-Disposition: attachment` vs default `inline` preview; enforces safe filename sanitization (`buildSafePdfFilename`) and `Cache-Control: private, no-store`.
- **Status & Snapshot Rules:** Official GST PDFs are generated **only** for `ISSUED` invoices (`DRAFT` and `CANCELLED` return `400 Bad Request`). Reads strictly from persisted `Invoice` and `InvoiceLineItem` snapshots (plus optional `Organization.email`/`phone`), never from live `Client` or `Item` records.
- **Layout:** Supplier info, Tax Invoice metadata, Bill To snapshot, 11-column line-item table (`S.No.`, `Description`, `HSN/SAC`, `Qty`, `Unit`, `Rate`, `Disc.`, `Taxable`, `GST %`, `Tax`, `Total`) with automatic multi-page header repetition, applicable GST breakdown (`CGST + SGST` or `IGST`), Indian English Amount in Words (`Crore`/`Lakh`/`Thousand`/`Paise`), Notes, Terms & Conditions, Authorized Signatory block, and `Page X of Y` footer.
- **Branding Limitation & Extension Point:** Logo upload/object storage is not yet implemented; `InvoicePdfService.generateInvoicePdf` is structured to accept an optional verified logo buffer once object storage is added.
- **Frontend:** `InvoiceDetailsDialog` provides **Preview PDF** (in-dialog `<iframe>` + `Open in Tab` link) and **Download PDF** actions for `ISSUED` invoices using `apiRequestBlob` (`credentials: 'include'` + 401 refresh, zero tokens in JS/storage).

## 4. Implemented Payment Integration (Phase 1.8)
- `Invoice` tracks `paidAmount` (`Decimal(14,2)`) and `paymentStatus` (`UNPAID`, `PARTIALLY_PAID`, `PAID`) separately from `status` (`DRAFT`, `ISSUED`, `CANCELLED`). See [Payments & Payment History](./PAYMENTS.md).
