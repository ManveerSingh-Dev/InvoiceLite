# UI Components

**Status:** Foundational Primitives Implemented (Phase 0.3 Complete)

---

## 1. Implemented `shadcn/ui` Primitives (`apps/web/src/components/ui/`)

| Component | File | Underlying Primitive / Notes |
| --- | --- | --- |
| **Button** | `button.tsx` | `@radix-ui/react-slot` + `cva` variants (`default`, `destructive`, `outline`, `secondary`, `ghost`, `link`) |
| **Input** | `input.tsx` | Token-styled accessible HTML `<input>` |
| **Label** | `label.tsx` | `@radix-ui/react-label` |
| **Select** | `select.tsx` | `@radix-ui/react-select` |
| **Checkbox** | `checkbox.tsx` | `@radix-ui/react-checkbox` |
| **Dialog** | `dialog.tsx` | `@radix-ui/react-dialog` with backdrop and close button |
| **Dropdown Menu** | `dropdown-menu.tsx` | `@radix-ui/react-dropdown-menu` (including `RadioGroup` / `RadioItem`) |
| **Tooltip** | `tooltip.tsx` | `@radix-ui/react-tooltip` |
| **Card** | `card.tsx` | `Card`, `CardHeader`, `CardTitle`, `CardDescription`, `CardContent`, `CardFooter` |
| **Badge** | `badge.tsx` | `cva` variants including `success`, `warning`, `destructive`, `info` |
| **Skeleton** | `skeleton.tsx` | Loading placeholder primitive |
| **Toast** | `toast.tsx` | `ToastProvider` + `useToast()` with `aria-live="polite"` and semantic variants |

## 2. Application Shell Components (`apps/web/src/components/shell/`)
- `app-shell.tsx`: Mobile-first responsive shell with skip-to-content link, desktop sidebar, mobile drawer navigation, sticky header, and main content region.
- `theme-switcher.tsx`: Light / Dark / System selector.
- `festive-overlay-selector.tsx`: Independent festive overlay selector.
- `design-system-preview.tsx`: Interactive foundation preview card.
