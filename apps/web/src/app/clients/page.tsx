'use client';

import * as React from 'react';
import Link from 'next/link';
import type { ClientStatus, ClientSummary } from '@invoicelite/shared';
import { Eye, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { AuthGuard } from '@/components/auth/auth-guard';
import { ClientDetailsDialog } from '@/components/clients/client-details-dialog';
import { ClientForm } from '@/components/clients/client-form';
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
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { useToast } from '@/components/ui/toast';
import { ApiError, clientsApi, type ClientMutationPayload } from '@/lib/api-client';
import { publicEnv } from '@/lib/env';

const PAGE_SIZE = 10;

function ClientsPageContent() {
  const { activeOrganization, hasPermission } = useOrganization();
  const { toast } = useToast();

  const [clients, setClients] = React.useState<ClientSummary[]>([]);
  const [total, setTotal] = React.useState(0);
  const [totalPages, setTotalPages] = React.useState(1);
  const [page, setPage] = React.useState(1);
  const [searchInput, setSearchInput] = React.useState('');
  const [debouncedSearch, setDebouncedSearch] = React.useState('');
  const [statusFilter, setStatusFilter] = React.useState<'ALL' | ClientStatus>('ALL');
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const [createOpen, setCreateOpen] = React.useState(false);
  const [editingClient, setEditingClient] = React.useState<ClientSummary | null>(null);
  const [viewingClient, setViewingClient] = React.useState<ClientSummary | null>(null);
  const [deletingClient, setDeletingClient] = React.useState<ClientSummary | null>(null);
  const [deleting, setDeleting] = React.useState(false);

  const canRead = hasPermission('client.read');
  const canCreate = hasPermission('client.create');
  const canUpdate = hasPermission('client.update');
  const canDelete = hasPermission('client.delete');

  React.useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchInput);
      setPage(1);
    }, 250);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  // Clear stale state whenever active organization changes
  React.useEffect(() => {
    setClients([]);
    setTotal(0);
    setPage(1);
    setError(null);
    setEditingClient(null);
    setViewingClient(null);
    setDeletingClient(null);
  }, [activeOrganization?.organization.id]);

  const fetchClients = React.useCallback(async () => {
    if (!activeOrganization || !canRead) return;
    setLoading(true);
    setError(null);
    try {
      const res = await clientsApi.list(activeOrganization.organization.id, {
        page,
        limit: PAGE_SIZE,
        search: debouncedSearch || undefined,
        status: statusFilter === 'ALL' ? undefined : statusFilter,
      });
      setClients(res.items);
      setTotal(res.meta.total);
      setTotalPages(res.meta.totalPages);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to load clients.');
    } finally {
      setLoading(false);
    }
  }, [activeOrganization, canRead, page, debouncedSearch, statusFilter]);

  React.useEffect(() => {
    void fetchClients();
  }, [fetchClients]);

  if (!activeOrganization) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>No Active Organization Selected</CardTitle>
          <CardDescription>
            Select or create an organization on the Dashboard before managing clients.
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

  if (!canRead) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Clients</CardTitle>
          <CardDescription>
            You do not have permission (`client.read`) to view clients in{' '}
            {activeOrganization.organization.name}.
          </CardDescription>
        </CardHeader>
      </Card>
    );
  }

  const orgId = activeOrganization.organization.id;

  const handleCreate = async (payload: ClientMutationPayload) => {
    await clientsApi.create(orgId, payload);
    setCreateOpen(false);
    toast({ title: 'Client created', variant: 'success' });
    await fetchClients();
  };

  const handleUpdate = async (payload: ClientMutationPayload) => {
    if (!editingClient) return;
    await clientsApi.update(orgId, editingClient.id, payload);
    setEditingClient(null);
    toast({ title: 'Client updated', variant: 'success' });
    await fetchClients();
  };

  const handleConfirmDelete = async () => {
    if (!deletingClient) return;
    setDeleting(true);
    try {
      await clientsApi.remove(orgId, deletingClient.id);
      setDeletingClient(null);
      toast({ title: 'Client deleted', variant: 'success' });
      await fetchClients();
    } catch (err) {
      toast({
        title: 'Delete failed',
        description: err instanceof ApiError ? err.message : 'Unable to delete client',
        variant: 'destructive',
      });
    } finally {
      setDeleting(false);
    }
  };

  const hasFilters = debouncedSearch.trim().length > 0 || statusFilter !== 'ALL';

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Clients</h1>
          <p className="text-sm text-muted-foreground">
            Manage customers and Indian GST billing details for{' '}
            {activeOrganization.organization.name}.
          </p>
        </div>

        {canCreate ? (
          <Button onClick={() => setCreateOpen(true)} className="gap-1.5 self-start sm:self-auto">
            <Plus className="h-4 w-4" aria-hidden="true" />
            Add Client
          </Button>
        ) : null}
      </div>

      {/* Search & Status Filter */}
      <Card>
        <CardContent className="flex flex-col gap-3 pt-5 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <Input
              aria-label="Search clients"
              placeholder="Search by name, email, phone, GSTIN, or city..."
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              className="pl-9"
            />
          </div>
          <div className="w-full sm:w-44">
            <Select
              value={statusFilter}
              onValueChange={(val) => {
                setStatusFilter(val as 'ALL' | ClientStatus);
                setPage(1);
              }}
            >
              <SelectTrigger aria-label="Filter by status">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">All Statuses</SelectItem>
                <SelectItem value="ACTIVE">Active</SelectItem>
                <SelectItem value="INACTIVE">Inactive</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {/* Listing */}
      <Card>
        <CardContent className="pt-5">
          {loading ? (
            <div className="space-y-3" aria-label="Loading clients">
              <Skeleton className="h-12 w-full" />
              <Skeleton className="h-12 w-full" />
              <Skeleton className="h-12 w-full" />
            </div>
          ) : error ? (
            <div role="alert" className="py-8 text-center">
              <p className="font-medium text-destructive">{error}</p>
              <Button variant="outline" size="sm" className="mt-3" onClick={() => void fetchClients()}>
                Retry
              </Button>
            </div>
          ) : clients.length === 0 ? (
            <div className="py-10 text-center">
              <p className="font-medium">
                {hasFilters ? 'No matching clients found' : 'No clients yet'}
              </p>
              <p className="mt-1 text-sm text-muted-foreground">
                {hasFilters
                  ? 'Try adjusting your search query or status filter.'
                  : 'Add your first client to start organizing billing details.'}
              </p>
            </div>
          ) : (
            <>
              {/* Desktop Table */}
              <div className="hidden overflow-x-auto md:block">
                <table className="w-full border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-border text-xs font-medium uppercase tracking-wider text-muted-foreground">
                      <th className="py-3 pr-4">Client</th>
                      <th className="py-3 pr-4">Email</th>
                      <th className="py-3 pr-4">Phone</th>
                      <th className="py-3 pr-4">GSTIN</th>
                      <th className="py-3 pr-4">City</th>
                      <th className="py-3 pr-4">Status</th>
                      <th className="py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {clients.map((client) => (
                      <tr key={client.id} className="hover:bg-muted/40">
                        <td className="py-3 pr-4 font-medium">{client.name}</td>
                        <td className="py-3 pr-4 text-muted-foreground">{client.email ?? '—'}</td>
                        <td className="py-3 pr-4 text-muted-foreground">{client.phone ?? '—'}</td>
                        <td className="py-3 pr-4 font-mono text-xs">{client.gstin ?? '—'}</td>
                        <td className="py-3 pr-4 text-muted-foreground">{client.city ?? '—'}</td>
                        <td className="py-3 pr-4">
                          <Badge variant={client.status === 'ACTIVE' ? 'success' : 'secondary'}>
                            {client.status}
                          </Badge>
                        </td>
                        <td className="py-3 text-right">
                          <div className="inline-flex items-center gap-1">
                            <Button
                              size="icon"
                              variant="ghost"
                              aria-label={`View ${client.name}`}
                              onClick={() => setViewingClient(client)}
                            >
                              <Eye className="h-4 w-4" />
                            </Button>
                            {canUpdate ? (
                              <Button
                                size="icon"
                                variant="ghost"
                                aria-label={`Edit ${client.name}`}
                                onClick={() => setEditingClient(client)}
                              >
                                <Pencil className="h-4 w-4" />
                              </Button>
                            ) : null}
                            {canDelete ? (
                              <Button
                                size="icon"
                                variant="ghost"
                                aria-label={`Delete ${client.name}`}
                                onClick={() => setDeletingClient(client)}
                              >
                                <Trash2 className="h-4 w-4 text-destructive" />
                              </Button>
                            ) : null}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Mobile Card List */}
              <div className="space-y-3 md:hidden">
                {clients.map((client) => (
                  <div
                    key={client.id}
                    className="rounded-md border border-border p-3.5 space-y-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-medium">{client.name}</p>
                        <p className="text-xs text-muted-foreground">
                          {client.email ?? client.phone ?? 'No contact info'}
                        </p>
                      </div>
                      <Badge variant={client.status === 'ACTIVE' ? 'success' : 'secondary'}>
                        {client.status}
                      </Badge>
                    </div>
                    <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
                      <span>GSTIN: {client.gstin ?? 'Unregistered'}</span>
                      <span>City: {client.city ?? '—'}</span>
                    </div>
                    <div className="flex flex-wrap gap-2 pt-1">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => setViewingClient(client)}
                      >
                        View
                      </Button>
                      {canUpdate ? (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => setEditingClient(client)}
                        >
                          Edit
                        </Button>
                      ) : null}
                      {canDelete ? (
                        <Button
                          size="sm"
                          variant="destructive"
                          onClick={() => setDeletingClient(client)}
                        >
                          Delete
                        </Button>
                      ) : null}
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </CardContent>

        {total > 0 ? (
          <CardFooter className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
            <p className="text-xs text-muted-foreground">
              Showing page {page} of {totalPages} ({total} total)
            </p>
            <div className="flex gap-2">
              <Button
                size="sm"
                variant="outline"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                Previous
              </Button>
              <Button
                size="sm"
                variant="outline"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => p + 1)}
              >
                Next
              </Button>
            </div>
          </CardFooter>
        ) : null}
      </Card>

      {/* Create Client Dialog */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="max-h-[85vh] max-w-2xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Add Client</DialogTitle>
            <DialogDescription>
              Create a new customer profile for {activeOrganization.organization.name}.
            </DialogDescription>
          </DialogHeader>
          <ClientForm
            onSubmitPayload={handleCreate}
            onCancel={() => setCreateOpen(false)}
            submitLabel="Create Client"
          />
        </DialogContent>
      </Dialog>

      {/* Edit Client Dialog */}
      <Dialog open={Boolean(editingClient)} onOpenChange={(open) => !open && setEditingClient(null)}>
        <DialogContent className="max-h-[85vh] max-w-2xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Edit Client</DialogTitle>
            <DialogDescription>
              Update customer profile and Indian GST billing details.
            </DialogDescription>
          </DialogHeader>
          {editingClient ? (
            <ClientForm
              key={editingClient.id}
              initialClient={editingClient}
              onSubmitPayload={handleUpdate}
              onCancel={() => setEditingClient(null)}
              submitLabel="Save Changes"
            />
          ) : null}
        </DialogContent>
      </Dialog>

      {/* View Client Details Dialog */}
      <ClientDetailsDialog
        client={viewingClient}
        open={Boolean(viewingClient)}
        onOpenChange={(open) => !open && setViewingClient(null)}
        canUpdate={canUpdate}
        canDelete={canDelete}
        onEdit={(client) => setEditingClient(client)}
        onDelete={(client) => setDeletingClient(client)}
      />

      {/* Delete Confirmation Dialog */}
      <Dialog
        open={Boolean(deletingClient)}
        onOpenChange={(open) => !open && setDeletingClient(null)}
      >
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Delete Client</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete <strong>{deletingClient?.name}</strong>? This action
              cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <div className="flex justify-end gap-2 pt-2">
            <Button
              variant="outline"
              onClick={() => setDeletingClient(null)}
              disabled={deleting}
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={() => void handleConfirmDelete()}
              disabled={deleting}
            >
              {deleting ? 'Deleting...' : 'Delete'}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default function ClientsPage() {
  return (
    <AppShell appName={publicEnv.NEXT_PUBLIC_APP_NAME}>
      <AuthGuard>
        <ClientsPageContent />
      </AuthGuard>
    </AppShell>
  );
}
