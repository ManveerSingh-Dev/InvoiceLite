# API Overview

**Status:** Phase 1.6 Active (NestJS 11 + Swagger/OpenAPI)

---

## 1. Implemented API Foundations
- **Global Prefix:** `/api/v1`
- **Swagger / OpenAPI:** Mounted at `/api/docs` with cookie auth (`invoicelite_access_token`).
- **Validation:** Global `ValidationPipe` (`whitelist: true`, `forbidNonWhitelisted: true`, `transform: true`) with `class-validator`.
- **Error Format:** Global `HttpExceptionFilter` returning `{ statusCode, timestamp, path, message }`.
- **Security Middleware & Guards:** `helmet`, `cookie-parser`, explicit `WEB_URL` CORS (`credentials: true`, `allowedHeaders: ['Content-Type', 'X-CSRF-Token', 'X-Organization-Id']`), global `ThrottlerGuard`, `CsrfGuard`, `JwtAuthGuard`, `OrganizationContextGuard`, and `PermissionsGuard`.
