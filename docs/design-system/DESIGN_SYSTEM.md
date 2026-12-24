# Design System Overview

**Status:** Implemented (Phase 0.3 Complete)

---

## 1. Token Architecture (`apps/web/src/app/globals.css`)

InvoiceLite uses **Tailwind CSS v4 CSS-first configuration** (`@import "tailwindcss";` + `@theme inline`) backed by CSS custom properties in `:root` (Light) and `.dark` (Dark):

- **Surfaces & Text:** `--background`, `--foreground`, `--card`, `--card-foreground`, `--popover`, `--popover-foreground`
- **Brand & Accent:** `--primary`, `--primary-foreground`, `--secondary`, `--secondary-foreground`, `--muted`, `--muted-foreground`, `--accent`, `--accent-foreground`
- **Borders & Inputs:** `--border`, `--input`, `--ring`
- **Semantic Statuses:** `--success`, `--warning`, `--destructive`, `--info` (each with paired `-foreground` tokens)
- **Typography, Layout, Radii, Shadows & Transitions:** `--font-sans`, `--font-mono`, `--spacing-shell-header`, `--spacing-shell-sidebar`, `--radius-sm/md/lg/xl`, `--shadow-sm/md/lg`, `--transition-fast/base`
- **Reduced Motion:** Global `@media (prefers-reduced-motion: reduce)` rule minimizes transitions and animations.

---

## 2. Related Documents
- [Themes (Light / Dark / System)](./THEMES.md)
- [Festive Overlays](./FESTIVE_OVERLAYS.md)
- [Components Inventory](./COMPONENTS.md)
