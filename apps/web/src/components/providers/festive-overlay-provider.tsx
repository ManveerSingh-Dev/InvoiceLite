'use client';

import * as React from 'react';
import type { FestiveOverlay } from '@invoicelite/shared';
import { FESTIVE_STORAGE_KEY, isValidFestiveOverlay } from '@/lib/festive-overlays';

interface FestiveOverlayContextValue {
  overlay: FestiveOverlay;
  setOverlay: (overlay: FestiveOverlay) => void;
}

const FestiveOverlayContext = React.createContext<FestiveOverlayContextValue | undefined>(
  undefined,
);

export function FestiveOverlayProvider({ children }: { children: React.ReactNode }) {
  const [overlay, setOverlayState] = React.useState<FestiveOverlay>('none');

  React.useEffect(() => {
    const stored = window.localStorage.getItem(FESTIVE_STORAGE_KEY);
    if (isValidFestiveOverlay(stored)) {
      setOverlayState(stored);
    }
  }, []);

  const setOverlay = React.useCallback((next: FestiveOverlay) => {
    setOverlayState(next);
    window.localStorage.setItem(FESTIVE_STORAGE_KEY, next);
  }, []);

  const value = React.useMemo(() => ({ overlay, setOverlay }), [overlay, setOverlay]);

  return (
    <FestiveOverlayContext.Provider value={value}>{children}</FestiveOverlayContext.Provider>
  );
}

export function useFestiveOverlay(): FestiveOverlayContextValue {
  const ctx = React.useContext(FestiveOverlayContext);
  if (!ctx) {
    throw new Error('useFestiveOverlay must be used within a FestiveOverlayProvider');
  }
  return ctx;
}
