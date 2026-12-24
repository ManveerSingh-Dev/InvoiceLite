# Pending Tasks

## Verification Pending from Phase 0
- Browser-based visual and interactive verification of Light/Dark/System themes, theme persistence, festive overlay independence, mobile drawer navigation, and keyboard accessibility.
- Live PostgreSQL connection and initial Prisma migration once a PostgreSQL instance is provisioned.
- Playwright E2E smoke test execution.

## Phase 1 – Core Business Functionality
- Database schema & migrations (`User`, `Organization`, `OrganizationMember`, `Client`, `Item`, `Invoice`, `InvoiceItem`).
- Authentication & multi-tenant organization management.
- Client management & Item/service catalog.
- Invoice creation & authoritative Indian GST calculation (`CGST + SGST` vs `IGST`).
