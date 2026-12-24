# Migration History

| Migration | Date | Summary | Status |
| --- | --- | --- | --- |
| `20261224101033_init_auth_org_rbac` | 2026-12-24 | Initial Phase 1.1 schema: `users`, `organizations`, `roles`, `permissions`, `role_permissions`, `organization_memberships`, `refresh_tokens`, enums, composite FKs, and indexes | Applied to dev PostgreSQL (`localhost:5435`) |
| `20261224104416_add_clients` | 2026-12-24 | Added `ClientType`, `ClientStatus`, `clients` table with `organization_id` FK, `@@unique([organizationId, gstin])`, and listing/search indexes | Applied to dev PostgreSQL (`localhost:5435`) |
| `20261224105110_add_items` | 2026-12-24 | Added `ItemType`, `ItemStatus`, `TaxTreatment`, `items` table with `Decimal(14,2)` `unit_price`, `Decimal(5,2)` `gst_rate`, `@@unique([organizationId, sku])`, and indexes | Applied to dev PostgreSQL (`localhost:5435`) |
| `20261224105808_add_invoices` | 2026-12-24 | Added `state_code` & `gstin` to `organizations`; added `InvoiceStatus`, `invoice_number_sequences`, `invoices` (with supplier/client snapshots & `Decimal(14,2)` totals), and `invoice_line_items` | Applied to dev PostgreSQL (`localhost:5435`) |
| `20261224111444_add_payments` | 2026-12-24 | Added `PaymentStatus`, `PaymentMethod`, `PaymentRecordStatus`, `paid_amount`/`payment_status` on `invoices`, and `payments` table with `Decimal(14,2)`, `Restrict` FKs, and idempotency unique index | Applied to dev PostgreSQL (`localhost:5435`) |
