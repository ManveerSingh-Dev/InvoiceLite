# Testing Strategy

**Status:** Unit, Live PostgreSQL Integration & Playwright E2E Active (Phase 1.9)

---

## 1. Configured Testing Stack

| Layer | Package(s) | Tooling | Status |
| --- | --- | --- | --- |
| **Unit Tests** | `@invoicelite/shared`, `@invoicelite/web` | Vitest `4.1.12` | Active & passing (`gst-helpers`, `env`, `theme`, `api-client`, `organizations`, `clients`, `items`, `invoices`, `payments`, `dashboard-dates`) |
| **Unit Tests (Backend)** | `@invoicelite/api` | Jest `30.5.2` + `ts-jest` | Active & passing (`permission-catalog`, `health.controller`, `csrf.guard`, `permissions.guard`, `clients.service`, `items.service`, `gst-calculator.service`, `invoices.service`, `invoice-pdf.service`, `payments.service`, `dashboard.service`) |
| **Live DB, Security & Feature Integration** | `@invoicelite/api` | Jest `30.5.2` + Supertest + PostgreSQL 17 | Active & passing (`database-foundation`, `auth`, `organizations`, `clients`, `items`, `invoices`, `payments`, `dashboard`) |
| **End-to-End (E2E) Tests** | `@invoicelite/web` | Playwright (`@playwright/test@1.66.1`, `desktop-chromium` & `mobile-chrome`) | Active & passing (`design-system`, `auth`, `clients`, `items`, `invoices`, `dashboard`) |
