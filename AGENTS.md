# AGENTS.md — InvoiceLite Engineering & Agent Guidelines

This file is the **mandatory instruction document** for every AI coding agent and contributor working on **InvoiceLite** — a lightweight, modern invoicing and payment follow-up SaaS for freelancers and small businesses, initially targeting the Indian market.

> **Critical Rule:** Read this file and the relevant documentation under `docs/` before making any changes. Do not invent implementation details, do not commit or push unless explicitly requested, and never make destructive changes without approval.

---

## 1. Project Architecture

InvoiceLite is planned as a TypeScript monorepo with clear separation between frontend, backend, and shared packages:

| Layer | Technology | Notes |
| --- | --- | --- |
| **Monorepo** | pnpm workspaces + Turborepo | Shared tooling, scripts, and internal packages |
| **Frontend** | Next.js (App Router) + TypeScript | Mobile-first responsive SaaS UI |
| **Backend** | NestJS + TypeScript | Modular REST API, authoritative business logic |
| **Database** | PostgreSQL | Primary relational data store |
| **ORM** | Prisma | Schema management and safe migrations |
| **UI & Styling** | Tailwind CSS + shadcn/ui | Centralized design tokens, accessible primitives |
| **Validation** | Zod (frontend) + class-validator (backend) | Strict input validation at both boundaries |
| **API Docs** | Swagger / OpenAPI | Auto-generated from NestJS controllers/DTOs |
| **Testing** | Vitest / Jest + Playwright | Unit, integration, and end-to-end testing |

### Version Compatibility Policy
- Use **compatible, stable versions** across all dependencies.
- **Verify compatibility** (e.g., Next.js ↔ React ↔ TypeScript, NestJS ↔ Prisma ↔ Node.js, Tailwind CSS ↔ shadcn/ui) before selecting or upgrading package versions.
- Do not install unnecessary packages.

---

## 2. Development Principles

- **Clean Architecture & Core Principles:** Follow **SOLID**, **DRY**, **KISS**, and clean architecture principles.
- **Strict TypeScript:** Enable strict mode across all packages. Avoid `any` unless there is a documented, unavoidable reason.
- **Feature-Based Structure:** Organize frontend and backend code around domain features (e.g., `auth`, `organizations`, `clients`, `items`, `invoices`, `payments`, `dashboard`, `reminders`, `recurring-invoices`).
- **Thin Controllers, Fat Services:** Keep NestJS controllers thin (routing, DTO validation, auth guards, response mapping). Place business logic in services/use cases.
- **Modular & Focused Units:** Avoid giant components and monolithic services. Split complex logic into small, single-purpose, testable units.
- **Avoid Overengineering:** Do not introduce unnecessary abstractions, premature patterns, or speculative boilerplate.
- **Reuse First:** Inspect existing helpers, components, and services before creating new ones. Never duplicate existing features.
- **Scope Discipline:** Implement only the requested scope. Do not perform unrelated refactoring.

---

## 3. UI/UX Principles

- **Mobile-First Responsive Design:** Design and test for mobile viewports first, scaling cleanly to tablet and desktop.
- **Professional SaaS Interface:** Clean typography, clear visual hierarchy, and uncluttered workflows tailored for freelancers and small business owners.
- **Centralized Design Tokens:** Define colors, spacing, radii, typography, and semantic states in centralized tokens rather than ad-hoc hardcoded values.
- **Theme Support:** Support **Light**, **Dark**, and **System** themes cleanly.
- **Independent Festive Overlays:** Festive visual overlays (e.g., Diwali, Holi, Christmas) must be **strictly independent** of the base Light/Dark/System theme system, toggleable, and non-intrusive to readability and core workflows.
- **Accessibility & Motion:** Follow WCAG accessibility practices (keyboard navigation, focus states, ARIA labels, color contrast) and respect `prefers-reduced-motion`.
- **UI Consistency:** Use consistent patterns for forms, tables, modals/dialogs, buttons, empty states, loading states, and error/success feedback.

---

## 4. Financial Correctness & Indian GST Rules

- **Decimal Arithmetic Only:** Always use a dedicated decimal arithmetic library (e.g., `decimal.js` / Prisma `Decimal`) for all monetary, quantity, discount, and tax calculations. **Never** use ordinary JavaScript floating-point arithmetic (`number`) for financial calculations.
- **Backend Authority:** The backend is the **single source of truth** for line totals, subtotals, discounts, taxes, grand totals, balance due, and payment status. Frontend calculations are for preview/UX only.
- **GST-Aware Invoicing:**
  - Support **CGST + SGST** for applicable intra-state transactions (seller state == place of supply).
  - Support **IGST** for applicable inter-state transactions (seller state != place of supply).
  - Validate GST business rules (e.g., GSTIN format, state code matching, HSN/SAC codes where applicable, tax rate validity) against applicable Indian regulations.
