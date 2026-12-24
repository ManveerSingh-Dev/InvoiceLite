# Test Cases

**Status:** Planned (No test suites implemented yet)

---

## Planned Core Test Suites
- **GST Calculation Suite:** Intra-state CGST+SGST split, inter-state IGST, 0%/5%/12%/18%/28% slabs, decimal rounding edge cases.
- **Invoice Snapshot Suite:** Verify editing/deleting a client or catalog item does not alter issued invoices.
- **Payment Lifecycle Suite:** Partial payment -> `PARTIALLY_PAID`, final payment -> `PAID`, overpayment rejection.
- **Multi-Tenancy Security Suite:** Cross-tenant access attempts return `403`/`404` across all endpoints.

*Detailed test case matrices will be added as features are implemented in Phases 1–5.*
