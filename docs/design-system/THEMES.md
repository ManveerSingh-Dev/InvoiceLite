# Themes (Light, Dark, System)

**Status:** Implemented (Phase 0.3 Complete)

---

## 1. Supported Modes

- `light`
- `dark`
- `system` (follows `prefers-color-scheme`)

---

## 2. Implementation Details

- **No-FOUC Pre-Paint Script:** `THEME_INIT_SCRIPT` in `apps/web/src/lib/theme.ts` is injected into `<head>` in `apps/web/src/app/layout.tsx` (`<html suppressHydrationWarning>`) to apply `.dark` and `color-scheme` synchronously before first paint.
- **Provider & Persistence:** `ThemeProvider` (`apps/web/src/components/providers/theme-provider.tsx`) persists manual selections in `localStorage` under `invoicelite.theme` and listens to `matchMedia('(prefers-color-scheme: dark)')` changes when in `system` mode.
- **UI Control:** `ThemeSwitcher` (`apps/web/src/components/shell/theme-switcher.tsx`) provides an accessible dropdown menu with keyboard navigation and tooltip.
- **Unit Tests:** `isValidThemeMode` and `resolveTheme` are verified in `apps/web/src/lib/__tests__/theme.spec.ts`.
