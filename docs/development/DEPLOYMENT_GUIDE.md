# Deployment Guide

**Status:** Planned (Phase 5 – Production Readiness)

---

## Deployment Principles
- **Near-Zero Cost:** Prioritize free tiers and portable infrastructure during early stages.
- **Replaceable Providers:** Avoid tight coupling to proprietary vendor APIs for database, storage, email, WhatsApp, or scheduling.
- **Paid Dependency Policy:** Document any paid service, its cost, and free/open-source alternatives before adopting it.
- **Background Scheduling:** Do not assume free-tier web hosting provides reliable in-process cron jobs; use an explicit, reliable scheduling mechanism for Phase 4 automation.

*Concrete deployment steps and environment variable references will be added when deployment targets are selected.*
