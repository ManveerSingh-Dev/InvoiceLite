# Festive Visual Overlays

**Status:** Architecture & Demo Overlay Implemented (Phase 0.3 Complete)

---

## 1. Architecture

- **Registry (`apps/web/src/lib/festive-overlays.ts`):** `FESTIVE_OVERLAY_REGISTRY` defines `none`, `diwali`, `holi`, and `christmas` independently from `ThemeMode`.
- **State & Persistence:** `FestiveOverlayProvider` (`apps/web/src/components/providers/festive-overlay-provider.tsx`) stores the selected overlay in `localStorage` under `invoicelite.festive-overlay`.
- **Non-Intrusive Layer (`apps/web/src/components/overlays/festive-overlay-layer.tsx`):** `FestiveOverlayLayer` renders inside a fixed `pointer-events-none select-none z-40` container with `aria-hidden="true"` so overlays never block clicks, forms, buttons, or navigation.
- **Minimal Demo Overlay:** `diwali` renders a subtle warm amber corner glow and non-interactive badge; `holi` and `christmas` have modular registry/renderer slots ready for future seasonal styling.
- **Reduced Motion:** Respects the global `@media (prefers-reduced-motion: reduce)` rule in `globals.css`.
