'use client';

import * as React from 'react';
import type {
  OrganizationMembershipContext,
  PendingInvitationItem,
} from '@invoicelite/shared';
import { useAuth } from '@/components/providers/auth-provider';
import { organizationsApi } from '@/lib/api-client';

interface OrganizationContextValue {
  organizations: OrganizationMembershipContext[];
  invitations: PendingInvitationItem[];
  activeOrganization: OrganizationMembershipContext | null;
  isLoading: boolean;
  error: string | null;
  selectOrganization: (organizationId: string | null) => void;
  hasPermission: (permission: string) => boolean;
  refreshOrganizations: () => Promise<void>;
  createOrganization: (payload: {
    name: string;
    slug?: string;
    businessName?: string;
    email?: string;
    phone?: string;
  }) => Promise<OrganizationMembershipContext>;
  acceptInvitation: (membershipId: string) => Promise<void>;
  rejectInvitation: (membershipId: string) => Promise<void>;
}

const OrganizationContext = React.createContext<OrganizationContextValue | undefined>(undefined);

export function OrganizationProvider({ children }: { children: React.ReactNode }) {
  const { user, isLoading: authLoading } = useAuth();
  const [organizations, setOrganizations] = React.useState<OrganizationMembershipContext[]>([]);
  const [invitations, setInvitations] = React.useState<PendingInvitationItem[]>([]);
  const [activeOrgId, setActiveOrgId] = React.useState<string | null>(null);
  const [isLoading, setIsLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const refreshOrganizations = React.useCallback(async () => {
    if (!user) {
      setOrganizations([]);
      setInvitations([]);
      setActiveOrgId(null);
      return;
    }

    setIsLoading(true);
    setError(null);
    try {
      const [orgs, pending] = await Promise.all([
        organizationsApi.list(),
        organizationsApi.listInvitations(),
      ]);
      setOrganizations(orgs);
      setInvitations(pending);
      setActiveOrgId((prev) => (prev && orgs.some((o) => o.organization.id === prev) ? prev : null));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load organizations');
    } finally {
      setIsLoading(false);
    }
  }, [user]);

  React.useEffect(() => {
    if (!authLoading) {
      void refreshOrganizations();
    }
  }, [authLoading, refreshOrganizations]);

  const activeOrganization = React.useMemo(
    () => organizations.find((item) => item.organization.id === activeOrgId) ?? null,
    [organizations, activeOrgId],
  );

  const selectOrganization = React.useCallback((organizationId: string | null) => {
    setActiveOrgId(organizationId);
  }, []);

  const hasPermission = React.useCallback(
    (permission: string) => {
      if (!activeOrganization) {
        return false;
      }
      return activeOrganization.permissions.includes(permission);
    },
    [activeOrganization],
  );

  const createOrganization = React.useCallback(
    async (payload: {
      name: string;
      slug?: string;
      businessName?: string;
      email?: string;
      phone?: string;
    }) => {
      const created = await organizationsApi.create(payload);
      await refreshOrganizations();
      setActiveOrgId(created.organization.id);
      return created;
    },
    [refreshOrganizations],
  );

  const acceptInvitation = React.useCallback(
    async (membershipId: string) => {
      const accepted = await organizationsApi.acceptInvitation(membershipId);
      await refreshOrganizations();
      setActiveOrgId(accepted.organization.id);
    },
    [refreshOrganizations],
  );

  const rejectInvitation = React.useCallback(
    async (membershipId: string) => {
      await organizationsApi.rejectInvitation(membershipId);
      await refreshOrganizations();
    },
    [refreshOrganizations],
  );

  const value = React.useMemo(
    () => ({
      organizations,
      invitations,
      activeOrganization,
      isLoading,
      error,
      selectOrganization,
      hasPermission,
      refreshOrganizations,
      createOrganization,
      acceptInvitation,
      rejectInvitation,
    }),
    [
      organizations,
      invitations,
      activeOrganization,
      isLoading,
      error,
      selectOrganization,
      hasPermission,
      refreshOrganizations,
      createOrganization,
      acceptInvitation,
      rejectInvitation,
    ],
  );

  return <OrganizationContext.Provider value={value}>{children}</OrganizationContext.Provider>;
}

export function useOrganization(): OrganizationContextValue {
  const ctx = React.useContext(OrganizationContext);
  if (!ctx) {
    throw new Error('useOrganization must be used within an OrganizationProvider');
  }
  return ctx;
}
