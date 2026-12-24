'use client';

import * as React from 'react';
import Link from 'next/link';
import type { OrganizationMemberItem } from '@invoicelite/shared';
import { AuthGuard } from '@/components/auth/auth-guard';
import { useAuth } from '@/components/providers/auth-provider';
import { useOrganization } from '@/components/providers/organization-provider';
import { AppShell } from '@/components/shell/app-shell';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { useToast } from '@/components/ui/toast';
import { ApiError, organizationsApi, type RoleWithPermissions } from '@/lib/api-client';
import { publicEnv } from '@/lib/env';

function OrganizationSettingsContent() {
  const { user } = useAuth();
  const { activeOrganization, hasPermission, refreshOrganizations } = useOrganization();
  const { toast } = useToast();

  const [roles, setRoles] = React.useState<RoleWithPermissions[]>([]);
  const [members, setMembers] = React.useState<OrganizationMemberItem[]>([]);
  const [loadingDetails, setLoadingDetails] = React.useState(false);

  // Settings form state
  const [orgName, setOrgName] = React.useState('');
  const [businessName, setBusinessName] = React.useState('');
  const [orgEmail, setOrgEmail] = React.useState('');
  const [savingOrg, setSavingOrg] = React.useState(false);

  // Invite form state
  const [inviteEmail, setInviteEmail] = React.useState('');
  const [inviteRoleId, setInviteRoleId] = React.useState('');
  const [inviting, setInviting] = React.useState(false);

  // Ownership transfer state
  const [transferTargetId, setTransferTargetId] = React.useState('');
  const [transferring, setTransferring] = React.useState(false);

  const canUpdateOrg = hasPermission('organization.update');
  const canReadMembers = hasPermission('user.read');
  const canManageMembers = hasPermission('organization.members.manage');
  const canManageRoles = hasPermission('organization.roles.manage');

  const loadOrganizationDetails = React.useCallback(async () => {
    if (!activeOrganization) return;
    setLoadingDetails(true);
    try {
      const orgId = activeOrganization.organization.id;
      const [fetchedRoles, fetchedMembers] = await Promise.all([
        organizationsApi.listRoles(orgId),
        canReadMembers ? organizationsApi.listMembers(orgId) : Promise.resolve([]),
      ]);
      setRoles(fetchedRoles);
      setMembers(fetchedMembers);
      const defaultStaff = fetchedRoles.find((r) => r.key === 'STAFF') ?? fetchedRoles[0];
      if (defaultStaff) {
        setInviteRoleId((prev) => prev || defaultStaff.id);
      }
    } catch (error) {
      toast({
        title: 'Error loading organization details',
        description: error instanceof ApiError ? error.message : 'Unexpected error',
        variant: 'destructive',
      });
    } finally {
      setLoadingDetails(false);
    }
  }, [activeOrganization, canReadMembers, toast]);

  React.useEffect(() => {
    if (activeOrganization) {
      setOrgName(activeOrganization.organization.name);
      setBusinessName(activeOrganization.organization.businessName ?? '');
      setOrgEmail(activeOrganization.organization.email ?? '');
      void loadOrganizationDetails();
    }
  }, [activeOrganization, loadOrganizationDetails]);

  if (!activeOrganization) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>No Active Organization Selected</CardTitle>
          <CardDescription>
            Select or create an organization on the Dashboard first.
          </CardDescription>
        </CardHeader>
        <CardFooter>
          <Button asChild size="sm">
            <Link href="/dashboard">Go to Dashboard</Link>
          </Button>
        </CardFooter>
      </Card>
    );
  }

  const orgId = activeOrganization.organization.id;
  const assignableRoles = roles.filter((r) => r.key !== 'OWNER');
  const transferCandidates = members.filter(
    (m) => m.status === 'ACTIVE' && m.userId !== user?.id,
  );

  const handleSaveOrg = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingOrg(true);
    try {
      await organizationsApi.update(orgId, {
        name: orgName,
        businessName: businessName || null,
        email: orgEmail || null,
      });
      await refreshOrganizations();
      toast({ title: 'Organization updated', variant: 'success' });
    } catch (error) {
      toast({
        title: 'Update failed',
        description: error instanceof ApiError ? error.message : 'Unable to update organization',
        variant: 'destructive',
      });
    } finally {
      setSavingOrg(false);
    }
  };

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inviteEmail || !inviteRoleId) return;
    setInviting(true);
    try {
      const res = await organizationsApi.inviteMember(orgId, {
        email: inviteEmail,
        roleId: inviteRoleId,
      });
      setInviteEmail('');
      await loadOrganizationDetails();
      toast({
        title: 'Invitation Created',
        description: res.invitationNote,
        variant: 'success',
      });
    } catch (error) {
      toast({
        title: 'Invitation failed',
        description: error instanceof ApiError ? error.message : 'Unable to invite user',
        variant: 'destructive',
      });
    } finally {
      setInviting(false);
    }
  };

  const handleRoleChange = async (membershipId: string, roleId: string) => {
    try {
      await organizationsApi.updateMembership(orgId, membershipId, { roleId });
      await loadOrganizationDetails();
      toast({ title: 'Member role updated', variant: 'success' });
    } catch (error) {
      toast({
        title: 'Role update failed',
        description: error instanceof ApiError ? error.message : 'Action rejected',
        variant: 'destructive',
      });
    }
  };

  const handleToggleSuspend = async (member: OrganizationMemberItem) => {
    const nextStatus = member.status === 'SUSPENDED' ? 'ACTIVE' : 'SUSPENDED';
    try {
      await organizationsApi.updateMembership(orgId, member.id, { status: nextStatus });
      await loadOrganizationDetails();
      toast({
        title: nextStatus === 'SUSPENDED' ? 'Member suspended' : 'Member reactivated',
        variant: 'success',
      });
    } catch (error) {
      toast({
        title: 'Status update failed',
        description: error instanceof ApiError ? error.message : 'Action rejected',
        variant: 'destructive',
      });
    }
  };

  const handleRemoveMember = async (membershipId: string) => {
    try {
      await organizationsApi.removeMembership(orgId, membershipId);
      await loadOrganizationDetails();
      toast({ title: 'Member removed', variant: 'success' });
    } catch (error) {
      toast({
        title: 'Remove failed',
        description: error instanceof ApiError ? error.message : 'Action rejected',
        variant: 'destructive',
      });
    }
  };

  const handleTransferOwnership = async () => {
    if (!transferTargetId) return;
    setTransferring(true);
    try {
      await organizationsApi.transferOwnership(orgId, transferTargetId);
      await refreshOrganizations();
      await loadOrganizationDetails();
      setTransferTargetId('');
      toast({
        title: 'Ownership Transferred',
        description: 'You are now an Admin of this organization.',
        variant: 'success',
      });
    } catch (error) {
      toast({
        title: 'Ownership transfer failed',
        description: error instanceof ApiError ? error.message : 'Action rejected',
        variant: 'destructive',
      });
    } finally {
      setTransferring(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Organization Settings */}
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <CardTitle>Organization Settings</CardTitle>
            <Badge variant="outline">Your Role: {activeOrganization.role.name}</Badge>
          </div>
          <CardDescription>
            {canUpdateOrg
              ? 'Manage your workspace profile and billing contact details.'
              : 'Read-only view (organization.update permission required to edit).'}
          </CardDescription>
        </CardHeader>
        <form onSubmit={handleSaveOrg}>
          <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="settings-name">Organization Name</Label>
              <Input
                id="settings-name"
                value={orgName}
                onChange={(e) => setOrgName(e.target.value)}
                disabled={!canUpdateOrg}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="settings-business">Business Name</Label>
              <Input
                id="settings-business"
                value={businessName}
                onChange={(e) => setBusinessName(e.target.value)}
                disabled={!canUpdateOrg}
              />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="settings-email">Contact Email</Label>
              <Input
                id="settings-email"
                type="email"
                value={orgEmail}
                onChange={(e) => setOrgEmail(e.target.value)}
                disabled={!canUpdateOrg}
              />
            </div>
          </CardContent>
          {canUpdateOrg ? (
            <CardFooter>
              <Button type="submit" disabled={savingOrg}>
                {savingOrg ? 'Saving...' : 'Save Settings'}
              </Button>
            </CardFooter>
          ) : null}
        </form>
      </Card>

      {/* Invite Member */}
      {canManageMembers ? (
        <Card>
          <CardHeader>
            <CardTitle>Invite Team Member</CardTitle>
            <CardDescription>
              Invite an existing registered user by email. Email delivery is not enabled yet.
            </CardDescription>
          </CardHeader>
          <form onSubmit={handleInvite}>
            <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="invite-email">Registered User Email</Label>
                <Input
                  id="invite-email"
                  type="email"
                  placeholder="colleague@example.com"
                  value={inviteEmail}
                  onChange={(e) => setInviteEmail(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="invite-role">Role</Label>
                <Select value={inviteRoleId} onValueChange={setInviteRoleId}>
                  <SelectTrigger id="invite-role">
                    <SelectValue placeholder="Select role" />
                  </SelectTrigger>
                  <SelectContent>
                    {assignableRoles.map((role) => (
                      <SelectItem key={role.id} value={role.id}>
                        {role.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </CardContent>
            <CardFooter>
              <Button type="submit" disabled={inviting || !inviteEmail || !inviteRoleId}>
                {inviting ? 'Inviting...' : 'Send Invitation'}
              </Button>
            </CardFooter>
          </form>
        </Card>
      ) : null}

      {/* Member List */}
      <Card>
        <CardHeader>
          <CardTitle>Organization Members</CardTitle>
          <CardDescription>
            {canReadMembers
              ? 'View members, invitation statuses, and role assignments.'
              : 'You do not have permission (user.read) to view organization members.'}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {!canReadMembers ? (
            <p className="text-sm text-muted-foreground">Access restricted by organization RBAC.</p>
          ) : loadingDetails ? (
            <div className="space-y-2">
              <Skeleton className="h-12 w-full" />
              <Skeleton className="h-12 w-full" />
            </div>
          ) : members.length === 0 ? (
            <p className="text-sm text-muted-foreground">No members found.</p>
          ) : (
            <div className="space-y-3">
              {members.map((member) => {
                const isSelf = member.userId === user?.id;
                const isOwner = member.role.key === 'OWNER';
                return (
                  <div
                    key={member.id}
                    className="flex flex-col gap-3 rounded-md border border-border p-3 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-medium">{member.name}</span>
                        <Badge
                          variant={
                            member.status === 'ACTIVE'
                              ? 'success'
                              : member.status === 'INVITED'
                                ? 'info'
                                : 'warning'
                          }
                        >
                          {member.status}
                        </Badge>
                        {isSelf ? <Badge variant="outline">You</Badge> : null}
                      </div>
                      <p className="text-xs text-muted-foreground">{member.email}</p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {canManageMembers && !isOwner && !isSelf ? (
                        <Select
                          value={member.role.id}
                          onValueChange={(nextRoleId) => void handleRoleChange(member.id, nextRoleId)}
                        >
                          <SelectTrigger className="w-36">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {assignableRoles.map((role) => (
                              <SelectItem key={role.id} value={role.id}>
                                {role.name}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      ) : (
                        <Badge variant="secondary">{member.role.name}</Badge>
                      )}

                      {canManageMembers && !isSelf && member.status !== 'INVITED' ? (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => void handleToggleSuspend(member)}
                        >
                          {member.status === 'SUSPENDED' ? 'Reactivate' : 'Suspend'}
                        </Button>
                      ) : null}

                      {canManageMembers && !isSelf ? (
                        <Button
                          size="sm"
                          variant="destructive"
                          onClick={() => void handleRemoveMember(member.id)}
                        >
                          Remove
                        </Button>
                      ) : null}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Explicit Ownership Transfer */}
      {canManageRoles && transferCandidates.length > 0 ? (
        <Card>
          <CardHeader>
            <CardTitle>Transfer Ownership</CardTitle>
            <CardDescription>
              Explicitly transfer the Owner role to another active member. Your role will become Admin.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-3 sm:flex-row sm:items-end">
            <div className="flex-1 space-y-1.5">
              <Label htmlFor="transfer-member">Target Active Member</Label>
              <Select value={transferTargetId} onValueChange={setTransferTargetId}>
                <SelectTrigger id="transfer-member">
                  <SelectValue placeholder="Select an active member" />
                </SelectTrigger>
                <SelectContent>
                  {transferCandidates.map((m) => (
                    <SelectItem key={m.id} value={m.id}>
                      {m.name} ({m.email})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <Button
              variant="destructive"
              disabled={!transferTargetId || transferring}
              onClick={() => void handleTransferOwnership()}
            >
              {transferring ? 'Transferring...' : 'Transfer Ownership'}
            </Button>
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}

export default function OrganizationSettingsPage() {
  return (
    <AppShell appName={publicEnv.NEXT_PUBLIC_APP_NAME}>
      <AuthGuard>
        <OrganizationSettingsContent />
      </AuthGuard>
    </AppShell>
  );
}
