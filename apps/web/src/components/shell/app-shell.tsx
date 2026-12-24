'use client';

import * as React from 'react';
import Link from 'next/link';
import {
  Building2,
  Layers,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  ReceiptText,
  ShieldCheck,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '@/components/providers/auth-provider';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { FestiveOverlaySelector } from '@/components/shell/festive-overlay-selector';
import { OrganizationSwitcher } from '@/components/shell/organization-switcher';
import { ThemeSwitcher } from '@/components/shell/theme-switcher';
import { cn } from '@/lib/utils';

interface NavItem {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  active?: boolean;
}

const PUBLIC_NAV_ITEMS: readonly NavItem[] = [
  { label: 'Workspace', href: '/#workspace', icon: LayoutDashboard, active: true },
  { label: 'Design Tokens', href: '/#tokens', icon: Layers },
  { label: 'System Status', href: '/#status', icon: ShieldCheck },
];

const AUTH_NAV_ITEMS: readonly NavItem[] = [
  { label: 'Dashboard', href: '/dashboard', icon: LayoutDashboard, active: true },
  { label: 'Invoices', href: '/invoices', icon: ReceiptText },
  { label: 'Clients', href: '/clients', icon: Users },
  { label: 'Items', href: '/items', icon: Package },
  { label: 'Organization Settings', href: '/organizations/settings', icon: Building2 },
];

export function AppShell({
  appName,
  children,
}: {
  appName: string;
  children: React.ReactNode;
}) {
  const [mobileMenuOpen, setMobileMenuOpen] = React.useState(false);
  const { user, isLoading, logout } = useAuth();
  const navItems = user ? AUTH_NAV_ITEMS : PUBLIC_NAV_ITEMS;

  return (
    <div className="flex min-h-screen flex-col overflow-x-hidden bg-background text-foreground lg:flex-row">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-md focus:bg-primary focus:px-3 focus:py-2 focus:text-sm focus:font-medium focus:text-primary-foreground"
      >
        Skip to main content
      </a>

      {/* Desktop Sidebar */}
      <aside
        aria-label="Primary navigation"
        className="hidden border-r border-border bg-card lg:flex lg:w-[var(--spacing-shell-sidebar)] lg:shrink-0 lg:flex-col"
      >
        <div className="flex h-[var(--spacing-shell-header)] items-center gap-2.5 border-b border-border px-5">
          <div className="flex h-8 w-8 items-center justify-center rounded-md bg-primary text-primary-foreground">
            <ReceiptText className="h-4 w-4" aria-hidden="true" />
          </div>
          <span className="text-base font-semibold tracking-tight">{appName}</span>
          <Badge variant="secondary" className="ml-auto text-[10px]">
            v0.3
          </Badge>
        </div>

        <nav className="flex-1 space-y-1 p-3">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.label}
                href={item.href}
                className={cn(
                  'flex items-center gap-2.5 rounded-md px-3 py-2 text-sm font-medium transition-colors',
                  item.active
                    ? 'bg-accent text-accent-foreground'
                    : 'text-muted-foreground hover:bg-accent/60 hover:text-foreground',
                )}
              >
                <Icon className="h-4 w-4" aria-hidden="true" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-border p-4 text-xs text-muted-foreground">
          Phase 0.3 — Design System Foundation
        </div>
      </aside>

      {/* Mobile Drawer Navigation */}
      {mobileMenuOpen ? (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Mobile navigation">
          <div
            className="fixed inset-0 bg-black/50"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />
          <aside className="fixed inset-y-0 left-0 flex w-72 max-w-[85vw] flex-col border-r border-border bg-card shadow-lg">
            <div className="flex h-[var(--spacing-shell-header)] items-center justify-between border-b border-border px-4">
              <div className="flex items-center gap-2">
                <div className="flex h-7 w-7 items-center justify-center rounded-md bg-primary text-primary-foreground">
                  <ReceiptText className="h-4 w-4" aria-hidden="true" />
                </div>
                <span className="font-semibold">{appName}</span>
              </div>
              <Button
                variant="ghost"
                size="icon"
                aria-label="Close navigation menu"
                onClick={() => setMobileMenuOpen(false)}
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </Button>
            </div>
            <nav className="flex-1 space-y-1 p-3">
              {navItems.map((item) => {
                const Icon = item.icon;
                return (
                  <Link
                    key={item.label}
                    href={item.href}
                    onClick={() => setMobileMenuOpen(false)}
                    className={cn(
                      'flex items-center gap-2.5 rounded-md px-3 py-2 text-sm font-medium transition-colors',
                      item.active
                        ? 'bg-accent text-accent-foreground'
                        : 'text-muted-foreground hover:bg-accent/60 hover:text-foreground',
                    )}
                  >
                    <Icon className="h-4 w-4" aria-hidden="true" />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </nav>
          </aside>
        </div>
      ) : null}

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-[var(--spacing-shell-header)] items-center justify-between gap-3 border-b border-border bg-card/90 px-4 backdrop-blur-xs sm:px-6">
          <div className="flex items-center gap-2.5">
            <Button
              variant="ghost"
              size="icon"
              className="lg:hidden"
              aria-label="Open navigation menu"
              aria-expanded={mobileMenuOpen}
              onClick={() => setMobileMenuOpen(true)}
            >
              <Menu className="h-5 w-5" aria-hidden="true" />
            </Button>
            <span className="text-sm font-medium text-muted-foreground lg:hidden">{appName}</span>
            <span className="hidden text-sm font-medium text-muted-foreground lg:inline">
              Foundation Workspace
            </span>
          </div>

          <div className="flex items-center gap-2">
            {user ? <OrganizationSwitcher /> : null}
            <FestiveOverlaySelector />
            <ThemeSwitcher />
            {!isLoading && !user ? (
              <Button asChild size="sm" variant="default">
                <Link href="/login">Sign In</Link>
              </Button>
            ) : null}
            {!isLoading && user ? (
              <Button
                size="sm"
                variant="ghost"
                aria-label="Sign out"
                onClick={() => void logout()}
                className="gap-1.5"
              >
                <LogOut className="h-4 w-4" aria-hidden="true" />
                <span className="hidden sm:inline">Sign Out</span>
              </Button>
            ) : null}
          </div>
        </header>

        <main id="main-content" className="flex-1 p-4 sm:p-6 lg:p-8">
          <div className="mx-auto max-w-5xl space-y-6">{children}</div>
        </main>
      </div>
    </div>
  );
}
