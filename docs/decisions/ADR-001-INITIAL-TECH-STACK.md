# ADR-001: Initial Technology Stack & Monorepo Architecture

- **Status:** Accepted (Validated in Phase 0.1)
- **Date:** 2026-12-24
- **Phase:** Phase 0 – Foundation

---

## Context
InvoiceLite is a multi-tenant, GST-aware invoicing and payment follow-up SaaS targeting freelancers and small businesses in India. We need a maintainable, type-safe, low-cost, and portable technology stack that supports rapid feature delivery while enforcing strict financial correctness and backend data isolation.

## Decision
We adopt a **TypeScript monorepo** managed by **pnpm 10** and **Turborepo 2.x** with two apps (`apps/web`, `apps/api`) and two minimal shared packages (`packages/shared`, `packages/config`):
- **Runtime:** Node.js `24.x` LTS (*Krypton*) (or `26.x` Active LTS)
- **Frontend (`apps/web`):** Next.js (`15.5+`/`16.x` App Router) + React `19.x` + TypeScript `5.9.x` + Tailwind CSS `4.x` + `shadcn@latest` + React Hook Form `7.x` + Zod `4.x` (`@hookform/resolvers` `5.x`)
- **Backend (`apps/api`):** NestJS `11.x` + TypeScript `5.9.x` + `class-validator` + `@nestjs/swagger` + `decimal.js`
- **Database & ORM:** PostgreSQL (`17.x`/`18.x`) + Prisma `7.x` (with `@prisma/adapter-pg` and `pg`)
- **Testing:** Vitest `5.x` (`apps/web`, `packages/shared`) + Jest `30.x` (`apps/api`) + Playwright `1.65.x` (E2E)

### Key Compatibility Decisions (Phase 0.1 Audit)
1. **NestJS 11.x over 12.x:** NestJS 12 is ESM-only; NestJS 11 provides proven compatibility with CommonJS/Jest testing and NestJS ecosystem packages.
2. **Prisma 7.x over 6.x:** Prisma 6 is EOL; Prisma 7 requires Node `^20.19`/`^22.12`/`^24.0`, TypeScript `>=5.4`, and uses `@prisma/adapter-pg` for PostgreSQL.
3. **Zod 4.x + `@hookform/resolvers` 5.x:** Paired explicitly to avoid Zod v4 type-inference incompatibilities in older resolver versions.
4. **Minimal Shared Packages:** Limit shared packages to `packages/shared` and `packages/config` to avoid premature package sprawl.

## Consequences
### Positive
- End-to-end TypeScript with shared contracts in `packages/shared` and unified configs in `packages/config`.
- Verified version compatibility prevents ESM/CJS, React 19, Tailwind v4, and Zod v4 friction before scaffolding.
- Prisma 7 + PostgreSQL provides strong relational integrity without Rust query-engine binary overhead.

### Trade-offs & Mitigations
- Running separate Next.js and NestJS apps requires coordinated deployment; mitigated by Turborepo, stateless API design, and replaceable free-tier hosting.
- Using both Vitest (frontend/shared) and Jest (NestJS default) introduces two unit-test runners; mitigated by clear per-workspace ownership.
