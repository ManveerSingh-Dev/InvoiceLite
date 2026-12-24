# Testing Strategy

**Status:** Foundation Configured (Phase 0.2 Complete)

---

## 1. Configured Testing Stack

| Layer | Package(s) | Tooling | Status |
| --- | --- | --- | --- |
| **Unit Tests** | `@invoicelite/shared`, `@invoicelite/web` | Vitest `4.1.12` | Configured & passing |
| **Unit / Integration Tests** | `@invoicelite/api` | Jest `30.5.2` + `ts-jest` + `@nestjs/testing` + `supertest` | Configured & passing |
| **End-to-End (E2E) Tests** | `@invoicelite/web` | Playwright (`@playwright/test@1.66.1`, `playwright.config.ts`) | Configured (no E2E specs yet) |

---

## 2. Mandatory Test Priorities
- **Financial & GST Accuracy:** 100% coverage of intra-state (CGST+SGST), inter-state (IGST), rounding, discounts, and partial payment balance calculations.
- **Tenant Isolation:** Automated tests verifying Organization A cannot read or mutate Organization B's resources.
- **Accessibility & Responsiveness:** Verify keyboard navigation, theme switching, and mobile-first layouts (`Pixel 7` & `Desktop Chrome` projects configured in Playwright).
