# Changelog

All notable changes to **InvoiceLite** will be documented in this file.

## [Unreleased]
### Added
- Root `AGENTS.md` and structured `docs/` documentation hub.
- **Phase 0.2 Monorepo Scaffolding:** Root workspace config, `@invoicelite/config`, `@invoicelite/shared`, `@invoicelite/web`, `@invoicelite/api`.
- **Phase 0.3 Design System Foundation:**
  - Centralized Tailwind CSS v4 tokens (`globals.css`) with Light/Dark modes and `prefers-reduced-motion` support.
  - Zero-FOUC Light/Dark/System theme provider and `ThemeSwitcher`.
  - Independent modular `FestiveOverlayProvider`, `FestiveOverlayLayer` (with Diwali demo overlay), and `FestiveOverlaySelector`.
  - 12 `shadcn/ui` primitives (`button`, `input`, `label`, `select`, `checkbox`, `dialog`, `dropdown-menu`, `tooltip`, `card`, `badge`, `skeleton`, `toast`).
  - Mobile-first responsive SaaS `AppShell` and `DesignSystemPreview`.
