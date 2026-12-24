# Feature: Client Management

**Phase:** Phase 1.4 – Client Management  
**Status:** Implemented & Verified

---

## 1. Implemented Capabilities
- **Organization-Scoped CRUD (`/api/v1/organizations/:organizationId/clients`):** Create, list (paginated), view, update, and delete clients strictly scoped to the active `organizationId`.
- **Search, Filtering & Sorting:** Search by name, email, phone, GSTIN, or city; filter by `ACTIVE`/`INACTIVE` status; sort by `name`, `createdAt`, or `updatedAt`.
- **Indian GST & Billing Details:** Optional `gstin` (15-char format + valid state code), `pan` (10-char Indian PAN), `stateCode` (auto-derived from `gstin` when omitted, validated for consistency when both provided), `postalCode` (6-digit Indian PIN validation when `countryCode === 'IN'`), and `clientType` (`BUSINESS` / `INDIVIDUAL`).
- **Duplicate GSTIN Handling:** Unique `(organizationId, gstin)` constraint prevents duplicate non-null GSTINs within the same organization (`409 Conflict`) while allowing multiple unregistered (`null` GSTIN) clients.
- **RBAC Enforcement:** `client.read`, `client.create`, `client.update`, and `client.delete` enforced on backend routes via `OrganizationContextGuard` and `PermissionsGuard`.
- **Frontend UI (`/clients`):** Responsive table (desktop) + card list (mobile), search & status filter, pagination, loading skeletons, empty/error states, create/edit `ClientForm` dialog, `ClientDetailsDialog`, and delete confirmation dialog.

## 2. Known Limitations
- Format validation checks GSTIN/PAN syntax only (no external GSTN/government portal verification).
- Delete currently removes the client record directly; once Invoices are implemented in Phase 1.6, deletion must be blocked or guarded when dependent invoices exist.
