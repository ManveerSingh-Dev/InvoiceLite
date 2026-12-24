# Changelog

All notable changes to **InvoiceLite** will be documented in this file.

## [Unreleased]
### Added
- Root `AGENTS.md` establishing mandatory engineering, financial, security, UI/UX, and agent workflow guidelines.
- Structured `docs/` documentation hub including `PROJECT.md`, architecture, database, feature specs, API placeholders, design system specs, ADR-001, roadmap, and progress tracking.
- **Phase 0.2 Monorepo Scaffolding:**
  - Root workspace configuration (`package.json`, `pnpm-workspace.yaml`, `pnpm-lock.yaml`, `turbo.json`, `.gitignore`, `.nvmrc`, `.env.example`).
  - `@invoicelite/config` (shared TypeScript, ESLint 9 flat config, Prettier).
  - `@invoicelite/shared` (common types, Indian GST state/rate constants, `isValidGstinFormat`, `determineGstSupplyType`, Vitest unit tests).
  - `@invoicelite/web` (Next.js 16.5.3 App Router, React 19.3.1, Tailwind CSS 4.3.5, shadcn/ui config, Zod 4.6.7, RHF 7.94.0, Vitest, Playwright).
  - `@invoicelite/api` (NestJS 11.2.15, Swagger `/api/docs`, `/api/v1/health`, Zod env validation, `HttpExceptionFilter`, Prisma 7.10.1 + `@prisma/adapter-pg` + `pg`, Jest).

### Changed
- **Phase 0.1 Architecture Audit:** Validated compatible stable versions and finalized monorepo boundaries.
