# API Endpoints

**Status:** Phase 1.9 Active (`Health`, `Auth`, `Organizations`, `Clients`, `Items`, `Invoices`, `Invoice PDF`, `Payments`, and `Dashboard` Implemented)

---

## 1. Implemented Endpoints

| Tag | Method | Path | Auth / Guards | Purpose |
| --- | --- | --- | --- | --- |
| Health | `GET` | `/api/v1/health` | Public | API and PostgreSQL connectivity status |
| Auth | `GET` | `/api/v1/auth/csrf` | Public | Issue CSRF cookie + `{ csrfToken }` |
| Auth | `POST` | `/api/v1/auth/register` | `CsrfGuard`, `@Throttle(10/min)` | Register user, issue `HttpOnly` cookies |
| Auth | `POST` | `/api/v1/auth/login` | `CsrfGuard`, `@Throttle(10/min)` | Authenticate user, issue `HttpOnly` cookies |
| Auth | `POST` | `/api/v1/auth/refresh` | `CsrfGuard`, `@Throttle(15/min)` | Rotate refresh token & issue fresh cookies |
| Auth | `POST` | `/api/v1/auth/logout` | `CsrfGuard` | Revoke current refresh token & clear cookies |
| Auth | `POST` | `/api/v1/auth/logout-all` | `CsrfGuard`, `JwtAuthGuard` | Revoke all user refresh sessions |
| Auth | `GET` | `/api/v1/auth/me` | `JwtAuthGuard` | Get authenticated user profile |
| Orgs | `POST` | `/api/v1/organizations` | `CsrfGuard`, `JwtAuthGuard` | Create org, init standard roles, assign creator `OWNER` |
| Orgs | `GET` | `/api/v1/organizations` | `JwtAuthGuard` | List active organizations & permissions for user |
| Orgs | `GET` | `/api/v1/organizations/invitations` | `JwtAuthGuard` | List pending invitations for user |
| Orgs | `POST` | `/api/v1/organizations/invitations/:membershipId/accept` | `CsrfGuard`, `JwtAuthGuard` | Accept pending invitation |
| Orgs | `POST` | `/api/v1/organizations/invitations/:membershipId/reject` | `CsrfGuard`, `JwtAuthGuard` | Reject pending invitation |
| Orgs | `GET` | `/api/v1/organizations/:organizationId` | `JwtAuthGuard`, `OrgContext`, `organization.read` | Get active organization & permissions |
| Orgs | `PATCH` | `/api/v1/organizations/:organizationId` | `CsrfGuard`, `JwtAuthGuard`, `OrgContext`, `organization.update` | Update organization settings |
| Orgs | `GET` | `/api/v1/organizations/:organizationId/roles` | `JwtAuthGuard`, `OrgContext`, `organization.read` | List organization-scoped roles |
| Orgs | `GET` | `/api/v1/organizations/:organizationId/members` | `JwtAuthGuard`, `OrgContext`, `user.read` | List organization members |
| Orgs | `POST` | `/api/v1/organizations/:organizationId/members/invite` | `CsrfGuard`, `JwtAuthGuard`, `OrgContext`, `organization.members.manage` | Invite registered user by email |
| Orgs | `PATCH` | `/api/v1/organizations/:organizationId/members/:membershipId` | `CsrfGuard`, `JwtAuthGuard`, `OrgContext`, `organization.members.manage` | Update member role or status (`ACTIVE`/`SUSPENDED`) |
| Orgs | `DELETE` | `/api/v1/organizations/:organizationId/members/:membershipId` | `CsrfGuard`, `JwtAuthGuard`, `OrgContext`, `organization.members.manage` | Remove member (protects last `OWNER`) |
| Orgs | `POST` | `/api/v1/organizations/:organizationId/transfer-ownership` | `CsrfGuard`, `JwtAuthGuard`, `OrgContext`, `organization.roles.manage` | Explicit ownership transfer to active member |
| Clients | `POST` | `/api/v1/organizations/:organizationId/clients` | `CsrfGuard`, `JwtAuthGuard`, `OrgContext`, `client.create` | Create client in active organization |
| Clients | `GET` | `/api/v1/organizations/:organizationId/clients` | `JwtAuthGuard`, `OrgContext`, `client.read` | List clients (pagination, search, status, sort) |
| Clients | `GET` | `/api/v1/organizations/:organizationId/clients/:clientId` | `JwtAuthGuard`, `OrgContext`, `client.read` | Get client details in active organization |
| Clients | `PATCH` | `/api/v1/organizations/:organizationId/clients/:clientId` | `CsrfGuard`, `JwtAuthGuard`, `OrgContext`, `client.update` | Update client in active organization |
| Clients | `DELETE` | `/api/v1/organizations/:organizationId/clients/:clientId` | `CsrfGuard`, `JwtAuthGuard`, `OrgContext`, `client.delete` | Delete client in active organization |
| Items | `POST` | `/api/v1/organizations/:organizationId/items` | `CsrfGuard`, `JwtAuthGuard`, `OrgContext`, `item.create` | Create product or service in active organization |
| Items | `GET` | `/api/v1/organizations/:organizationId/items` | `JwtAuthGuard`, `OrgContext`, `item.read` | List items (pagination, search, type, status, sort) |
| Items | `GET` | `/api/v1/organizations/:organizationId/items/:itemId` | `JwtAuthGuard`, `OrgContext`, `item.read` | Get item details in active organization |
| Items | `PATCH` | `/api/v1/organizations/:organizationId/items/:itemId` | `CsrfGuard`, `JwtAuthGuard`, `OrgContext`, `item.update` | Update item in active organization |
| Items | `DELETE` | `/api/v1/organizations/:organizationId/items/:itemId` | `CsrfGuard`, `JwtAuthGuard`, `OrgContext`, `item.delete` | Delete item in active organization |
| Invoices | `POST` | `/api/v1/organizations/:organizationId/invoices/calculate` | `CsrfGuard`, `JwtAuthGuard`, `OrgContext`, `invoice.read` | Authoritative backend GST & total calculation preview |
| Invoices | `POST` | `/api/v1/organizations/:organizationId/invoices` | `CsrfGuard`, `JwtAuthGuard`, `OrgContext`, `invoice.create` | Create draft invoice with snapshotted client & line items |
| Invoices | `GET` | `/api/v1/organizations/:organizationId/invoices` | `JwtAuthGuard`, `OrgContext`, `invoice.read` | List invoices (pagination, search, status, client, sort) |
| Invoices | `GET` | `/api/v1/organizations/:organizationId/invoices/:invoiceId` | `JwtAuthGuard`, `OrgContext`, `invoice.read` | Get invoice details & line items in active organization |
| Invoices | `GET` | `/api/v1/organizations/:organizationId/invoices/:invoiceId/pdf` | `JwtAuthGuard`, `OrgContext`, `invoice.read` | Generate `application/pdf` for `ISSUED` invoice (`?download=true` for attachment) |
| Invoices | `PATCH` | `/api/v1/organizations/:organizationId/invoices/:invoiceId` | `CsrfGuard`, `JwtAuthGuard`, `OrgContext`, `invoice.update` | Update draft invoice (blocked once `ISSUED`/`CANCELLED`) |
| Invoices | `DELETE` | `/api/v1/organizations/:organizationId/invoices/:invoiceId` | `CsrfGuard`, `JwtAuthGuard`, `OrgContext`, `invoice.delete` | Delete draft invoice (blocked once `ISSUED`/`CANCELLED`) |
| Invoices | `POST` | `/api/v1/organizations/:organizationId/invoices/:invoiceId/finalize` | `CsrfGuard`, `JwtAuthGuard`, `OrgContext`, `invoice.send` | Atomically assign FY invoice number & transition `DRAFT -> ISSUED` |
| Invoices | `POST` | `/api/v1/organizations/:organizationId/invoices/:invoiceId/cancel` | `CsrfGuard`, `JwtAuthGuard`, `OrgContext`, `invoice.send` | Record reason & transition `ISSUED -> CANCELLED` |
| Payments | `GET` | `/api/v1/organizations/:organizationId/invoices/:invoiceId/payments` | `JwtAuthGuard`, `OrgContext`, `payment.read` | Get invoice payment summary & chronological payment history |
| Payments | `POST` | `/api/v1/organizations/:organizationId/invoices/:invoiceId/payments` | `CsrfGuard`, `JwtAuthGuard`, `OrgContext`, `payment.record` | Record full/partial payment (row-locked, supports `Idempotency-Key`) |
| Payments | `POST` | `/api/v1/organizations/:organizationId/invoices/:invoiceId/payments/:paymentId/void` | `CsrfGuard`, `JwtAuthGuard`, `OrgContext`, `payment.void` | Void recorded payment with mandatory reason & recalculate balance |
| Dashboard | `GET` | `/api/v1/organizations/:organizationId/dashboard/summary` | `JwtAuthGuard`, `OrgContext`, `report.read` | Get organization-scoped KPIs, charts, top clients, and recent activity (`startDate`, `endDate`, `groupBy`) |

## 2. Planned Resource Groups
- **Phase 4:** `/api/v1/reminders`, `/api/v1/recurring-invoices`
