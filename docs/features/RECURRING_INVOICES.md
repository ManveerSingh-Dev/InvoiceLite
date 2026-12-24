# Feature: Recurring Invoices

**Phase:** Phase 4 – Automation  
**Status:** Planned (Not Started)

---

## 1. Purpose
Automate repeat billing for retainer clients and subscription services.

## 2. Planned Capabilities
- Define recurring invoice templates linked to a client and line items.
- Configure frequency (weekly, monthly, quarterly, yearly), start date, and optional end date.
- Idempotent generation of draft or auto-issued invoices on schedule.
- Pause, resume, or cancel recurring schedules.

## 3. Infrastructure Note
Execution must be idempotent (keyed by schedule + period) and triggered by a reliable scheduler rather than assuming persistent in-memory timers on free-tier hosting.
