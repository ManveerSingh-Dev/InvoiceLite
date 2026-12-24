# Entity Relationships & Tenant Isolation

**Status:** Phase 1.8 Implemented & Verified

---

## 1. Implemented Relationships

```text
User 1 ──── * OrganizationMembership * ──── 1 Organization
 │                      │                         ├── 1 ──── * Client (org-scoped, unique [orgId, gstin])
 │                      │                         │             └── 1 ──── * Invoice (Restrict)
 │                      └── (roleId, orgId) ──> Role 1 ── * RolePermission * ── 1 Permission
 │                                                ├── 1 ──── * Item (org-scoped, unique [orgId, sku])
 │                                                │             └── 1 ──── * InvoiceLineItem (SetNull)
 │                                                ├── 1 ──── * InvoiceNumberSequence (unique [orgId, FY])
 │                                                └── 1 ──── * Invoice 1 ──── * InvoiceLineItem (Cascade)
 │                                                                     └── 1 ──── * Payment (Restrict)
 └── 1 ──── * RefreshToken
```

---

## 2. Cross-Organization Isolation Guarantees

- **Composite Foreign Key on Membership Role:** `Role` declares `@@unique([id, organizationId])`, and `OrganizationMembership` references `Role` via `fields: [roleId, organizationId], references: [id, organizationId]` with `onDelete: Restrict`. PostgreSQL rejects any attempt to assign a role from Organization A to a membership in Organization B.
- **No Duplicate Memberships:** `@@unique([organizationId, userId])` prevents a user from holding multiple memberships in the same organization while allowing membership in many organizations.
- **Backend Enforcement:** All tenant-scoped queries must derive `organizationId` from verified membership on the backend rather than trusting client-supplied IDs.
- **Future Defense-in-Depth:** PostgreSQL Row-Level Security (RLS) may be evaluated later once connection-level session context is designed end-to-end.
- **Transactional Last-Owner Protection:** `OrganizationsService` locks active `OWNER` rows via `SELECT ... FOR UPDATE` inside `prisma.$transaction` during membership updates, removals, and ownership transfers to prevent concurrent last-owner removal races.
