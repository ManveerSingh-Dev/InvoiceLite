# Technology Stack

**Status:** Installed & Verified (Phase 0.2 Complete)  
**Last Verified:** 2026-12-24

---

## 1. Installed Stack Matrix

| Layer | Technology | Installed Version | Notes |
| --- | --- | --- | --- |
| **Runtime** | Node.js | `24.18.0` (LTS *Krypton*) | Pinned major `24` in `.nvmrc` |
| **Package Manager** | pnpm | `10.34.10` | Pinned via `packageManager` in root `package.json` |
| **Monorepo** | Turborepo | `2.11.17` | Orchestrates `build`, `lint`, `typecheck`, `test`, `dev`, `clean` |
| **Language** | TypeScript | `5.9.3` (strict mode) | Shared base configs in `packages/config` |
| **Frontend** | Next.js (App Router) | `16.5.3` | Turbopack production build verified |
| **UI Library** | React / React DOM | `19.3.1` | Server Components by default |
| **Styling & UI** | Tailwind CSS + shadcn/ui | `4.3.5` (`@tailwindcss/postcss`) | CSS-first `@theme inline` tokens in `globals.css`; `components.json` (`new-york`) |
| **Forms & Validation (FE)** | React Hook Form + Zod | `react-hook-form@7.94.0` + `zod@4.6.7` + `@hookform/resolvers@5.9.2` | Compatible Zod v4 + RHF resolver pairing |
| **Backend** | NestJS | `11.2.15` | Global prefix `/api/v1`, `ValidationPipe`, `HttpExceptionFilter` |
| **Validation (BE)** | `class-validator` + `class-transformer` | `0.14.4` / `0.5.1` | Whitelist & forbidNonWhitelisted enabled |
| **API Docs** | `@nestjs/swagger` | `11.4.8` | Mounted at `/api/docs` |
| **Database** | PostgreSQL | Target `17.x`/`18.x` | Portable `DATABASE_URL` connection |
| **ORM & Driver** | Prisma + `@prisma/adapter-pg` + `pg` | `prisma@7.10.1` + `pg@8.23.1` | Prisma 7 driver adapter with pooled `pg.Pool` (`max: 10`) |
| **Decimal Math** | `decimal.js` | `10.6.0` | Installed in `apps/api` for financial math |
| **Unit / Integration Tests** | Vitest (`web`, `shared`) + Jest (`api`) | `vitest@4.1.12` / `jest@30.5.2` | All unit test suites passing |
| **E2E Tests** | Playwright | `@playwright/test@1.66.1` | Configured in `apps/web/playwright.config.ts` |
| **Lint & Format** | ESLint + Prettier | `eslint@9.39.5` + `prettier@3.10.3` | Flat config shared via `@invoicelite/config` |

---

## 2. Security & Auth Baseline (Phase 1 Planned)
- **Authentication:** `HttpOnly`, `Secure` JWT access & refresh cookies with refresh-token rotation/revocation, CSRF protection, and Argon2id/bcrypt password hashing.
- **Authorization:** Authoritative NestJS RBAC guards (`OWNER`, `ADMIN`, `ACCOUNTANT`, `STAFF`, extensible to custom roles) with strict `organizationId` isolation.
