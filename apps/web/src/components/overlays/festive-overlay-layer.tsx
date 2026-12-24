'use client';

import * as React from 'react';
import type { FestiveOverlay } from '@invoicelite/shared';
import { useFestiveOverlay } from '@/components/providers/festive-overlay-provider';

function DiwaliDemoOverlay() {
  return (
    <>
      <div
        className="absolute -top-16 -right-16 h-48 w-48 rounded-full opacity-25 blur-3xl"
        style={{ background: 'radial-gradient(circle, #f59e0b 0%, transparent 70%)' }}
      />
      <div className="absolute top-3 right-4 flex items-center gap-1.5 rounded-full border border-amber-500/30 bg-amber-500/10 px-2.5 py-0.5 text-[11px] font-medium text-amber-700 dark:text-amber-300">
        <span aria-hidden="true">✦</span>
        <span>Diwali Overlay Active</span>
      </div>
    </>
  );
}

function SubtleCornerBadge({ label }: { label: string }) {
  return (
    <div className="absolute top-3 right-4 rounded-full border border-border bg-card/85 px-2.5 py-0.5 text-[11px] font-medium text-muted-foreground shadow-sm backdrop-blur-xs">
      {label}
    </div>
  );
}

const OVERLAY_RENDERERS: Record<FestiveOverlay, (() => React.ReactNode) | null> = {
  none: null,
  diwali: () => <DiwaliDemoOverlay />,
  holi: () => <SubtleCornerBadge label="Holi Overlay (Preview Slot)" />,
  christmas: () => <SubtleCornerBadge label="Christmas Overlay (Preview Slot)" />,
};

/**
 * Non-interactive visual layer that renders active seasonal accents
 * without blocking pointer events, keyboard focus, or content readability.
 */
export function FestiveOverlayLayer() {
  const { overlay } = useFestiveOverlay();
  const renderOverlay = OVERLAY_RENDERERS[overlay];

  if (!renderOverlay) {
    return null;
  }

  return (
    <div
      aria-hidden="true"
      data-festive-overlay={overlay}
      className="pointer-events-none fixed inset-0 z-40 overflow-hidden select-none"
    >
      {renderOverlay()}
    </div>
  );
}
