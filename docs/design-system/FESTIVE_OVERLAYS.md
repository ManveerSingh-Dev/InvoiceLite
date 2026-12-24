# Festive Visual Overlays

**Status:** Planned

---

## 1. Purpose

InvoiceLite supports optional **festive visual overlays** (e.g., **Diwali**, **Holi**, **Christmas**, etc.) to create a warm, culturally relevant experience without compromising SaaS professionalism.

---

## 2. Architectural Requirements

- **Independent from Base Themes:** Festive overlays are an **orthogonal layer** to Light/Dark/System themes. Any festive overlay must work cleanly in both Light and Dark modes.
- **User-Controllable:** Users/organizations must be able to enable, disable, or opt out of festive overlays easily.
- **Non-Intrusive:** Overlays must never obscure invoice numbers, monetary amounts, form inputs, or action buttons.
- **Reduced Motion Compliance:** Any subtle festive animations (e.g., particles, lights, confetti) must respect `@media (prefers-reduced-motion: reduce)` and disable motion automatically.
- **Zero Financial/PDF Impact:** Festive UI overlays apply only to the web application chrome/decorations — official invoice PDFs remain clean and formal.
