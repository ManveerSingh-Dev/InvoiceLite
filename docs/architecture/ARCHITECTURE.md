# Architecture Overview

**Status:** Foundation Implemented (Phase 0.2 Complete)

---

## 1. Implemented Monorepo Architecture

InvoiceLite is a **modular TypeScript monorepo** managed by **pnpm workspaces (`10.34.10`)** and **Turborepo (`2.11.17`)**:
- **`apps/web` (`@invoicelite/web`):** Next.js `16.5.3` (App Router) + React `19.3.1` + Tailwind CSS `4.3.5` + `shadcn/ui` (`components.json` configured). Server Components by default; no direct DB or Prisma imports.
- **`apps/api` (`@invoicelite/api`):** NestJS `11.2.15` REST API with global `ValidationPipe` (`class-validator`), `HttpExceptionFilter`, Zod startup env validation, Swagger (`/api/docs`), `/api/v1/health`, and Prisma `7.10.1` via `@prisma/adapter-pg` + `pg` connection pool.
- **`packages/shared` (`@invoicelite/shared`):** Framework-independent TypeScript types, Indian GST state codes and rate slabs, and pure GST helper functions (`isValidGstinFormat`, `determineGstSupplyType`).
- **`packages/config` (`@invoicelite/config`):** Centralized TypeScript (`base`, `nextjs`, `nestjs`), ESLint 9 flat config, and Prettier config.

---

## 2. Package Responsibilities & Dependency Boundaries

| Package | Allowed Dependencies | Forbidden Dependencies |
| --- | --- | --- |
| `apps/web` | `@invoicelite/shared`, `@invoicelite/config`, React/Next/UI libs | Direct DB/Prisma access, backend services |
| `apps/api` | `@invoicelite/shared`, `@invoicelite/config`, NestJS, Prisma 7, `decimal.js` | React/Next/DOM libs |
| `packages/shared` | Pure TypeScript, `zod` | NestJS, Next.js, React, Prisma, Node-only APIs |
| `packages/config` | Dev tooling configs only | Runtime application code |

---

## 3. Core Architectural Principles

1. **Separation of Concerns:** Thin NestJS controllers, focused domain services, and pure UI components.
2. **Multi-Tenancy & Authoritative RBAC (Phase 1+):** Shared database, shared schema with strict `organizationId` scoping and granular permission enforcement on the backend (`OWNER`, `ADMIN`, `ACCOUNTANT`, `STAFF`, extensible to custom roles). Frontend permission checks are presentation-only.
3. **Zero-Token Browser Storage:** JWT access and refresh tokens reside strictly in `HttpOnly`, `Secure` cookies with rotation/revocation and CSRF protection; `localStorage`/`sessionStorage` is restricted to non-sensitive UI preferences.
4. **Financial Integrity:** Backend authoritative calculations using `decimal.js` / Prisma `Decimal`; immutable invoice snapshots on issuance.
5. **Provider Replaceability:** External capabilities (email, WhatsApp, storage, scheduler) behind clean NestJS interfaces.