- **Immutable Invoice Snapshots:** Store seller details, client billing/shipping details, tax rates, CGST/SGST/IGST amounts, and line-item values as **snapshots on the invoice** at the time of issuance so future catalog or profile edits never alter historical invoices.

---

## 5. Database, Browser Storage, RBAC & Security

- **Multi-Tenant from Day One:** Every tenant-owned record must be scoped to an `organizationId`.
- **Backend Data Isolation:** Enforce organization-level data isolation on the backend for every query, mutation, and file access. Never trust client-supplied organization IDs without verifying membership and authorization; prevent cross-organization access including via manipulated IDs.
- **Authoritative RBAC:** Enforce role-based access control with granular permissions on the backend via NestJS guards/decorators. Frontend permission checks are for presentation only, never security. Support `OWNER`, `ADMIN`, `ACCOUNTANT`, and `STAFF` as initial roles, backed by an extensible permission model for future custom roles.
- **Authentication & Cookie Sessions:** Issue both JWT access tokens and JWT refresh tokens exclusively in `Secure`, `HttpOnly` cookies (never exposed to browser JavaScript), with refresh-token rotation and revocation, appropriate `SameSite`/path/domain attributes, and centralized frontend handling of authentication expiry.
- **Browser Storage Policy:** Only non-sensitive UI preferences (theme, festive overlay, sidebar state) may use `localStorage` or `sessionStorage`. **Never** store access tokens, refresh tokens, JWTs, passwords, sensitive user/organization data, or invoice/client/payment data in `localStorage` or `sessionStorage`.
- **Password Security:** Hash passwords using a strong, modern algorithm (e.g., Argon2id or bcrypt with appropriate cost).
- **Defense in Depth:** Apply strict DTO validation and rate limiting on sensitive endpoints (auth, public invoice links, reminders).
- **CSRF Protection:** Protect state-changing cookie-authenticated endpoints against CSRF.
- **Secrets Management:** Never commit or expose secrets, API keys, tokens, or credentials in source code or documentation.
- **Safe Migrations:** Use Prisma migrations safely. **Never** make destructive schema changes (dropping columns/tables, truncating data) without explicit user approval.

---

## 6. Cost & Deployment Principles

- **Near-Zero Hosting Cost:** Target free tiers and low-cost, portable infrastructure during early phases.
- **Replaceable Providers:** Keep infrastructure providers (database, hosting, email, WhatsApp/SMS, object storage) behind clean interfaces so providers can be swapped without rewriting business logic.
- **Paid Dependency Transparency:** Explain any paid dependency or usage-based service before adopting it, and document free/open-source alternatives.
- **No Naive Background Scheduling:** Do **not** assume free-tier serverless or PaaS platforms provide reliable in-process cron/background scheduling. Design scheduled jobs (reminders, recurring invoices) with explicit, reliable triggers or external/dedicated workers.

---

## 7. Agent Workflow

Every coding agent working on InvoiceLite **must** follow this sequence:

1. **Read `AGENTS.md`** (this document).
2. **Read relevant project documentation** in `docs/` (starting with `docs/PROJECT.md` and `docs/progress/CURRENT_STATUS.md`).
3. **Inspect the existing implementation** before assuming anything exists or works a certain way.
4. **Understand existing architecture and conventions** in the codebase.
5. **Prepare an implementation plan** for substantial changes and align on scope.
6. **Implement only the requested scope** — no unrequested refactors or speculative features.
7. **Run relevant checks and tests** (typecheck, lint, unit/integration/e2e tests as applicable).
8. **Update documentation** in `docs/` to reflect actual changes (status, schema, API, ADRs, changelog).
9. **Report clearly**: list modified/created files, exact verification results, and any outstanding issues or blockers.

### Resuming Work After a Break
When resuming work after a break or starting a new session:
1. Read `AGENTS.md` and `docs/PROJECT.md`.
2. Check `docs/progress/CURRENT_STATUS.md`, `docs/progress/IN_PROGRESS.md`, and `docs/progress/KNOWN_ISSUES.md`.
3. Inspect Git state (`git status`, `git branch`, `git log -n 5`) and the actual files in the workspace.
4. Verify what is actually implemented versus what is marked as planned.

### Git Safety
- **Do not commit or push** unless explicitly requested by the user.
- **Do not change branches** without explicit approval.
- **Do not remove or alter existing Git configuration.**
