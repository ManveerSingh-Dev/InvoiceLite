'use client';

import { Sparkles } from 'lucide-react';
import type { FestiveOverlay } from '@invoicelite/shared';
import { useFestiveOverlay } from '@/components/providers/festive-overlay-provider';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { FESTIVE_OVERLAY_REGISTRY } from '@/lib/festive-overlays';

export function FestiveOverlaySelector() {
  const { overlay, setOverlay } = useFestiveOverlay();
  const activeEntry = FESTIVE_OVERLAY_REGISTRY.find((item) => item.id === overlay);

  return (
    <DropdownMenu>
      <Tooltip>
        <TooltipTrigger asChild>
          <DropdownMenuTrigger asChild>
            <Button
              variant="outline"
              size="sm"
              aria-label={`Festive overlay: ${activeEntry?.label ?? 'None'}`}
              className="gap-1.5"
            >
              <Sparkles className="h-4 w-4" aria-hidden="true" />
              <span className="hidden md:inline">
                {overlay === 'none' ? 'Overlays' : activeEntry?.label}
              </span>
            </Button>
          </DropdownMenuTrigger>
        </TooltipTrigger>
        <TooltipContent>Festive visual overlays (independent of theme)</TooltipContent>
      </Tooltip>

      <DropdownMenuContent align="end" className="w-60">
        <DropdownMenuLabel>Festive Overlays</DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuRadioGroup
          value={overlay}
          onValueChange={(v) => setOverlay(v as FestiveOverlay)}
        >
          {FESTIVE_OVERLAY_REGISTRY.map((item) => (
            <DropdownMenuRadioItem key={item.id} value={item.id}>
              <div className="flex flex-col">
                <span>{item.label}</span>
                <span className="text-[11px] text-muted-foreground">{item.description}</span>
              </div>
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
