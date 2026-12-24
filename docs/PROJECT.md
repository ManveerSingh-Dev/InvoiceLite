# InvoiceLite — Project Documentation Hub

**Status:** Phase 0 – Foundation (Documentation & Architecture Setup)  
**Repository:** https://github.com/ManveerSingh-Dev/InvoiceLite

---

## 1. Project Overview

**InvoiceLite** is a lightweight, modern invoicing and payment follow-up SaaS designed for freelancers, independent consultants, and small businesses, initially targeting the **Indian market**.

### Problem Being Solved
Freelancers and small businesses in India often rely on spreadsheets, generic word-processor templates, or overly complex accounting suites to create GST-compliant invoices and chase overdue payments. This leads to:
- Manual calculation errors in CGST, SGST, and IGST.
- Inconsistent invoice numbering and missing historical tax snapshots.
- Lost revenue and delayed cash flow due to forgotten payment follow-ups.
- Clunky mobile experiences when managing invoices on the go.

### Target Users
- **Freelancers & Solopreneurs** (developers, designers, consultants, agencies of one).
- **Small Businesses & Micro-Enterprises** in India needing GST-aware invoicing, payment tracking, and automated follow-up reminders.

---

## 2. Core Features (Planned)

1. **Authentication & Multi-Tenant Organizations:** Secure sign-up/login, organization profiles (business name, GSTIN, state, bank/UPI details, logo), and role-based access.
2. **Client Management:** Contact details, billing/shipping addresses, GSTIN, and state codes for tax determination.
3. **Item & Service Catalog:** Reusable products/services with HSN/SAC codes, default unit prices, and GST rates.
4. **GST-Aware Invoicing:** Authoritative backend decimal calculations, intra-state (CGST + SGST) vs. inter-state (IGST) tax logic, immutable invoice snapshots, and PDF generation.
5. **Payment Tracking:** Full and partial payment recording, balance due calculation, payment history, and lifecycle statuses (`DRAFT`, `SENT`, `PARTIALLY_PAID`, `PAID`, `OVERDUE`, `VOID`).
6. **Business Dashboard:** Revenue overview, outstanding receivables, overdue alerts, and cash-flow summaries.
7. **Payment Reminders & Recurring Invoices:** Email/WhatsApp reminder templates, scheduled follow-ups, and automated recurring invoice generation.

---

## 3. Technology Stack (Planned)

| Category | Choice | Purpose |
| --- | --- | --- |
| **Monorepo** | pnpm workspaces + Turborepo | Workspace management and task orchestration |
| **Frontend** | Next.js (App Router) + TypeScript | Web application UI |
| **Backend** | NestJS + TypeScript | REST API and authoritative business logic |
| **Database** | PostgreSQL | Relational data persistence |
| **ORM** | Prisma | Schema definition and migrations |
| **Styling & UI** | Tailwind CSS + shadcn/ui | Design system, tokens, accessible components |
| **Validation** | Zod (FE) + class-validator (BE) | Schema and DTO validation |
| **API Docs** | Swagger / OpenAPI | Interactive API specification |
| **Testing** | Vitest / Jest + Playwright | Unit, integration, and E2E tests |

---

## 4. High-Level Architecture & Requirements

InvoiceLite is designed around these non-negotiable architectural and product requirements:

- **Mobile-first SaaS:** Responsive layouts engineered for mobile screens first, scaling cleanly to desktop.
- **Multi-tenant from the beginning:** Strict `organizationId` scoping enforced on the backend for all tenant data.
- **GST-aware invoicing for India:** Accurate decimal arithmetic; CGST+SGST vs. IGST based on place of supply; immutable tax snapshots on invoices.
- **Accurate financial calculations:** Backend is the single source of truth; zero floating-point arithmetic for money.
- **Reusable components and services:** Clean feature-based modules, thin controllers, and focused services.
- **Centralized design tokens:** Unified token system supporting **Light**, **Dark**, and **System** themes.
- **Independent festive visual overlays:** Toggleable seasonal overlays (e.g., Diwali, Holi, Christmas) decoupled from base themes.
- **Replaceable infrastructure providers:** Adapter/interface boundaries for email, WhatsApp, storage, and hosting.
- **Low-cost hosting:** Designed to run on free/low-cost tiers without assuming unreliable free-tier in-process cron jobs.
- **Maintainable documentation:** Documentation in `docs/` must stay aligned with actual implementation.

