'use client';

import * as React from 'react';
import { FestiveOverlayLayer } from '@/components/overlays/festive-overlay-layer';
import { FestiveOverlayProvider } from '@/components/providers/festive-overlay-provider';
import { ThemeProvider } from '@/components/providers/theme-provider';
import { ToastProvider } from '@/components/ui/toast';
import { TooltipProvider } from '@/components/ui/tooltip';

export function AppProviders({ children }: { children: React.ReactNode }) {
  return (
    <ThemeProvider>
      <FestiveOverlayProvider>
        <TooltipProvider delayDuration={200}>
          <ToastProvider>
            <FestiveOverlayLayer />
            {children}
          </ToastProvider>
        </TooltipProvider>
      </FestiveOverlayProvider>
    </ThemeProvider>
  );
}
