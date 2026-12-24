# System Design

**Status:** Active (Phases 0.3–1.9 Implemented; Auth, RBAC, Clients, Items, GST Invoices, PDF Generation, Payments, and Dashboard Live)

---

## 1. Request & Security Flow

1. User interacts with `apps/web` (Next.js App Router).
2. `apps/web` sends authenticated API requests to `apps/api` (NestJS) with `credentials: 'include'` using `HttpOnly`, `Secure` cookies (access + refresh JWTs). Centralized frontend API handling manages token expiry/refresh.
3. `apps/api` pipeline executes:
   - Global rate limiting (`@nestjs/throttler`) & security headers (`helmet`).
   - CSRF verification for cookie-authenticated state-changing endpoints.
   - Auth guard (validates HTTP-only access JWT).
   - Organization & RBAC permission guard (verifies membership and granular permissions for `organizationId`; never trusts client-supplied org IDs without verification).
   - `ValidationPipe` (`class-validator` + `class-transformer`).
4. Thin controller delegates to a domain service, which performs decimal math (`decimal.js`) and queries PostgreSQL via Prisma 7 (`@prisma/adapter-pg`) with mandatory `organizationId` filtering to prevent cross-organization ID manipulation.

---

## 2. Browser Storage & RBAC Rules (Mandatory)

- **Browser Storage:** Only non-sensitive UI preferences (`invoicelite.theme`, `invoicelite.festive-overlay`, sidebar state) may be stored in `localStorage`/`sessionStorage`. Tokens, passwords, and sensitive user/org/invoice/payment data are **never** stored in `localStorage` or `sessionStorage`.
- **RBAC Model:** Initial roles (`OWNER`, `ADMIN`, `ACCOUNTANT`, `STAFF`) map to granular permissions so custom roles can be added later without changing guard enforcement.

---

## 3. Environment Variable & Config Strategy

- **Local Development:** `.env` files per app (`apps/api/.env`, `apps/web/.env.local`), gitignored, with `.env.example` committed.
- **Validation:** Both apps validate required environment variables at startup so misconfigurations fail fast.
- **Secrets:** Never expose backend secrets (`DATABASE_URL`, JWT/cookie/CSRF secrets, provider API keys) to `NEXT_PUBLIC_*` variables or source control.

---

## 4. Deployment & Free-Tier Strategy

- **Stateless Backend:** `apps/api` holds no in-memory session or cron state, allowing deployment on free-tier PaaS (e.g., Render/Fly.io) that may sleep or restart.
- **Database Portability:** Standard PostgreSQL (`17+`) via `DATABASE_URL` works identically across local Docker/native Postgres, Neon, Supabase, or self-hosted Postgres.
- **Background Jobs (Phase 4):** Payment reminders and recurring invoice generation will expose **idempotent internal/worker endpoints** secured by a secret token and triggered by an external scheduler (e.g., GitHub Actions cron or free external cron) rather than unreliable in-process timers.
