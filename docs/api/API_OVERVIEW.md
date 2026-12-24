# API Overview

**Status:** Planned (NestJS + Swagger/OpenAPI — Not Yet Implemented)

---

## 1. API Design Principles

- **RESTful Conventions:** Resource-oriented URLs, standard HTTP methods (`GET`, `POST`, `PATCH`, `DELETE`), and consistent HTTP status codes.
- **Validation:** Strict request DTO validation via `class-validator` and `class-transformer` on the backend.
- **Documentation:** Interactive OpenAPI/Swagger documentation generated from NestJS decorators.
- **Versioning:** Planned URI or header versioning (e.g., `/api/v1/...`) to be finalized in Phase 1.
- **Security:**
  - HTTP-only cookies for session/auth tokens where appropriate.
  - CSRF protection for cookie-authenticated state-changing endpoints.
  - Rate limiting on authentication, public links, and messaging endpoints.
  - Backend-enforced `organizationId` isolation on all tenant endpoints.

---

## 2. Standard Response & Error Format (Planned)

- Consistent JSON error payload shape (status code, error code/message, validation field details) to be defined via a global NestJS exception filter in Phase 1.
