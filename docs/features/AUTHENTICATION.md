# Feature: Authentication, Sessions & Multi-Tenant RBAC

**Phase:** Phase 1 – Core Business Functionality  
**Status:** Architecture & Security Rules Locked (Phase 0.3); Implementation Planned for Phase 1

---

## 1. Purpose
Provide secure cookie-based authentication, refresh-token rotation, and authoritative multi-tenant RBAC so every user operates strictly within authorized organization boundaries.

## 2. Mandatory Authentication & Cookie Rules (ADR-002)
- **HTTP-Only Cookies Only:** Issue both JWT access token and JWT refresh token in `Secure`, `HttpOnly` cookies; never expose either token to browser JavaScript.
- **No Web Storage for Secrets:** Never store access tokens, refresh tokens, JWTs, passwords, or sensitive user/org/invoice/client/payment data in `localStorage` or `sessionStorage`.
- **Rotation & Revocation:** Rotate refresh tokens on use and support server-side revocation (logout, password reset, reuse detection).
- **Cookie Attributes:** Configure explicit `SameSite`, `Secure`, `Path`, and `Domain` attributes.
- **CSRF Protection:** Protect state-changing cookie-authenticated endpoints against CSRF.
- **Frontend Expiry Handling:** Centralize 401/session-expiry handling in the frontend API client.
- **Password & Rate-Limit Security:** Hash passwords with Argon2id or bcrypt; apply rate limiting on auth endpoints.

## 3. Multi-Tenancy & RBAC Rules
- **Authoritative Backend Enforcement:** NestJS guards and permission decorators verify user authentication, organization membership, and granular permissions on every request.
- **Prevent ID Manipulation:** Never trust client-supplied `organizationId` without verifying membership; scope every query/mutation by verified `organizationId` to block cross-organization access.
- **Initial Roles & Extensibility:** Support `OWNER`, `ADMIN`, `ACCOUNTANT`, and `STAFF` mapped to granular permissions so custom roles can be supported later.
- **Frontend Checks:** UI permission checks are for presentation only, never security.
