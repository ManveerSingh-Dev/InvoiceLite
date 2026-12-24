'use client';

import * as React from 'react';
import Link from 'next/link';
import type { ItemStatus, ItemSummary, ItemType } from '@invoicelite/shared';
import { Eye, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { AuthGuard } from '@/components/auth/auth-guard';
import { ItemDetailsDialog } from '@/components/items/item-details-dialog';
import { ItemForm } from '@/components/items/item-form';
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
import { ApiError, itemsApi, type ItemMutationPayload } from '@/lib/api-client';
import { publicEnv } from '@/lib/env';

const PAGE_SIZE = 10;

function ItemsPageContent() {
  const { activeOrganization, hasPermission } = useOrganization();
  const { toast } = useToast();

  const [items, setItems] = React.useState<ItemSummary[]>([]);
  const [total, setTotal] = React.useState(0);
  const [totalPages, setTotalPages] = React.useState(1);
  const [page, setPage] = React.useState(1);
  const [searchInput, setSearchInput] = React.useState('');
  const [debouncedSearch, setDebouncedSearch] = React.useState('');
  const [typeFilter, setTypeFilter] = React.useState<'ALL' | ItemType>('ALL');
  const [statusFilter, setStatusFilter] = React.useState<'ALL' | ItemStatus>('ALL');
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const [createOpen, setCreateOpen] = React.useState(false);
  const [editingItem, setEditingItem] = React.useState<ItemSummary | null>(null);
  const [viewingItem, setViewingItem] = React.useState<ItemSummary | null>(null);
  const [deletingItem, setDeletingItem] = React.useState<ItemSummary | null>(null);
  const [deleting, setDeleting] = React.useState(false);

  const canRead = hasPermission('item.read');
  const canCreate = hasPermission('item.create');
  const canUpdate = hasPermission('item.update');
  const canDelete = hasPermission('item.delete');

  React.useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchInput);
      setPage(1);
    }, 250);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  React.useEffect(() => {
    setItems([]);
    setTotal(0);
    setPage(1);
    setError(null);
    setEditingItem(null);
    setViewingItem(null);
    setDeletingItem(null);
  }, [activeOrganization?.organization.id]);

  const fetchItems = React.useCallback(async () => {
    if (!activeOrganization || !canRead) return;
    setLoading(true);
    setError(null);
    try {
      const res = await itemsApi.list(activeOrganization.organization.id, {
        page,
        limit: PAGE_SIZE,
        search: debouncedSearch || undefined,
        type: typeFilter === 'ALL' ? undefined : typeFilter,
        status: statusFilter === 'ALL' ? undefined : statusFilter,
      });
      setItems(res.items);
      setTotal(res.meta.total);
      setTotalPages(res.meta.totalPages);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to load catalog items.');
    } finally {
      setLoading(false);
    }
  }, [activeOrganization, canRead, page, debouncedSearch, typeFilter, statusFilter]);

  React.useEffect(() => {
    void fetchItems();
  }, [fetchItems]);

  if (!activeOrganization) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>No Active Organization Selected</CardTitle>
          <CardDescription>
            Select or create an organization on the Dashboard before managing items.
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
          <CardTitle>Items &amp; Services</CardTitle>
          <CardDescription>
            You do not have permission (`item.read`) to view catalog items in{' '}
            {activeOrganization.organization.name}.
          </CardDescription>
        </CardHeader>
      </Card>
    );
  }

  const orgId = activeOrganization.organization.id;
  const currency = activeOrganization.organization.currency;

  const handleCreate = async (payload: ItemMutationPayload) => {
    await itemsApi.create(orgId, payload);
    setCreateOpen(false);
    toast({ title: 'Item created', variant: 'success' });
    await fetchItems();
  };

  const handleUpdate = async (payload: ItemMutationPayload) => {
    if (!editingItem) return;
    await itemsApi.update(orgId, editingItem.id, payload);
    setEditingItem(null);
    toast({ title: 'Item updated', variant: 'success' });
    await fetchItems();
  };

  const handleConfirmDelete = async () => {
    if (!deletingItem) return;
    setDeleting(true);
    try {
      await itemsApi.remove(orgId, deletingItem.id);
      setDeletingItem(null);
      toast({ title: 'Item deleted', variant: 'success' });
      await fetchItems();
    } catch (err) {
      toast({
        title: 'Delete failed',
        description: err instanceof ApiError ? err.message : 'Unable to delete item',
        variant: 'destructive',
      });
    } finally {
      setDeleting(false);
    }
  };

  const hasFilters =
    debouncedSearch.trim().length > 0 || typeFilter !== 'ALL' || statusFilter !== 'ALL';

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Items &amp; Services</h1>
          <p className="text-sm text-muted-foreground">
            Manage products, services, HSN/SAC codes, and GST rates for{' '}
            {activeOrganization.organization.name}.
          </p>
        </div>

        {canCreate ? (
          <Button onClick={() => setCreateOpen(true)} className="gap-1.5 self-start sm:self-auto">
            <Plus className="h-4 w-4" aria-hidden="true" />
            Add Item
          </Button>
        ) : null}
      </div>

      {/* Search & Filters */}
      <Card>
        <CardContent className="flex flex-col gap-3 pt-5 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <Input
              aria-label="Search items"
              placeholder="Search by name, SKU, HSN, or SAC..."
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              className="pl-9"
            />
          </div>
          <div className="w-full sm:w-40">
            <Select
              value={typeFilter}
              onValueChange={(val) => {
                setTypeFilter(val as 'ALL' | ItemType);
                setPage(1);
              }}
            >
              <SelectTrigger aria-label="Filter by type">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">All Types</SelectItem>
                <SelectItem value="PRODUCT">Product</SelectItem>
                <SelectItem value="SERVICE">Service</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="w-full sm:w-40">
            <Select
              value={statusFilter}
              onValueChange={(val) => {
                setStatusFilter(val as 'ALL' | ItemStatus);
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
            <div className="space-y-3" aria-label="Loading items">
              <Skeleton className="h-12 w-full" />
              <Skeleton className="h-12 w-full" />
              <Skeleton className="h-12 w-full" />
            </div>
          ) : error ? (
            <div role="alert" className="py-8 text-center">
              <p className="font-medium text-destructive">{error}</p>
              <Button variant="outline" size="sm" className="mt-3" onClick={() => void fetchItems()}>
                Retry
              </Button>
            </div>
          ) : items.length === 0 ? (
            <div className="py-10 text-center">
              <p className="font-medium">
                {hasFilters ? 'No matching items found' : 'No catalog items yet'}
              </p>
              <p className="mt-1 text-sm text-muted-foreground">
                {hasFilters
                  ? 'Try adjusting your search query or filters.'
                  : 'Add products or services with GST rates and HSN/SAC codes.'}
              </p>
            </div>
          ) : (
            <>
              {/* Desktop Table */}
              <div className="hidden overflow-x-auto md:block">
                <table className="w-full border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-border text-xs font-medium uppercase tracking-wider text-muted-foreground">
                      <th className="py-3 pr-4">Name</th>
                      <th className="py-3 pr-4">Type</th>
                      <th className="py-3 pr-4">SKU</th>
                      <th className="py-3 pr-4">HSN / SAC</th>
                      <th className="py-3 pr-4">Unit Price</th>
                      <th className="py-3 pr-4">GST</th>
                      <th className="py-3 pr-4">Status</th>
                      <th className="py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {items.map((item) => (
                      <tr key={item.id} className="hover:bg-muted/40">
                        <td className="py-3 pr-4 font-medium">{item.name}</td>
                        <td className="py-3 pr-4">
                          <Badge variant="outline">{item.type}</Badge>
                        </td>
                        <td className="py-3 pr-4 font-mono text-xs text-muted-foreground">
                          {item.sku ?? '—'}
                        </td>
                        <td className="py-3 pr-4 font-mono text-xs">
                          {item.type === 'PRODUCT' ? (item.hsnCode ?? '—') : (item.sacCode ?? '—')}
                        </td>
                        <td className="py-3 pr-4 font-mono text-xs">
                          {currency} {item.unitPrice}
                        </td>
                        <td className="py-3 pr-4 text-xs">
                          {item.gstRate}% ({item.taxTreatment})
                        </td>
                        <td className="py-3 pr-4">
                          <Badge variant={item.status === 'ACTIVE' ? 'success' : 'secondary'}>
                            {item.status}
                          </Badge>
                        </td>
                        <td className="py-3 text-right">
                          <div className="inline-flex items-center gap-1">
                            <Button
                              size="icon"
                              variant="ghost"
                              aria-label={`View ${item.name}`}
                              onClick={() => setViewingItem(item)}
                            >
                              <Eye className="h-4 w-4" />
                            </Button>
                            {canUpdate ? (
                              <Button
                                size="icon"
                                variant="ghost"
                                aria-label={`Edit ${item.name}`}
                                onClick={() => setEditingItem(item)}
                              >
                                <Pencil className="h-4 w-4" />
                              </Button>
                            ) : null}
                            {canDelete ? (
                              <Button
                                size="icon"
                                variant="ghost"
                                aria-label={`Delete ${item.name}`}
                                onClick={() => setDeletingItem(item)}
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
                {items.map((item) => (
                  <div key={item.id} className="space-y-2 rounded-md border border-border p-3.5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-medium">{item.name}</p>
                        <p className="font-mono text-xs text-muted-foreground">
                          {currency} {item.unitPrice} · GST {item.gstRate}%
                        </p>
                      </div>
                      <Badge variant={item.status === 'ACTIVE' ? 'success' : 'secondary'}>
                        {item.status}
                      </Badge>
                    </div>
                    <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
                      <span>Type: {item.type}</span>
                      <span>
                        {item.type === 'PRODUCT'
                          ? `HSN: ${item.hsnCode ?? '—'}`
                          : `SAC: ${item.sacCode ?? '—'}`}
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-2 pt-1">
                      <Button size="sm" variant="outline" onClick={() => setViewingItem(item)}>
                        View
                      </Button>
                      {canUpdate ? (
                        <Button size="sm" variant="outline" onClick={() => setEditingItem(item)}>
                          Edit
                        </Button>
                      ) : null}
                      {canDelete ? (
                        <Button
                          size="sm"
                          variant="destructive"
                          onClick={() => setDeletingItem(item)}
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

      {/* Create Item Dialog */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="max-h-[85vh] max-w-2xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Add Item</DialogTitle>
            <DialogDescription>
              Add a product or service to {activeOrganization.organization.name}.
            </DialogDescription>
          </DialogHeader>
          <ItemForm
            currency={currency}
            onSubmitPayload={handleCreate}
            onCancel={() => setCreateOpen(false)}
            submitLabel="Create Item"
          />
        </DialogContent>
      </Dialog>

      {/* Edit Item Dialog */}
      <Dialog open={Boolean(editingItem)} onOpenChange={(open) => !open && setEditingItem(null)}>
        <DialogContent className="max-h-[85vh] max-w-2xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Edit Item</DialogTitle>
            <DialogDescription>
              Update catalog pricing, HSN/SAC classification, and GST settings.
            </DialogDescription>
          </DialogHeader>
          {editingItem ? (
            <ItemForm
              key={editingItem.id}
              currency={currency}
              initialItem={editingItem}
              onSubmitPayload={handleUpdate}
              onCancel={() => setEditingItem(null)}
              submitLabel="Save Changes"
            />
          ) : null}
        </DialogContent>
      </Dialog>

      {/* View Item Details Dialog */}
      <ItemDetailsDialog
        item={viewingItem}
        currency={currency}
        open={Boolean(viewingItem)}
        onOpenChange={(open) => !open && setViewingItem(null)}
        canUpdate={canUpdate}
        canDelete={canDelete}
        onEdit={(item) => setEditingItem(item)}
        onDelete={(item) => setDeletingItem(item)}
      />

      {/* Delete Confirmation Dialog */}
      <Dialog open={Boolean(deletingItem)} onOpenChange={(open) => !open && setDeletingItem(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Delete Item</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete <strong>{deletingItem?.name}</strong>? This action
              cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setDeletingItem(null)} disabled={deleting}>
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

export default function ItemsPage() {
  return (
    <AppShell appName={publicEnv.NEXT_PUBLIC_APP_NAME}>
      <AuthGuard>
        <ItemsPageContent />
      </AuthGuard>
    </AppShell>
  );
}
