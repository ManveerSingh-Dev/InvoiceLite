# Feature: Authentication, Sessions & Multi-Tenant RBAC

**Phase:** Phase 1 – Core Business Functionality  
**Status:** Phase 1.2 Authentication Implemented & Verified (Organization RBAC Guards Planned for Phase 1.3)

---

## 1. Implemented Endpoints (`/api/v1/auth`)
- `GET /api/v1/auth/csrf` — Issues `invoicelite_csrf_token` cookie and returns `{ csrfToken }`.
- `POST /api/v1/auth/register` — Registers user with Argon2id password hash, creates `RefreshToken` session, sets `HttpOnly` cookies, returns `{ user }`.
- `POST /api/v1/auth/login` — Verifies credentials (constant-time dummy verify on unknown email, generic error messages, checks `ACTIVE` status), sets `HttpOnly` cookies, returns `{ user }`.
- `POST /api/v1/auth/refresh` — Atomically rotates refresh token in `prisma.$transaction`, revokes entire `familyId` on reuse or concurrent collision, and issues fresh cookies.
- `POST /api/v1/auth/logout` — Revokes current refresh token and clears auth cookies.
- `POST /api/v1/auth/logout-all` — Requires `JwtAuthGuard` + `CsrfGuard`; revokes all active `RefreshToken` rows for the user.
- `GET /api/v1/auth/me` — Requires `JwtAuthGuard`; returns `{ user }`.

## 2. Cookie & CSRF Architecture
- **Access Cookie (`invoicelite_access_token`):** `HttpOnly: true`, `Secure` in production (or `SameSite=None`), `Path=/api/v1`, `SameSite=Lax` (configurable), 15-minute default TTL (`JWT_ACCESS_TTL_SECONDS=900`).
- **Refresh Cookie (`invoicelite_refresh_token`):** `HttpOnly: true`, `Secure` in production (or `SameSite=None`), `Path=/api/v1/auth`, `SameSite=Lax` (configurable), 14-day default TTL (`JWT_REFRESH_TTL_DAYS=14`).
- **CSRF Protection (`CsrfGuard`):** Double-submit `invoicelite_csrf_token` cookie + `X-CSRF-Token` header (`crypto.timingSafeEqual`) + `Origin`/`Referer` validation against `WEB_URL`.
- **Production Topology Note:** When frontend and API live on different subdomains (e.g. `app.example.com` and `api.example.com`), set `COOKIE_DOMAIN=.example.com` and `COOKIE_SAME_SITE=lax` (or `none` with `Secure=true` over HTTPS for distinct domains).

## 3. Rate Limiting
- Global `ThrottlerGuard` (`THROTTLE_LIMIT=60` per `THROTTLE_TTL_MS=60000`) plus stricter per-endpoint `@Throttle` limits on `/auth/register` (`10/min`), `/auth/login` (`10/min`), and `/auth/refresh` (`15/min`).

## 4. Browser Storage Policy
- Zero JWTs or passwords in `localStorage`, `sessionStorage`, or API JSON bodies.
- Frontend `apiRequest` (`apps/web/src/lib/api-client.ts`) uses `credentials: 'include'`, caches CSRF token in memory only, handles `401` via a single deduplicated `/auth/refresh` retry, and clears session state on refresh failure.

---

## 5. Organization Context & RBAC Enforcement (Phase 1.3)
- **`OrganizationContextGuard`:** Resolves `organizationId` from `:organizationId` route param (or `X-Organization-Id` header, rejecting mismatches), verifies `ACTIVE` membership and `ACTIVE` organization status, and loads role + permissions from PostgreSQL.
- **`PermissionsGuard` + `@RequirePermissions(...)`:** Enforces granular permissions (e.g., `@RequirePermissions('organization.update')`) strictly on the backend without hardcoded role-name checks.
- **Last-Owner & Privilege-Escalation Protection:** Transactional `SELECT ... FOR UPDATE` locks active `OWNER` memberships to prevent concurrent removal/suspension/demotion of the last `OWNER`; users cannot invite as `OWNER`, cannot assign roles holding permissions they do not possess, and cannot change their own role.
