'use client';

import * as React from 'react';
import Link from 'next/link';
import type {
  ClientSummary,
  InvoiceLifecycleStatus,
  InvoiceSummary,
  ItemSummary,
} from '@invoicelite/shared';
import { CheckCircle2, Eye, Pencil, Plus, Search, Trash2, XCircle } from 'lucide-react';
import { AuthGuard } from '@/components/auth/auth-guard';
import { InvoiceBuilder } from '@/components/invoices/invoice-builder';
import { InvoiceDetailsDialog } from '@/components/invoices/invoice-details-dialog';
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
import {
  ApiError,
  clientsApi,
  invoicesApi,
  itemsApi,
  type InvoiceMutationPayload,
} from '@/lib/api-client';
import { publicEnv } from '@/lib/env';

const PAGE_SIZE = 10;

function InvoicesPageContent() {
  const { activeOrganization, hasPermission } = useOrganization();
  const { toast } = useToast();

  const [invoices, setInvoices] = React.useState<InvoiceSummary[]>([]);
  const [clients, setClients] = React.useState<ClientSummary[]>([]);
  const [catalogItems, setCatalogItems] = React.useState<ItemSummary[]>([]);
  const [total, setTotal] = React.useState(0);
  const [totalPages, setTotalPages] = React.useState(1);
  const [page, setPage] = React.useState(1);
  const [searchInput, setSearchInput] = React.useState('');
  const [debouncedSearch, setDebouncedSearch] = React.useState('');
  const [statusFilter, setStatusFilter] = React.useState<'ALL' | InvoiceLifecycleStatus>('ALL');
  const [clientFilter, setClientFilter] = React.useState<string>('ALL');
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const [createOpen, setCreateOpen] = React.useState(false);
  const [editingInvoice, setEditingInvoice] = React.useState<InvoiceSummary | null>(null);
  const [viewingInvoice, setViewingInvoice] = React.useState<InvoiceSummary | null>(null);
  const [finalizingInvoice, setFinalizingInvoice] = React.useState<InvoiceSummary | null>(null);
  const [cancellingInvoice, setCancellingInvoice] = React.useState<InvoiceSummary | null>(null);
  const [cancelReason, setCancelReason] = React.useState('');
  const [deletingInvoice, setDeletingInvoice] = React.useState<InvoiceSummary | null>(null);
  const [actionLoading, setActionLoading] = React.useState(false);

  const canRead = hasPermission('invoice.read');
  const canCreate = hasPermission('invoice.create');
  const canUpdate = hasPermission('invoice.update');
  const canSend = hasPermission('invoice.send');
  const canDelete = hasPermission('invoice.delete');
  const canReadPayments = hasPermission('payment.read');
  const canRecordPayments = hasPermission('payment.record');
  const canVoidPayments = hasPermission('payment.void');

  React.useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchInput);
      setPage(1);
    }, 250);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  React.useEffect(() => {
    setInvoices([]);
    setClients([]);
    setCatalogItems([]);
    setTotal(0);
    setPage(1);
    setError(null);
    setEditingInvoice(null);
    setViewingInvoice(null);
  }, [activeOrganization?.organization.id]);

  const fetchInvoices = React.useCallback(async () => {
    if (!activeOrganization || !canRead) return;
    setLoading(true);
    setError(null);
    try {
      const orgId = activeOrganization.organization.id;
      const [invRes, clientRes, itemRes] = await Promise.all([
        invoicesApi.list(orgId, {
          page,
          limit: PAGE_SIZE,
          search: debouncedSearch || undefined,
          status: statusFilter === 'ALL' ? undefined : statusFilter,
          clientId: clientFilter === 'ALL' ? undefined : clientFilter,
        }),
        hasPermission('client.read')
          ? clientsApi.list(orgId, { page: 1, limit: 100, status: 'ACTIVE' })
          : Promise.resolve({ items: [], meta: { total: 0, page: 1, limit: 100, totalPages: 1 } }),
        hasPermission('item.read')
          ? itemsApi.list(orgId, { page: 1, limit: 100, status: 'ACTIVE' })
          : Promise.resolve({ items: [], meta: { total: 0, page: 1, limit: 100, totalPages: 1 } }),
      ]);
      setInvoices(invRes.items);
      setTotal(invRes.meta.total);
      setTotalPages(invRes.meta.totalPages);
      setClients(clientRes.items);
      setCatalogItems(itemRes.items);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to load invoices.');
    } finally {
      setLoading(false);
    }
  }, [activeOrganization, canRead, hasPermission, page, debouncedSearch, statusFilter, clientFilter]);

  React.useEffect(() => {
    void fetchInvoices();
  }, [fetchInvoices]);

  if (!activeOrganization) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>No Active Organization Selected</CardTitle>
          <CardDescription>
            Select or create an organization on the Dashboard before managing invoices.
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
          <CardTitle>Invoices</CardTitle>
          <CardDescription>
            You do not have permission (`invoice.read`) to view invoices in{' '}
            {activeOrganization.organization.name}.
          </CardDescription>
        </CardHeader>
      </Card>
    );
  }

  const orgId = activeOrganization.organization.id;
  const currency = activeOrganization.organization.currency;

  const handleCreate = async (payload: InvoiceMutationPayload) => {
    await invoicesApi.create(orgId, payload);
    setCreateOpen(false);
    toast({ title: 'Draft invoice created', variant: 'success' });
    await fetchInvoices();
  };

  const handleUpdate = async (payload: InvoiceMutationPayload) => {
    if (!editingInvoice) return;
    await invoicesApi.update(orgId, editingInvoice.id, payload);
    setEditingInvoice(null);
    toast({ title: 'Draft invoice updated', variant: 'success' });
    await fetchInvoices();
  };

  const handleFinalize = async () => {
    if (!finalizingInvoice) return;
    setActionLoading(true);
    try {
      const issued = await invoicesApi.finalize(orgId, finalizingInvoice.id);
      setFinalizingInvoice(null);
      toast({
        title: 'Invoice Finalized',
        description: `Assigned number ${issued.invoiceNumber ?? ''}`,
        variant: 'success',
      });
      await fetchInvoices();
    } catch (err) {
      toast({
        title: 'Finalization failed',
        description: err instanceof ApiError ? err.message : 'Unable to finalize invoice',
        variant: 'destructive',
      });
    } finally {
      setActionLoading(false);
    }
  };

  const handleCancel = async () => {
    if (!cancellingInvoice || cancelReason.trim().length < 3) return;
    setActionLoading(true);
    try {
      await invoicesApi.cancel(orgId, cancellingInvoice.id, cancelReason.trim());
      setCancellingInvoice(null);
      setCancelReason('');
      toast({ title: 'Invoice cancelled', variant: 'success' });
      await fetchInvoices();
    } catch (err) {
      toast({
        title: 'Cancellation failed',
        description: err instanceof ApiError ? err.message : 'Unable to cancel invoice',
        variant: 'destructive',
      });
    } finally {
      setActionLoading(false);
    }
  };

  const handleDelete = async () => {
    if (!deletingInvoice) return;
    setActionLoading(true);
    try {
      await invoicesApi.remove(orgId, deletingInvoice.id);
      setDeletingInvoice(null);
      toast({ title: 'Draft deleted', variant: 'success' });
      await fetchInvoices();
    } catch (err) {
      toast({
        title: 'Delete failed',
        description: err instanceof ApiError ? err.message : 'Unable to delete draft',
        variant: 'destructive',
      });
    } finally {
      setActionLoading(false);
    }
  };

  const hasFilters =
    debouncedSearch.trim().length > 0 || statusFilter !== 'ALL' || clientFilter !== 'ALL';

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Invoices</h1>
          <p className="text-sm text-muted-foreground">
            Create GST-compliant invoices with immutable snapshots for{' '}
            {activeOrganization.organization.name}.
          </p>
        </div>

        {canCreate ? (
          <Button onClick={() => setCreateOpen(true)} className="gap-1.5 self-start sm:self-auto">
            <Plus className="h-4 w-4" aria-hidden="true" />
            New Invoice
          </Button>
        ) : null}
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="flex flex-col gap-3 pt-5 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <Input
              aria-label="Search invoices"
              placeholder="Search by invoice number or client..."
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              className="pl-9"
            />
          </div>
          <div className="w-full sm:w-40">
            <Select
              value={statusFilter}
              onValueChange={(val) => {
                setStatusFilter(val as 'ALL' | InvoiceLifecycleStatus);
                setPage(1);
              }}
            >
              <SelectTrigger aria-label="Filter by status">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">All Statuses</SelectItem>
                <SelectItem value="DRAFT">Draft</SelectItem>
                <SelectItem value="ISSUED">Issued</SelectItem>
                <SelectItem value="CANCELLED">Cancelled</SelectItem>
              </SelectContent>
            </Select>
          </div>
          {clients.length > 0 ? (
            <div className="w-full sm:w-48">
              <Select
                value={clientFilter}
                onValueChange={(val) => {
                  setClientFilter(val);
                  setPage(1);
                }}
              >
                <SelectTrigger aria-label="Filter by client">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">All Clients</SelectItem>
                  {clients.map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          ) : null}
        </CardContent>
      </Card>

      {/* Listing */}
      <Card>
        <CardContent className="pt-5">
          {loading ? (
            <div className="space-y-3" aria-label="Loading invoices">
              <Skeleton className="h-12 w-full" />
              <Skeleton className="h-12 w-full" />
            </div>
          ) : error ? (
            <div role="alert" className="py-8 text-center">
              <p className="font-medium text-destructive">{error}</p>
              <Button
                variant="outline"
                size="sm"
                className="mt-3"
                onClick={() => void fetchInvoices()}
              >
                Retry
              </Button>
            </div>
          ) : invoices.length === 0 ? (
            <div className="py-10 text-center">
              <p className="font-medium">
                {hasFilters ? 'No matching invoices found' : 'No invoices yet'}
              </p>
              <p className="mt-1 text-sm text-muted-foreground">
                {hasFilters
                  ? 'Try adjusting your search or status filter.'
                  : 'Create a draft invoice to calculate Indian GST and issue sequentially.'}
              </p>
            </div>
          ) : (
            <>
              <div className="hidden overflow-x-auto md:block">
                <table className="w-full border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-border text-xs font-medium uppercase tracking-wider text-muted-foreground">
                      <th className="py-3 pr-4">Invoice #</th>
                      <th className="py-3 pr-4">Client</th>
                      <th className="py-3 pr-4">Date</th>
                      <th className="py-3 pr-4">Due</th>
                      <th className="py-3 pr-4">Grand Total</th>
                      <th className="py-3 pr-4">Paid / Due</th>
                      <th className="py-3 pr-4">Status</th>
                      <th className="py-3 pr-4">Payment</th>
                      <th className="py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {invoices.map((inv) => (
                      <tr key={inv.id} className="hover:bg-muted/40">
                        <td className="py-3 pr-4 font-mono text-xs font-medium">
                          {inv.invoiceNumber ?? 'DRAFT'}
                        </td>
                        <td className="py-3 pr-4">{inv.clientNameSnapshot}</td>
                        <td className="py-3 pr-4 text-xs text-muted-foreground">
                          {inv.invoiceDate}
                        </td>
                        <td className="py-3 pr-4 text-xs text-muted-foreground">
                          {inv.dueDate ?? '—'}
                        </td>
                        <td className="py-3 pr-4 font-mono text-xs font-medium">
                          {inv.currency} {inv.grandTotal}
                        </td>
                        <td className="py-3 pr-4 font-mono text-xs text-muted-foreground">
                          {inv.status === 'DRAFT'
                            ? '—'
                            : `${inv.paidAmount} / ${inv.outstandingBalance}`}
                        </td>
                        <td className="py-3 pr-4">
                          <Badge
                            variant={
                              inv.status === 'ISSUED'
                                ? 'success'
                                : inv.status === 'CANCELLED'
                                  ? 'destructive'
                                  : 'secondary'
                            }
                          >
                            {inv.status}
                          </Badge>
                        </td>
                        <td className="py-3 pr-4">
                          {inv.status === 'DRAFT' ? (
                            <span className="text-xs text-muted-foreground">—</span>
                          ) : (
                            <Badge
                              variant={
                                inv.paymentStatus === 'PAID'
                                  ? 'success'
                                  : inv.paymentStatus === 'PARTIALLY_PAID'
                                    ? 'warning'
                                    : 'secondary'
                              }
                            >
                              {inv.paymentStatus.replace('_', ' ')}
                            </Badge>
                          )}
                        </td>
                        <td className="py-3 text-right">
                          <div className="inline-flex items-center gap-1">
                            <Button
                              size="icon"
                              variant="ghost"
                              aria-label={`View ${inv.invoiceNumber ?? 'Draft'}`}
                              onClick={() => setViewingInvoice(inv)}
                            >
                              <Eye className="h-4 w-4" />
                            </Button>
                            {inv.status === 'DRAFT' && canUpdate ? (
                              <Button
                                size="icon"
                                variant="ghost"
                                aria-label="Edit Draft"
                                onClick={() => setEditingInvoice(inv)}
                              >
                                <Pencil className="h-4 w-4" />
                              </Button>
                            ) : null}
                            {inv.status === 'DRAFT' && canSend ? (
                              <Button
                                size="icon"
                                variant="ghost"
                                aria-label="Finalize Invoice"
                                onClick={() => setFinalizingInvoice(inv)}
                              >
                                <CheckCircle2 className="h-4 w-4 text-success" />
                              </Button>
                            ) : null}
                            {inv.status === 'DRAFT' && canDelete ? (
                              <Button
                                size="icon"
                                variant="ghost"
                                aria-label="Delete Draft"
                                onClick={() => setDeletingInvoice(inv)}
                              >
                                <Trash2 className="h-4 w-4 text-destructive" />
                              </Button>
                            ) : null}
                            {inv.status === 'ISSUED' && canUpdate ? (
                              <Button
                                size="icon"
                                variant="ghost"
                                aria-label="Cancel Invoice"
                                onClick={() => setCancellingInvoice(inv)}
                              >
                                <XCircle className="h-4 w-4 text-destructive" />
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
                {invoices.map((inv) => (
                  <div key={inv.id} className="space-y-2 rounded-md border border-border p-3.5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-mono text-sm font-medium">
                          {inv.invoiceNumber ?? 'DRAFT'}
                        </p>
                        <p className="text-xs text-muted-foreground">{inv.clientNameSnapshot}</p>
                      </div>
                      <Badge
                        variant={
                          inv.status === 'ISSUED'
                            ? 'success'
                            : inv.status === 'CANCELLED'
                              ? 'destructive'
                              : 'secondary'
                        }
                      >
                        {inv.status}
                      </Badge>
                    </div>
                    <div className="flex justify-between text-xs">
                      <span className="text-muted-foreground">{inv.invoiceDate}</span>
                      <span className="font-mono font-medium">
                        {inv.currency} {inv.grandTotal}
                      </span>
                    </div>
                    {inv.status !== 'DRAFT' ? (
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-mono text-muted-foreground">
                          Paid {inv.paidAmount} · Due {inv.outstandingBalance}
                        </span>
                        <Badge
                          variant={
                            inv.paymentStatus === 'PAID'
                              ? 'success'
                              : inv.paymentStatus === 'PARTIALLY_PAID'
                                ? 'warning'
                                : 'secondary'
                          }
                        >
                          {inv.paymentStatus.replace('_', ' ')}
                        </Badge>
                      </div>
                    ) : null}
                    <div className="flex flex-wrap gap-2 pt-1">
                      <Button size="sm" variant="outline" onClick={() => setViewingInvoice(inv)}>
                        View
                      </Button>
                      {inv.status === 'DRAFT' && canUpdate ? (
                        <Button size="sm" variant="outline" onClick={() => setEditingInvoice(inv)}>
                          Edit
                        </Button>
                      ) : null}
                      {inv.status === 'DRAFT' && canSend ? (
                        <Button size="sm" onClick={() => setFinalizingInvoice(inv)}>
                          Finalize
                        </Button>
                      ) : null}
                      {inv.status === 'ISSUED' && canUpdate ? (
                        <Button
                          size="sm"
                          variant="destructive"
                          onClick={() => setCancellingInvoice(inv)}
                        >
                          Cancel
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

      {/* Create Draft Dialog */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="max-h-[90vh] max-w-3xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>New Draft Invoice</DialogTitle>
            <DialogDescription>
              Build an invoice with backend-authoritative Indian GST calculations.
            </DialogDescription>
          </DialogHeader>
          <InvoiceBuilder
            organizationId={orgId}
            currency={currency}
            defaultSupplierState={activeOrganization.organization.stateCode}
            clients={clients}
            catalogItems={catalogItems}
            onSubmitPayload={handleCreate}
            onCancel={() => setCreateOpen(false)}
            submitLabel="Save Draft"
          />
        </DialogContent>
      </Dialog>

      {/* Edit Draft Dialog */}
      <Dialog
        open={Boolean(editingInvoice)}
        onOpenChange={(open) => !open && setEditingInvoice(null)}
      >
        <DialogContent className="max-h-[90vh] max-w-3xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Edit Draft Invoice</DialogTitle>
            <DialogDescription>
              Update line items or GST details before finalizing.
            </DialogDescription>
          </DialogHeader>
          {editingInvoice ? (
            <InvoiceBuilder
              key={editingInvoice.id}
              organizationId={orgId}
              currency={currency}
              defaultSupplierState={activeOrganization.organization.stateCode}
              clients={clients}
              catalogItems={catalogItems}
              initialInvoice={editingInvoice}
              onSubmitPayload={handleUpdate}
              onCancel={() => setEditingInvoice(null)}
              submitLabel="Update Draft"
            />
          ) : null}
        </DialogContent>
      </Dialog>

      {/* Details Dialog */}
      <InvoiceDetailsDialog
        invoice={viewingInvoice}
        open={Boolean(viewingInvoice)}
        onOpenChange={(open) => !open && setViewingInvoice(null)}
        canUpdate={canUpdate}
        canSend={canSend}
        canDelete={canDelete}
        canReadPayments={canReadPayments}
        canRecordPayments={canRecordPayments}
        canVoidPayments={canVoidPayments}
        onEditDraft={(inv) => setEditingInvoice(inv)}
        onRequestFinalize={(inv) => setFinalizingInvoice(inv)}
        onRequestCancel={(inv) => setCancellingInvoice(inv)}
        onRequestDelete={(inv) => setDeletingInvoice(inv)}
        onPaymentUpdated={() => void fetchInvoices()}
      />

      {/* Finalize Confirmation Dialog */}
      <Dialog
        open={Boolean(finalizingInvoice)}
        onOpenChange={(open) => !open && setFinalizingInvoice(null)}
      >
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Finalize &amp; Issue Invoice</DialogTitle>
            <DialogDescription>
              Finalizing assigns a sequential invoice number and locks all financial and client/item
              snapshots permanently.
            </DialogDescription>
          </DialogHeader>
          <div className="flex justify-end gap-2 pt-2">
            <Button
              variant="outline"
              onClick={() => setFinalizingInvoice(null)}
              disabled={actionLoading}
            >
              Keep Draft
            </Button>
            <Button onClick={() => void handleFinalize()} disabled={actionLoading}>
              {actionLoading ? 'Finalizing...' : 'Confirm Finalize'}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Cancel Issued Invoice Dialog */}
      <Dialog
        open={Boolean(cancellingInvoice)}
        onOpenChange={(open) => {
          if (!open) {
            setCancellingInvoice(null);
            setCancelReason('');
          }
        }}
      >
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Cancel Invoice {cancellingInvoice?.invoiceNumber}</DialogTitle>
            <DialogDescription>
              Cancelled invoices remain in history with their assigned invoice number. Provide a
              reason for cancellation.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="cancel-reason">Cancellation Reason *</Label>
            <Input
              id="cancel-reason"
              placeholder="e.g., Incorrect PO reference"
              value={cancelReason}
              onChange={(e) => setCancelReason(e.target.value)}
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button
              variant="outline"
              onClick={() => {
                setCancellingInvoice(null);
                setCancelReason('');
              }}
              disabled={actionLoading}
            >
              Back
            </Button>
            <Button
              variant="destructive"
              onClick={() => void handleCancel()}
              disabled={actionLoading || cancelReason.trim().length < 3}
            >
              {actionLoading ? 'Cancelling...' : 'Confirm Cancel'}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Delete Draft Dialog */}
      <Dialog
        open={Boolean(deletingInvoice)}
        onOpenChange={(open) => !open && setDeletingInvoice(null)}
      >
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Delete Draft Invoice</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete this draft invoice? This cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <div className="flex justify-end gap-2 pt-2">
            <Button
              variant="outline"
              onClick={() => setDeletingInvoice(null)}
              disabled={actionLoading}
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={() => void handleDelete()}
              disabled={actionLoading}
            >
              {actionLoading ? 'Deleting...' : 'Delete'}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default function InvoicesPage() {
  return (
    <AppShell appName={publicEnv.NEXT_PUBLIC_APP_NAME}>
      <AuthGuard>
        <InvoicesPageContent />
      </AuthGuard>
    </AppShell>
  );
}
