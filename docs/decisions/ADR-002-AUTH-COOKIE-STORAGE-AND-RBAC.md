# ADR-002: Cookie-Based Authentication, Browser Storage Policy & Multi-Tenant RBAC

- **Status:** Accepted (Phase 0.3 Security Baseline — To Be Implemented in Phase 1)
- **Date:** 2026-12-24
- **Phase:** Phase 0.3 → Phase 1

---

## Context
InvoiceLite is a multi-tenant financial SaaS handling sensitive organization, client, invoice, and payment data. Before implementing authentication and business modules in Phase 1, we must lock down browser storage boundaries, token transport, CSRF defense, and authoritative multi-tenant RBAC rules.

## Decisions

### 1. Browser Storage Policy
- **Allowed in `localStorage` / `sessionStorage`:** Only non-sensitive UI preferences (theme mode, festive overlay selection, sidebar collapsed state).
- **Forbidden in `localStorage` / `sessionStorage`:** Access tokens, refresh tokens, JWTs, passwords, sensitive user/organization info, and invoice/client/payment data.

### 2. Cookie-Based Authentication & Session Lifecycle
- **HTTP-Only Cookies:** Both the JWT access token and JWT refresh token must be stored in `HttpOnly`, `Secure` (in HTTPS environments) cookies and **never** exposed to browser JavaScript.
- **Rotation & Revocation:** Refresh tokens must support rotation on use and server-side revocation (on logout, password change, or suspected reuse).
- **Cookie Attributes:** Configure explicit `SameSite`, `Secure`, `Path`, and `Domain` attributes appropriate for same-site or cross-subdomain deployment.
- **CSRF Protection:** State-changing cookie-authenticated requests must be protected against CSRF.
- **Frontend Expiry Handling:** Centralize 401/session-expiry handling in the frontend API client (attempting silent refresh once, then redirecting to sign-in cleanly).

### 3. Multi-Tenancy & Granular RBAC
- **Organization Ownership:** Every organization-owned record must carry `organizationId`.
- **Authoritative Backend Enforcement:** NestJS guards and permission decorators must validate both membership and granular permissions on every request; client-supplied organization IDs are never trusted without verification. Cross-organization access (including via manipulated resource IDs) must be blocked.
- **Initial Roles & Custom Role Extensibility:** Support `OWNER`, `ADMIN`, `ACCOUNTANT`, and `STAFF` as initial roles mapped to granular permissions (e.g., `invoices:read`, `invoices:write`, `payments:record`, `org:manage`), so custom roles can be introduced later without rewriting guards.
- **Frontend Checks:** UI role/permission checks are for presentation only, never security.

## Consequences
- Eliminates XSS token exfiltration from `localStorage`/`sessionStorage`.
- Requires explicit CORS `credentials: true` and CSRF protection on `apps/api`.
- Establishes a clear, auditable Phase 1 security baseline before any auth or business code is written.
