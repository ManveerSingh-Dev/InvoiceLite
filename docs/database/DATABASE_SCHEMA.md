# Database Schema

**Status:** Phase 1.8 Implemented & Migrated (`20261224111444_add_payments`)

> Implemented in `apps/api/prisma/schema.prisma` using PostgreSQL native types, UUID primary keys, UTC `Timestamptz(6)` timestamps, and Prisma 7 (`@prisma/adapter-pg`).

---

## 1. Implemented Entities (Phases 1.1 – 1.8)

| Table (`@@map`) | Model | Key Columns & Constraints | Purpose |
| --- | --- | --- | --- |
| `users` | `User` | `id` (UUID), `name`, `email`, `normalized_email` (unique), `password_hash`, `status` (`INVITED`/`ACTIVE`/`SUSPENDED`), `email_verified_at` | Global user identity; case-insensitive email uniqueness via `normalized_email` |
| `organizations` | `Organization` | `id` (UUID), `name`, `slug` (unique), `business_name?`, `email?`, `phone?`, `gstin?`, `state_code?`, `timezone` (`Asia/Kolkata`), `currency` (`INR`), `country_code` (`IN`), `status` (`ACTIVE`/`SUSPENDED`) | Tenant root workspace with India-ready defaults & supplier GST metadata |
| `roles` | `Role` | `id` (UUID), `organization_id`, `key`, `name`, `description?`, `is_system`, `@@unique([organizationId, key])`, `@@unique([id, organizationId])` | Organization-scoped roles (`OWNER`, `ADMIN`, `ACCOUNTANT`, `STAFF`, extensible to custom roles) |
| `permissions` | `Permission` | `id` (UUID), `key` (unique), `description` | Stable global permission catalog (24 seeded permissions) |
| `role_permissions` | `RolePermission` | `@@id([roleId, permissionId])`, `assigned_at` | Maps granular permissions to organization-scoped roles |
| `organization_memberships` | `OrganizationMembership` | `id` (UUID), `organization_id`, `user_id`, `role_id`, `status` (`INVITED`/`ACTIVE`/`SUSPENDED`), `joined_at?`, `@@unique([organizationId, userId])` | Connects users to organizations with same-org composite FK `(roleId, organizationId)` |
| `refresh_tokens` | `RefreshToken` | `id` (UUID), `user_id`, `token_hash` (unique), `family_id`, `replaced_by_token_id?` (unique), `expires_at`, `revoked_at?`, `revoked_reason?`, `user_agent?`, `ip_address?` | Hashed refresh-token session management, rotation chain, and reuse detection |
| `clients` | `Client` | `id` (UUID), `organization_id`, `name`, `client_type` (`INDIVIDUAL`/`BUSINESS`), `email?`, `phone?`, `alternate_phone?`, `website?`, `gstin?`, `pan?`, `billing_line_1?`, `billing_line_2?`, `city?`, `state?`, `state_code?`, `postal_code?`, `country_code` (`IN`), `notes?`, `status` (`ACTIVE`/`INACTIVE`), `@@unique([organizationId, gstin])` | Organization-scoped customer directory and Indian GST billing details |
| `items` | `Item` | `id` (UUID), `organization_id`, `name`, `description?`, `type` (`PRODUCT`/`SERVICE`), `sku?`, `unit?`, `unit_price` (`Decimal(14,2)`), `hsn_code?`, `sac_code?`, `gst_rate` (`Decimal(5,2)`), `tax_treatment` (`TAXABLE`/`EXEMPT`/`NIL_RATED`/`NON_GST`), `is_tax_inclusive`, `status` (`ACTIVE`/`INACTIVE`), `@@unique([organizationId, sku])` | Organization-scoped product & service catalog with Decimal pricing and GST metadata |
| `invoice_number_sequences` | `InvoiceNumberSequence` | `id` (UUID), `organization_id`, `financial_year`, `last_number`, `@@unique([organizationId, financialYear])` | Concurrency-safe per-organization Indian FY invoice sequence |
| `invoices` | `Invoice` | `id` (UUID), `organization_id`, `client_id` (`Restrict`), `created_by_id` (`Restrict`), `invoice_number?` (`@@unique([organizationId, invoiceNumber])`), `status` (`DRAFT`/`ISSUED`/`CANCELLED`), `payment_status` (`UNPAID`/`PARTIALLY_PAID`/`PAID`), `paid_amount` (`Decimal(14,2)`), `invoice_date`, `due_date?`, `place_of_supply_code`, `supply_type`, `supplier_*` & `client_*` snapshots, `Decimal(14,2)` totals, `finalized_at?`, `cancelled_at?`, `cancellation_reason?` | Organization-scoped GST invoices with immutable snapshots, Decimal totals, and transactional payment summary |
| `invoice_line_items` | `InvoiceLineItem` | `id` (UUID), `invoice_id` (`Cascade`), `item_id?` (`SetNull`), `sort_order`, `item_name`, `item_description?`, `item_type?`, `hsn_sac_code?`, `unit?`, `quantity` (`Decimal(12,3)`), `unit_price` (`Decimal(14,2)`), `discount_percent` (`Decimal(5,2)`), `discount_amount` (`Decimal(14,2)`), `taxable_amount` (`Decimal(14,2)`), `gst_rate` (`Decimal(5,2)`), `tax_treatment`, `is_tax_inclusive`, `cgst_amount` / `sgst_amount` / `igst_amount` / `total_amount` (`Decimal(14,2)`) | Snapshotted invoice line items with Decimal quantities, rates, and GST breakdown |
| `payments` | `Payment` | `id` (UUID), `organization_id`, `invoice_id` (`Restrict`), `amount` (`Decimal(14,2)`), `payment_date`, `payment_method` (`CASH`/`UPI`/`BANK_TRANSFER`/`CHEQUE`/`CARD`/`OTHER`), `reference_number?`, `notes?`, `idempotency_key?` (`@@unique([organizationId, invoiceId, idempotencyKey])`), `status` (`RECORDED`/`VOIDED`), `void_reason?`, `voided_at?`, `voided_by_id?`, `created_by_id` | Organization-scoped payment ledger with audit voiding and idempotency support |

---

## 2. Planned Business Entities (Future Phases)
- `ReminderLog`, `RecurringInvoice` (Phase 4)
