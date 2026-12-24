# Pending Tasks

## Phase 1 – Core Business Functionality
- Provision PostgreSQL instance and verify live `PrismaService` connectivity.
- Create Phase 1 Prisma schema & initial migrations (`User`, `RefreshToken`, `Organization`, `OrganizationMember`, `Client`, `Item`, `Invoice`, `InvoiceItem`).
- Implement cookie-based Authentication (`HttpOnly`, `Secure`, refresh-token rotation/revocation, CSRF protection).
- Implement Multi-Tenant Organization & granular RBAC guards (`OWNER`, `ADMIN`, `ACCOUNTANT`, `STAFF`).
- Implement Client management & Item/service catalog.
- Implement Invoice creation & authoritative Indian GST calculation (`CGST + SGST` vs `IGST`).
