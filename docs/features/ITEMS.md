# Feature: Item & Service Catalog

**Phase:** Phase 1 – Core Business Functionality  
**Status:** Planned (Not Started)

---

## 1. Purpose
Provide a reusable catalog of products and services so users can add line items to invoices quickly with consistent pricing and GST rates.

## 2. Planned Capabilities
- Create, read, update, and archive items/services (scoped to `organizationId`).
- Store item name, description, unit (e.g., hrs, pcs, project), default unit price (`Decimal`), **HSN/SAC code**, and **GST tax rate** (e.g., 0%, 5%, 12%, 18%, 28%).
- Search and quick-pick items during invoice creation.

## 3. Financial Integrity Note
Catalog edits must not alter existing or issued invoices; invoice line items store their own snapshot values.
