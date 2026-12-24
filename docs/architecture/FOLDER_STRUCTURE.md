# Folder Structure

**Status:** Phase 0.3 Complete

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
├── docker-compose.yml          # Development-only PostgreSQL 17 service (port 5435)
├── docs/                       # Documentation hub
├── apps/
│   ├── web/                    # Next.js 16.5.3 App Router + Tailwind v4 + shadcn/ui
│   │   ├── components.json
│   │   ├── eslint.config.mjs
│   │   ├── next.config.ts
│   │   ├── playwright.config.ts
│   │   ├── postcss.config.mjs
│   │   ├── tsconfig.json
│   │   ├── vitest.config.ts
│   │   └── src/
│   │       ├── app/            # globals.css, layout.tsx, page.tsx
│   │       ├── components/
│   │       │   ├── overlays/   # festive-overlay-layer.tsx
│   │       │   ├── providers/  # app-providers.tsx, theme-provider.tsx, festive-overlay-provider.tsx
│   │       │   ├── shell/      # app-shell.tsx, theme-switcher.tsx, festive-overlay-selector.tsx, design-system-preview.tsx
│   │       │   └── ui/         # button, input, label, select, checkbox, dialog, dropdown-menu, tooltip, card, badge, skeleton, toast
│   │       └── lib/            # utils.ts, env.ts, theme.ts, festive-overlays.ts, __tests__/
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
