'use client';

import { Building2, ChevronDown } from 'lucide-react';
import { useOrganization } from '@/components/providers/organization-provider';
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

export function OrganizationSwitcher() {
  const { organizations, activeOrganization, selectOrganization, isLoading } = useOrganization();

  if (isLoading || organizations.length === 0) {
    return null;
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="outline"
          size="sm"
          aria-label="Switch active organization"
          className="max-w-[8.5rem] gap-1.5 sm:max-w-[12rem]"
        >
          <Building2 className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span className="truncate">
            {activeOrganization ? activeOrganization.organization.name : 'Select Organization'}
          </span>
          <ChevronDown className="h-3.5 w-3.5 shrink-0 opacity-60" aria-hidden="true" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-60">
        <DropdownMenuLabel>Organizations</DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuRadioGroup
          value={activeOrganization?.organization.id ?? ''}
          onValueChange={(value) => selectOrganization(value)}
        >
          {organizations.map((item) => (
            <DropdownMenuRadioItem key={item.organization.id} value={item.organization.id}>
              <div className="flex flex-col">
                <span className="font-medium">{item.organization.name}</span>
                <span className="text-[11px] text-muted-foreground">{item.role.name}</span>
              </div>
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
