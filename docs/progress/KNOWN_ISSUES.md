# Known Issues

1. **PostgreSQL Connection Not Yet Verified:** No live PostgreSQL server was configured during Phase 0.2 scaffolding. `prisma generate` succeeded, and `/api/v1/health` is unit-tested with mocked `PrismaService`, but live DB connectivity and migrations remain pending until a PostgreSQL instance is provisioned.
2. **Playwright E2E Not Yet Executed:** `@playwright/test` (`1.66.1`) and `apps/web/playwright.config.ts` are configured, but no E2E browser specs or browser binary installs have been run yet.
3. **Windows PowerShell Execution Policy:** Local PowerShell restricts `.ps1` scripts (`npm.ps1` / `pnpm.ps1`); use `pnpm.cmd` / `npm.cmd` on this host unless execution policy is adjusted.
4. **Vitest ESM Config Notice in `apps/web`:** `vitest` logs a non-fatal notice when loading `vitest.config.ts` because `apps/web/package.json` does not set `"type": "module"`.
