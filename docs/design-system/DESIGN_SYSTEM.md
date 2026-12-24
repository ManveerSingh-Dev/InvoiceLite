# Design System Overview

**Status:** Planned (Phase 0 – Foundation)

---

## 1. Design Philosophy

InvoiceLite's UI is designed as a **mobile-first, professional SaaS interface** tailored for speed, clarity, and trust in financial workflows.

### Core Principles
- **Mobile-First Responsive:** Layouts, navigation, tables, and forms are designed for small screens first and enhanced for tablet/desktop viewports.
- **Centralized Design Tokens:** Colors, typography, spacing, border radii, shadows, and semantic status tokens are defined in a single token layer (CSS variables + Tailwind CSS theme mapping).
- **Accessibility First:** WCAG AA contrast ratios, visible keyboard focus rings, semantic HTML, ARIA attributes, and `prefers-reduced-motion` support.
- **Consistent Patterns:** Standardized forms, data tables/cards, modals/drawers, buttons, and feedback states (loading skeletons, empty states, inline errors, toast notifications).

---

## 2. Related Documents
- [Themes (Light / Dark / System)](./THEMES.md)
- [Festive Overlays](./FESTIVE_OVERLAYS.md)
- [Components Inventory](./COMPONENTS.md)
