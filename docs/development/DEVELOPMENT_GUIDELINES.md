# Development Guidelines

All contributors and AI agents must follow [AGENTS.md](../../AGENTS.md). Key operational rules:

1. **Code Quality:** Strict TypeScript (`@invoicelite/config`), `@typescript-eslint/no-explicit-any: error`, SOLID/DRY/KISS, thin controllers, focused services.
2. **Workspace Boundaries:** Never import Prisma or backend modules into `apps/web`; keep `packages/shared` framework-agnostic.
3. **Financial Math:** Use `decimal.js` / Prisma `Decimal` exclusively for money, quantities, discounts, and taxes. Backend is authoritative.
4. **Multi-Tenancy:** Every tenant query/mutation must enforce `organizationId` isolation on the backend.
5. **UI/UX:** Mobile-first responsive design, centralized `@theme inline` tokens, Light/Dark/System themes, independent festive overlays, WCAG accessibility, and reduced-motion support.
6. **Documentation Sync:** Update `docs/progress/`, `docs/database/`, `docs/api/`, and `docs/decisions/` whenever implementation changes occur.
7. **Git Discipline:** Do not commit or push unless explicitly requested. Never make destructive database changes without approval.
