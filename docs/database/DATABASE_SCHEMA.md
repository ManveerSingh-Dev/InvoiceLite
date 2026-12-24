# Database Schema

**Status:** Minimal Prisma 7 Configuration (No Business Models Yet — Phase 1 Planned)

> Currently `apps/api/prisma/schema.prisma` contains only the `postgresql` datasource and `prisma-client-js` generator. The entities below define the planned Phase 1+ schema design.

---

## 1. Planned Core Entities

| Entity | Scope | Purpose |
| --- | --- | --- |
| `User` | Global | Registered user account credentials and profile |
| `RefreshToken` | User-scoped | Hashed refresh token records supporting rotation and revocation |
| `Organization` | Tenant Root | Business/freelancer workspace, GSTIN, state code, invoice settings |
| `OrganizationMember` | Tenant-scoped | Links `User` to `Organization` with role (`OWNER`, `ADMIN`, `ACCOUNTANT`, `STAFF`, extensible to custom roles) |
| `RolePermission` / `Permission` | Tenant/System | Granular permission mapping supporting initial roles and future custom roles |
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
- Every organization-owned table must include `organizationId` with foreign keys and indexes.
- Backend queries must always scope by verified `organizationId` to prevent cross-organization access via manipulated IDs.
- Destructive migrations require explicit approval.
