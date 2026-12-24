# API Endpoints

**Status:** Planned (No endpoints implemented yet)

---

## 1. Planned Resource Groups

| Phase | Resource Group | Planned Base Path (Tentative) | Purpose |
| --- | --- | --- | --- |
| Phase 1 | Auth | `/api/v1/auth` | Registration, login, logout, session refresh |
| Phase 1 | Organizations | `/api/v1/organizations` | Organization profile, GSTIN, invoice settings |
| Phase 1 | Clients | `/api/v1/clients` | Client CRUD and search |
| Phase 1 | Items | `/api/v1/items` | Item/service catalog CRUD |
| Phase 1–2 | Invoices | `/api/v1/invoices` | Draft, issue, calculate GST, void, PDF export |
| Phase 2 | Payments | `/api/v1/payments` | Record payments, list payment history |
| Phase 3 | Dashboard | `/api/v1/dashboard` | Revenue, receivables, overdue metrics |
| Phase 4 | Reminders | `/api/v1/reminders` | Reminder templates and manual/scheduled sends |
| Phase 4 | Recurring Invoices | `/api/v1/recurring-invoices` | Recurring schedule CRUD and execution |

> Exact endpoint paths, request/response schemas, and Swagger links will be documented here as each module is implemented.
