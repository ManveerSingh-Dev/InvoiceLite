'use client';

import * as React from 'react';
import { FestiveOverlayLayer } from '@/components/overlays/festive-overlay-layer';
import { AuthProvider } from '@/components/providers/auth-provider';
import { FestiveOverlayProvider } from '@/components/providers/festive-overlay-provider';
import { OrganizationProvider } from '@/components/providers/organization-provider';
import { ThemeProvider } from '@/components/providers/theme-provider';
import { ToastProvider } from '@/components/ui/toast';
import { TooltipProvider } from '@/components/ui/tooltip';

export function AppProviders({ children }: { children: React.ReactNode }) {
  return (
    <ThemeProvider>
      <FestiveOverlayProvider>
        <TooltipProvider delayDuration={200}>
          <ToastProvider>
            <AuthProvider>
              <OrganizationProvider>
                <FestiveOverlayLayer />
                {children}
              </OrganizationProvider>
            </AuthProvider>
          </ToastProvider>
        </TooltipProvider>
      </FestiveOverlayProvider>
    </ThemeProvider>
  );
}
