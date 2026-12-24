# Folder Structure

**Status:** Scaffolded (Phase 0.2 Complete)

---

## 1. Current Repository Structure

```text
InvoiceLite/
├── AGENTS.md
├── README.md
├── package.json                # Root workspace scripts, packageManager: pnpm@10.34.10
├── pnpm-workspace.yaml         # Workspace globs: apps/*, packages/*
├── pnpm-lock.yaml              # Committed lockfile
├── turbo.json                  # Turborepo pipeline (build, dev, lint, typecheck, test, clean)
├── .gitignore
├── .nvmrc                      # Node 24
├── .env.example                # Documented env template (no real secrets)
├── docs/                       # Documentation hub
├── apps/
│   ├── web/                    # Next.js 16.5.3 App Router + Tailwind v4 + shadcn/ui config
│   │   ├── components.json
│   │   ├── eslint.config.mjs
│   │   ├── next.config.ts
│   │   ├── playwright.config.ts
│   │   ├── postcss.config.mjs
│   │   ├── tsconfig.json
│   │   ├── vitest.config.ts
│   │   └── src/
│   │       ├── app/            # globals.css, layout.tsx, page.tsx
│   │       └── lib/            # utils.ts, env.ts, __tests__/env.spec.ts
│   └── api/                    # NestJS 11.2.15 + Prisma 7.10.1 + Swagger
│       ├── eslint.config.mjs
│       ├── jest.config.ts
│       ├── nest-cli.json
│       ├── prisma.config.ts
│       ├── tsconfig.build.json
│       ├── tsconfig.json
│       ├── prisma/
│       │   └── schema.prisma
│       └── src/
│           ├── app.module.ts
│           ├── main.ts
│           ├── common/filters/http-exception.filter.ts
│           ├── config/env.validation.ts
│           ├── modules/health/ # health.controller.ts, health.service.ts, health.module.ts, spec
│           └── prisma/         # prisma.module.ts, prisma.service.ts
└── packages/
    ├── shared/                 # @invoicelite/shared (types, India GST constants, gst-helpers + spec)
    └── config/                 # @invoicelite/config (tsconfig bases, eslint.base.mjs, prettier)
```
