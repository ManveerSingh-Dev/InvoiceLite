'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AuthGuard } from '@/components/auth/auth-guard';
import { AnalyticsDashboard } from '@/components/dashboard/analytics-dashboard';
import { CreateOrganizationForm } from '@/components/organizations/create-organization-form';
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
import { Skeleton } from '@/components/ui/skeleton';
import { useToast } from '@/components/ui/toast';
import { publicEnv } from '@/lib/env';

function DashboardContent() {
  const { user, logout, logoutAll } = useAuth();
  const {
    organizations,
    invitations,
    activeOrganization,
    isLoading: orgLoading,
    error: orgError,
    selectOrganization,
    hasPermission,
    acceptInvitation,
    rejectInvitation,
  } = useOrganization();
  const router = useRouter();
  const { toast } = useToast();

  if (!user) {
    return null;
  }

  const handleLogout = async () => {
    await logout();
    router.replace('/login');
  };

  const handleLogoutAll = async () => {
    await logoutAll();
    router.replace('/login');
  };

  return (
    <div className="space-y-6">
      {/* Pending Invitations */}
      {invitations.length > 0 ? (
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Pending Organization Invitations</CardTitle>
            <CardDescription>
              Accept or reject invitations before accessing organization workspaces.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {invitations.map((inv) => (
              <div
                key={inv.membershipId}
                className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-border p-3"
              >
                <div>
                  <p className="font-medium">{inv.organization.name}</p>
                  <p className="text-xs text-muted-foreground">
                    Role: {inv.role.name} ({inv.organization.slug})
                  </p>
                </div>
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    onClick={async () => {
                      await acceptInvitation(inv.membershipId);
                      toast({
                        title: 'Invitation Accepted',
                        description: `Joined ${inv.organization.name}.`,
                        variant: 'success',
                      });
                    }}
                  >
                    Accept
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={async () => {
                      await rejectInvitation(inv.membershipId);
                      toast({
                        title: 'Invitation Rejected',
                        variant: 'default',
                      });
                    }}
                  >
                    Reject
                  </Button>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      ) : null}

      {/* Active Organization or Explicit Selection */}
      {orgLoading ? (
        <Card>
          <CardHeader>
            <Skeleton className="h-6 w-48" />
          </CardHeader>
          <CardContent className="space-y-2">
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-2/3" />
          </CardContent>
        </Card>
      ) : orgError ? (
        <Card>
          <CardHeader>
            <CardTitle className="text-destructive">Unable to load organizations</CardTitle>
            <CardDescription>{orgError}</CardDescription>
          </CardHeader>
        </Card>
      ) : activeOrganization ? (
        <>
          {hasPermission('report.read') ? (
            <AnalyticsDashboard
              organizationId={activeOrganization.organization.id}
              timezone={activeOrganization.organization.timezone}
            />
          ) : null}

          <Card>
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <CardTitle className="text-xl">{activeOrganization.organization.name}</CardTitle>
              <div className="flex gap-2">
                <Badge variant="default">{activeOrganization.role.name}</Badge>
                <Badge variant="outline">{activeOrganization.organization.currency}</Badge>
              </div>
            </div>
            <CardDescription>
              Slug: {activeOrganization.organization.slug} · Timezone:{' '}
              {activeOrganization.organization.timezone}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            <p className="text-muted-foreground">
              Active permissions ({activeOrganization.permissions.length}):
            </p>
            <div className="flex flex-wrap gap-1.5">
              {activeOrganization.permissions.slice(0, 8).map((perm) => (
                <Badge key={perm} variant="secondary" className="font-mono text-[11px]">
                  {perm}
                </Badge>
              ))}
              {activeOrganization.permissions.length > 8 ? (
                <Badge variant="outline" className="text-[11px]">
                  +{activeOrganization.permissions.length - 8} more
                </Badge>
              ) : null}
            </div>
          </CardContent>
          <CardFooter className="flex flex-wrap gap-2">
            {hasPermission('organization.read') ? (
              <Button asChild size="sm">
                <Link href="/organizations/settings">Organization Settings &amp; Members</Link>
              </Button>
            ) : null}
            <Button size="sm" variant="outline" onClick={() => selectOrganization(null)}>
              Switch Organization
            </Button>
          </CardFooter>
        </Card>
        </>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {organizations.length > 0 ? (
            <Card>
              <CardHeader>
                <CardTitle>Select an Organization</CardTitle>
                <CardDescription>
                  Choose an active workspace to view settings and team members.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-2">
                {organizations.map((item) => (
                  <button
                    key={item.organization.id}
                    type="button"
                    onClick={() => selectOrganization(item.organization.id)}
                    className="flex w-full items-center justify-between rounded-md border border-border p-3 text-left transition-colors hover:bg-accent cursor-pointer"
                  >
                    <div>
                      <p className="font-medium">{item.organization.name}</p>
                      <p className="text-xs text-muted-foreground">{item.organization.slug}</p>
                    </div>
                    <Badge variant="secondary">{item.role.name}</Badge>
                  </button>
                ))}
              </CardContent>
            </Card>
          ) : null}

          <CreateOrganizationForm />
        </div>
      )}

      {/* Authenticated User Card */}
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <CardTitle className="text-lg">Authenticated User</CardTitle>
            <Badge variant="success">{user.status}</Badge>
          </div>
          <CardDescription>
            {user.name} ({user.email}) — HttpOnly cookie session
          </CardDescription>
        </CardHeader>
        <CardFooter className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" onClick={handleLogout}>
            Sign Out
          </Button>
          <Button variant="destructive" size="sm" onClick={handleLogoutAll}>
            Sign Out All Sessions
          </Button>
        </CardFooter>
      </Card>
    </div>
  );
}

export default function DashboardPage() {
  return (
    <AppShell appName={publicEnv.NEXT_PUBLIC_APP_NAME}>
      <AuthGuard>
        <DashboardContent />
      </AuthGuard>
    </AppShell>
  );
}
