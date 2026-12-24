# Entity Relationships

**Status:** Planned (Database Not Yet Initialized)

---

## 1. Planned Relationship Overview

```text
User 1 ──── * OrganizationMember * ──── 1 Organization
                                                │
       ┌────────────────┬───────────────┬───────┴────────┐
       ▼                ▼               ▼                ▼
    Client            Item           Invoice      RecurringInvoice (Phase 4)
       │                                │
       └──────────────(optional ref)────┤
                                        ├── 1..* InvoiceItem (Snapshot)
                                        ├── 0..* Payment
                                        └── 0..* ReminderLog (Phase 4)
```

---

## 2. Key Relationship Rules

- **Organization ↔ User:** Many-to-many via `OrganizationMember` to support multi-organization access and team members.
- **Invoice ↔ Client / Item:** An invoice may reference a `Client` and `Item` records for convenience, but **must store immutable snapshot fields** so later edits or deletions of clients/items do not corrupt historical invoices.
- **Invoice ↔ Payment:** One-to-many; sum of verified payments determines `amountPaid`, `balanceDue`, and payment status (`PARTIALLY_PAID` / `PAID`).
