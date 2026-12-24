import type { FestiveOverlay } from '@invoicelite/shared';

export const FESTIVE_STORAGE_KEY = 'invoicelite.festive-overlay';

export interface FestiveOverlayDefinition {
  readonly id: FestiveOverlay;
  readonly label: string;
  readonly description: string;
}

/**
 * Modular registry of festive overlays, strictly decoupled from Light/Dark/System themes.
 */
export const FESTIVE_OVERLAY_REGISTRY: readonly FestiveOverlayDefinition[] = [
  {
    id: 'none',
    label: 'None (Default)',
    description: 'Clean workspace without seasonal accents.',
  },
  {
    id: 'diwali',
    label: 'Diwali Lights',
    description: 'Minimal warm amber corner glow (demo overlay).',
  },
  {
    id: 'holi',
    label: 'Holi Colors',
    description: 'Reserved slot for subtle festive color accents.',
  },
  {
    id: 'christmas',
    label: 'Christmas Winter',
    description: 'Reserved slot for subtle winter accents.',
  },
] as const;

export function isValidFestiveOverlay(value: unknown): value is FestiveOverlay {
  return FESTIVE_OVERLAY_REGISTRY.some((item) => item.id === value);
}
