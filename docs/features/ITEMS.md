# Feature: Item & Service Catalog

**Phase:** Phase 1.5 – Item & Service Catalog  
**Status:** Implemented & Verified

---

## 1. Implemented Capabilities
- **Organization-Scoped CRUD (`/api/v1/organizations/:organizationId/items`):** Create, list (paginated), view, update, and delete products and services strictly scoped to `organizationId`.
- **Search, Filtering & Sorting:** Search by name, SKU, HSN, or SAC; filter by `PRODUCT`/`SERVICE` type and `ACTIVE`/`INACTIVE` status; sort by `name`, `unitPrice`, `createdAt`, or `updatedAt`.
- **Decimal Pricing:** `unitPrice` (`Decimal(14,2)`) and `gstRate` (`Decimal(5,2)`) are stored in PostgreSQL `DECIMAL` and parsed/formatted with `decimal.js` (never JavaScript floating-point arithmetic), paired with `isTaxInclusive` (`boolean`).
- **Indian GST & HSN/SAC Rules:**
  - `PRODUCT`: optional `hsnCode` (4, 6, or 8 digits); `sacCode` disallowed.
  - `SERVICE`: optional `sacCode` (6 digits starting with `99`); `hsnCode` disallowed.
  - `TAXABLE`: `gstRate` must be one of `0`, `5`, `12`, `18`, or `28`.
  - `EXEMPT` / `NIL_RATED` / `NON_GST`: `gstRate` must be `0`.
- **SKU Uniqueness:** Unique `(organizationId, sku)` allows multiple `null` SKUs while rejecting duplicate non-null SKUs within the same organization (`409 Conflict`).
- **RBAC Enforcement:** `item.read`, `item.create`, `item.update`, and `item.delete` enforced on backend routes via `OrganizationContextGuard` and `PermissionsGuard`.
- **Frontend UI (`/items`):** Responsive table (desktop) + card list (mobile), search, type & status filters, pagination, `ItemForm` (dynamic HSN/SAC + organization currency), `ItemDetailsDialog`, and delete confirmation.

## 2. Future Invoice Snapshot Requirement
The catalog stores default item values only. When Invoices are implemented in Phase 1.6, every `InvoiceItem` **must snapshot** item name/description, unit price, HSN/SAC, GST rate, tax treatment, and `isTaxInclusive` at issuance time so future catalog edits never alter historical invoices.
