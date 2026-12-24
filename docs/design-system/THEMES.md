# Themes (Light, Dark, System)

**Status:** Planned (Phase 0 – Foundation)

---

## 1. Supported Modes

InvoiceLite must support three base theme modes:
1. **Light**
2. **Dark**
3. **System** (automatically tracks `prefers-color-scheme`)

---

## 2. Architecture Rules

- **Token-Driven:** All surface, text, border, primary, accent, and semantic status colors (`success`, `warning`, `destructive`, `info`) must be mapped via CSS custom properties.
- **No Flash of Incorrect Theme:** Theme resolution should avoid hydration mismatch or FOUC on initial page load.
- **Strict Separation from Festive Overlays:** Base themes control core readability and contrast. Festive overlays must **never** break or override base theme accessibility or be coupled to Light/Dark/System state.