---

## 5. Development Principles

All contributors and AI agents must adhere to the rules in [AGENTS.md](../AGENTS.md):
- Follow SOLID, DRY, KISS, and clean architecture.
- Use strict TypeScript (avoid `any`).
- Keep business logic out of controllers and UI components.
- Never commit secrets or run destructive migrations without approval.

---

## 6. Current Development Phase

**Current Phase:** `Phase 0 – Foundation`  
Only repository documentation and engineering guidelines (`AGENTS.md`, `docs/`) are established so far. No application code, packages, or database schemas have been initialized yet.

---

## 7. Documentation Index

### Architecture
- [Architecture Overview](./architecture/ARCHITECTURE.md)
- [Folder Structure](./architecture/FOLDER_STRUCTURE.md)
- [Tech Stack](./architecture/TECH_STACK.md)
- [System Design](./architecture/SYSTEM_DESIGN.md)

### Database
- [Database Schema](./database/DATABASE_SCHEMA.md)
- [Entity Relationships](./database/RELATIONSHIPS.md)
- [Migration History](./database/MIGRATION_HISTORY.md)

### Features
- [Authentication](./features/AUTHENTICATION.md)
- [Clients](./features/CLIENTS.md)
- [Items](./features/ITEMS.md)
- [Invoices](./features/INVOICES.md)
- [Payments](./features/PAYMENTS.md)
- [Dashboard](./features/DASHBOARD.md)
- [Reminders](./features/REMINDERS.md)
- [Recurring Invoices](./features/RECURRING_INVOICES.md)

### API
- [API Overview](./api/API_OVERVIEW.md)
- [API Endpoints](./api/API_ENDPOINTS.md)

### Design System
- [Design System Overview](./design-system/DESIGN_SYSTEM.md)
- [Themes](./design-system/THEMES.md)
- [Festive Overlays](./design-system/FESTIVE_OVERLAYS.md)
- [Components](./design-system/COMPONENTS.md)

### Decisions (ADRs)
- [ADR Index](./decisions/ADR_INDEX.md)
- [ADR-001: Initial Tech Stack](./decisions/ADR-001-INITIAL-TECH-STACK.md)

### Progress Tracking
- [Current Status](./progress/CURRENT_STATUS.md)
- [Completed](./progress/COMPLETED.md)
- [In Progress](./progress/IN_PROGRESS.md)
- [Pending](./progress/PENDING.md)
- [Known Issues](./progress/KNOWN_ISSUES.md)
- [Changelog](./progress/CHANGELOG.md)

### Development & Operations
- [Development Roadmap](./development/DEVELOPMENT_ROADMAP.md)
- [Development Guidelines](./development/DEVELOPMENT_GUIDELINES.md)
- [Setup Guide](./development/SETUP_GUIDE.md)
- [Deployment Guide](./development/DEPLOYMENT_GUIDE.md)

### Testing
- [Testing Strategy](./testing/TESTING_STRATEGY.md)
- [Test Cases](./testing/TEST_CASES.md)
- [Test Results](./testing/TEST_RESULTS.md)

---

## 8. How an AI Agent Should Resume Work After a Break

1. **Read [AGENTS.md](../AGENTS.md)** to refresh on mandatory rules, architecture constraints, and financial/security requirements.
2. **Check Progress Docs:** Read [CURRENT_STATUS.md](./progress/CURRENT_STATUS.md), [IN_PROGRESS.md](./progress/IN_PROGRESS.md), [PENDING.md](./progress/PENDING.md), and [KNOWN_ISSUES.md](./progress/KNOWN_ISSUES.md).
3. **Inspect Git & Workspace:** Run `git status`, `git branch`, and `git log -n 5`, and list the repository files to verify what actually exists on disk.
4. **Review Relevant Specs:** Read the feature, database, API, and ADR documents related to the next task.
5. **Confirm Scope & Plan:** Propose an implementation plan before making substantial changes, and update documentation alongside code changes.
