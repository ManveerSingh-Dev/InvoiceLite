# Testing Strategy

**Status:** Unit & E2E Suites Active (Phase 0.3 Complete)

---

## 1. Configured Testing Stack

| Layer | Package(s) | Tooling | Status |
| --- | --- | --- | --- |
| **Unit Tests** | `@invoicelite/shared`, `@invoicelite/web` | Vitest `4.1.12` | Active & passing |
| **Unit / Integration Tests** | `@invoicelite/api` | Jest `30.5.2` + `ts-jest` + `@nestjs/testing` + `supertest` | Active & passing |
| **End-to-End (E2E) Tests** | `@invoicelite/web` | Playwright (`@playwright/test@1.66.1`, `desktop-chromium` & `mobile-chrome`) | Active & passing (`e2e/design-system.spec.ts`) |

---

## 2. Mandatory Test Priorities
- **Financial & GST Accuracy:** 100% coverage of intra-state (CGST+SGST), inter-state (IGST), rounding, discounts, and partial payment balance calculations.
- **Tenant Isolation & RBAC:** Automated tests verifying cross-organization access (including manipulated IDs) and unauthorized role permissions are rejected on the backend.
- **Auth & Cookie Security:** Verify HTTP-only cookies, refresh-token rotation/revocation, and CSRF enforcement.
- **Accessibility & Responsiveness:** Verify keyboard navigation, theme switching, and mobile-first layouts (`Pixel 7` & `Desktop Chrome` projects in Playwright).
