# Feature: Invoices & Indian GST Calculation

**Phase:** Phase 1 (Creation & GST) & Phase 2 (PDF & Lifecycle)  
**Status:** Planned (Not Started)

---

## 1. Purpose
Enable creation, calculation, issuance, and PDF export of GST-compliant invoices with authoritative backend financial math.

## 2. Planned Capabilities
- Sequential, organization-scoped invoice numbering (e.g., `INV-2026-0001`).
- Line items with quantity, unit rate, optional discount, HSN/SAC, and GST rate.
- **GST Determination (India):**
  - **Intra-state** (Seller state == Place of supply): split tax equally into **CGST + SGST**.
  - **Inter-state** (Seller state != Place of supply): apply **IGST**.
- **Decimal Arithmetic:** All calculations performed using decimal arithmetic on the backend; frontend shows preview only.
- **Immutable Snapshots:** On issuance, freeze seller details, client details, line items, and tax breakdown on the invoice record.
- **Lifecycle Statuses:** `DRAFT`, `SENT`, `PARTIALLY_PAID`, `PAID`, `OVERDUE`, `VOID`.
- **PDF Generation (Phase 2):** Downloadable/printable GST-ready invoice PDF.
