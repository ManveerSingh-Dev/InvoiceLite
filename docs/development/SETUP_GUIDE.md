# Local Setup Guide

**Status:** Active (Phase 0.2 Complete)

---

## 1. Prerequisites
- **Node.js:** `24.x` LTS (see `.nvmrc`; verified on `24.18.0`)
- **pnpm:** `10.34.10` (`npm install -g pnpm@10` if Corepack cannot write to the global Node directory on Windows)
- **PostgreSQL:** `17.x` or `18.x` (local instance or free-tier managed Postgres, needed when running database queries)

## 2. Initial Setup

1. **Install dependencies:**
   ```bash
   pnpm install
   ```
2. **Configure environment variables:**
   Copy `.env.example` to `.env` (or `apps/api/.env` and `apps/web/.env.local`) and fill in `DATABASE_URL` and 16+ char placeholder secrets for local development.
3. **Generate Prisma Client:**
   ```bash
   pnpm --filter @invoicelite/api prisma:generate
   ```

## 3. Common Workspace Commands

| Command | Description |
| --- | --- |
| `pnpm dev` | Run Next.js (`:3000`) and NestJS (`:4000`) in watch mode |
| `pnpm build` | Build all packages and apps via Turborepo |
| `pnpm lint` | Run ESLint across all packages |
| `pnpm typecheck` | Run TypeScript typechecking across all packages |
| `pnpm test` | Run Vitest (`shared`, `web`) and Jest (`api`) suites |
| `pnpm format:check` | Check Prettier formatting |

> **Windows PowerShell Note:** If PowerShell execution policy blocks `pnpm.ps1`, invoke `pnpm.cmd` instead.
