# System Design

**Status:** Validated (Phase 0.1 – Ready for Phase 0.2 Scaffolding)

---

## 1. Request & Security Flow

1. User interacts with `apps/web` (Next.js App Router).
2. `apps/web` sends authenticated API requests to `apps/api` (NestJS) over HTTPS using HTTP-only, `Secure`, `SameSite` cookies.
3. `apps/api` pipeline executes:
   - Global rate limiting (`@nestjs/throttler`) & security headers (`helmet`).
   - CSRF verification for cookie-authenticated state-changing endpoints.
   - Auth guard (validates user session/token).
   - Organization context guard (verifies user membership & role for `organizationId`).
   - `ValidationPipe` (`class-validator` + `class-transformer`).
4. Thin controller delegates to a domain service, which performs decimal math (`decimal.js`) and queries PostgreSQL via Prisma 7 (`@prisma/adapter-pg`) with mandatory `organizationId` filtering.

---

## 2. Environment Variable & Config Strategy

- **Local Development:** `.env` files per app (`apps/api/.env`, `apps/web/.env.local`), gitignored, with `.env.example` committed.
- **Validation:** Both apps validate required environment variables at startup so misconfigurations fail fast.
- **Secrets:** Never expose backend secrets (`DATABASE_URL`, JWT/cookie secrets, provider API keys) to `NEXT_PUBLIC_*` variables or source control.

---

## 3. Deployment & Free-Tier Strategy

- **Stateless Backend:** `apps/api` holds no in-memory session or cron state, allowing deployment on free-tier PaaS (e.g., Render/Fly.io) that may sleep or restart.
- **Database Portability:** Standard PostgreSQL (`17+`) via `DATABASE_URL` works identically across local Docker/native Postgres, Neon, Supabase, or self-hosted Postgres.
- **Background Jobs (Phase 4):** Payment reminders and recurring invoice generation will expose **idempotent internal/worker endpoints** secured by a secret token and triggered by an external scheduler (e.g., GitHub Actions cron or free external cron) rather than unreliable in-process timers.
