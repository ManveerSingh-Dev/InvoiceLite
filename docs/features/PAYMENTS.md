# Feature: Payments & Payment History

**Phase:** Phase 2 – Invoice Lifecycle  
**Status:** Planned (Not Started)

---

## 1. Purpose
Track incoming payments against invoices, supporting both partial and full settlements while maintaining accurate balances.

## 2. Planned Capabilities
- Record payments against an issued invoice (amount in `Decimal`, payment date, method such as UPI/Bank Transfer/Cash/Card, and optional reference/UTR).
- Support **partial payments** and **full payments**.
- Automatically recalculate `amountPaid` and `balanceDue` on the backend using decimal arithmetic.
- Automatically transition invoice status between `SENT`/`OVERDUE`, `PARTIALLY_PAID`, and `PAID`.
- Prevent overpayments beyond `balanceDue` unless explicitly handled/validated.
- View chronological payment history per invoice and per organization.
