# Database Schema

**Status:** Planned (Prisma + PostgreSQL — Not Yet Initialized)

> No Prisma schema or database tables exist yet. This document outlines the planned core domain entities to guide Phase 1 schema design.

---

## 1. Planned Core Entities

| Entity | Scope | Purpose |
| --- | --- | --- |
| `User` | Global | Registered user account credentials and profile |
| `Organization` | Tenant Root | Business/freelancer workspace, GSTIN, state code, invoice settings |
| `OrganizationMember` | Tenant-scoped | Links `User` to `Organization` with role (`OWNER`, `ADMIN`, `MEMBER`) |
| `Client` | Tenant-scoped | Customer details, GSTIN, billing/shipping addresses, state code |
| `Item` | Tenant-scoped | Reusable product/service catalog with HSN/SAC, unit price, GST rate |
| `Invoice` | Tenant-scoped | Invoice header, status, dates, seller/client snapshots, GST totals (`Decimal`) |
| `InvoiceItem` | Invoice-scoped | Line-item snapshot (description, HSN/SAC, qty, rate, discount, CGST/SGST/IGST) |
| `Payment` | Tenant-scoped | Payment records linked to an invoice (`amount`, `method`, `paidAt`, `reference`) |
| `ReminderLog` | Tenant-scoped | Planned (Phase 4): History of sent payment reminders |
| `RecurringInvoice` | Tenant-scoped | Planned (Phase 4): Schedule and template for recurring invoices |

---

## 2. Schema Design Rules

- All monetary and tax fields must use PostgreSQL `DECIMAL` / `NUMERIC` (Prisma `Decimal`), never `FLOAT`.
- All tenant-owned tables must include `organizationId` with appropriate foreign keys and indexes.
- Destructive migrations require explicit approval.
