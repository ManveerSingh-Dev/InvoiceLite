# Feature: Payment Reminders

**Phase:** Phase 4 – Automation  
**Status:** Planned (Not Started)

---

## 1. Purpose
Reduce overdue invoices and manual follow-ups via structured reminder templates and automated or one-click follow-ups.

## 2. Planned Capabilities
- Customizable **Email** and **WhatsApp** reminder templates (polite, due-soon, overdue).
- Manual one-click reminder sending from an invoice.
- Automated reminder schedules (e.g., before due date, on due date, +3/+7/+14 days overdue).
- Delivery log (`ReminderLog`) per invoice to prevent duplicate sends.

## 3. Infrastructure Note
Email and WhatsApp providers must sit behind replaceable provider interfaces. Scheduled reminders must not rely on unreliable free-tier in-process cron jobs.
