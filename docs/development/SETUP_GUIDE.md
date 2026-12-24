# Local Setup Guide

**Status:** Active (Phase 1.1 Database Foundation Ready)

---

## 1. Prerequisites
- **Node.js:** `24.x` LTS (see `.nvmrc`; verified on `24.18.0`)
- **pnpm:** `10.34.10` (`npm install -g pnpm@10` if Corepack cannot write to the global Node directory on Windows)
- **Docker** (for dev PostgreSQL via `docker-compose.yml`) or a local **PostgreSQL 17/18** instance

## 2. Database Startup, Migration & Seed (Development)

1. **Start development PostgreSQL (port `5435`):**
   ```bash
   docker compose up -d --wait
   ```
2. **Configure environment variables:**
   Copy `.env.example` to `.env` (or `apps/api/.env` and `apps/web/.env.local`). Ensure `JWT_SECRET`, `JWT_REFRESH_SECRET`, `COOKIE_SECRET`, and `CSRF_SECRET` are set to 16+ char values for `apps/api`, and `WEB_URL=http://localhost:3000` matches `NEXT_PUBLIC_API_URL=http://localhost:4000` for CORS and CSRF validation.
3. **Generate Prisma Client & apply migrations:**
   ```bash
   pnpm --filter @invoicelite/api prisma:generate
   pnpm --filter @invoicelite/api prisma:migrate
   ```
4. **Seed the permission catalog (idempotent):**
   ```bash
   pnpm --filter @invoicelite/api prisma:seed
   ```
5. **Stop development PostgreSQL:**
   ```bash
   docker compose down
   ```

## 3. Common Workspace Commands

| Command | Description |
| --- | --- |
| `pnpm dev` | Run Next.js (`:3000`) and NestJS (`:4000`) in watch mode |
| `pnpm build` | Build all packages and apps via Turborepo |
| `pnpm lint` | Run ESLint across all packages |
| `pnpm typecheck` | Run TypeScript typechecking across all packages |
| `pnpm test` | Run Vitest (`shared`, `web`) and Jest unit suites (`api`) |
| `pnpm --filter @invoicelite/api test:integration` | Run live PostgreSQL integration tests (requires running DB) |
| `pnpm --filter @invoicelite/web test:e2e` | Run Playwright E2E tests |
