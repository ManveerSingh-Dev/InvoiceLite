# Feature: Client Management

**Phase:** Phase 1 – Core Business Functionality  
**Status:** Planned (Not Started)

---

## 1. Purpose
Allow organizations to manage their customers' contact, billing, shipping, and GST details for fast, accurate invoicing.

## 2. Planned Capabilities
- Create, read, update, and archive/soft-delete clients (scoped to `organizationId`).
- Store client name, email, phone/WhatsApp number, billing address, shipping address, **GSTIN**, and **State / Place of Supply**.
- Validate Indian GSTIN format when provided (15-character format + state code consistency).
- Search and filter clients in mobile-first list/table views.

## 3. Financial Integrity Note
Updating or archiving a client must **never** mutate historical invoices; issued invoices retain a snapshot of client details at issuance time.
