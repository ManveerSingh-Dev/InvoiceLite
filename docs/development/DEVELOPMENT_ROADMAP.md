# Development Roadmap

**Current Phase:** `Phase 0 – Foundation`

---

## Phase 0 – Foundation
- Monorepo setup (pnpm workspaces + Turborepo).
- Development tooling (strict TypeScript, ESLint, Prettier, test runners).
- Shared configuration.
- Documentation hub (`AGENTS.md`, `docs/`).
- Design system foundation (centralized tokens, Light/Dark/System themes, independent festive overlay architecture).

## Phase 1 – Core Business Functionality
- Authentication (secure sessions/HTTP-only cookies, password hashing, rate limiting, CSRF).
- Organization management (multi-tenancy, GSTIN, state code, invoice settings).
- Client management (billing/shipping, GSTIN, place of supply).
- Item/service catalog (HSN/SAC, unit pricing, GST rates).
- Invoice creation (decimal arithmetic, immutable snapshots).
- GST calculations (CGST + SGST for intra-state, IGST for inter-state, Indian GST rule validation).

## Phase 2 – Invoice Lifecycle
- Invoice PDF generation.
- Payment recording.
- Partial and full payments.
- Invoice statuses (`DRAFT`, `SENT`, `PARTIALLY_PAID`, `PAID`, `OVERDUE`, `VOID`).
- Payment history.

## Phase 3 – Dashboard
- Revenue overview.
- Outstanding payments.
- Overdue invoices.
- Business analytics.

## Phase 4 – Automation
- Payment reminders.
- Email and WhatsApp reminder templates (behind replaceable provider interfaces).
- Recurring invoices.
- Background job processing (designed without relying on unreliable free-tier in-process cron).

## Phase 5 – Production Readiness
- Security review.
- Testing (unit, integration, E2E).
- Performance optimization.
- Deployment (low-cost/free-tier portable setup).
- Monitoring and backups.
