'use client';

import type { ClientSummary } from '@invoicelite/shared';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

interface ClientDetailsDialogProps {
  client: ClientSummary | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  canUpdate: boolean;
  canDelete: boolean;
  onEdit: (client: ClientSummary) => void;
  onDelete: (client: ClientSummary) => void;
}

export function ClientDetailsDialog({
  client,
  open,
  onOpenChange,
  canUpdate,
  canDelete,
  onEdit,
  onDelete,
}: ClientDetailsDialogProps) {
  if (!client) {
    return null;
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[85vh] max-w-xl overflow-y-auto">
        <DialogHeader>
          <div className="flex flex-wrap items-center gap-2 pr-6">
            <DialogTitle>{client.name}</DialogTitle>
            <Badge variant={client.status === 'ACTIVE' ? 'success' : 'secondary'}>
              {client.status}
            </Badge>
            <Badge variant="outline">{client.clientType}</Badge>
          </div>
          <DialogDescription>Client profile, Indian tax details, and billing address.</DialogDescription>
        </DialogHeader>

        <div className="space-y-5 text-sm">
          <section className="space-y-2">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Basic Details
            </h4>
            <dl className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <div>
                <dt className="text-xs text-muted-foreground">Email</dt>
                <dd>{client.email ?? '—'}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">Phone</dt>
                <dd>{client.phone ?? '—'}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">Alternate Phone</dt>
                <dd>{client.alternatePhone ?? '—'}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">Website</dt>
                <dd className="break-all">{client.website ?? '—'}</dd>
              </div>
            </dl>
          </section>

          <section className="space-y-2 border-t border-border pt-4">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Tax Details
            </h4>
            <dl className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <div>
                <dt className="text-xs text-muted-foreground">GSTIN</dt>
                <dd className="font-mono">{client.gstin ?? 'Unregistered'}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">PAN</dt>
                <dd className="font-mono">{client.pan ?? '—'}</dd>
              </div>
            </dl>
          </section>

          <section className="space-y-2 border-t border-border pt-4">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Billing Address
            </h4>
            <p className="text-foreground">
              {[
                client.billingLine1,
                client.billingLine2,
                client.city,
                client.state ? `${client.state}${client.stateCode ? ` (${client.stateCode})` : ''}` : null,
                client.postalCode,
                client.countryCode,
              ]
                .filter(Boolean)
                .join(', ') || 'No billing address recorded.'}
            </p>
          </section>

          {client.notes ? (
            <section className="space-y-1 border-t border-border pt-4">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Notes
              </h4>
              <p className="whitespace-pre-wrap text-muted-foreground">{client.notes}</p>
            </section>
          ) : null}

          <div className="flex flex-wrap justify-end gap-2 border-t border-border pt-4">
            {canUpdate ? (
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  onOpenChange(false);
                  onEdit(client);
                }}
              >
                Edit Client
              </Button>
            ) : null}
            {canDelete ? (
              <Button
                size="sm"
                variant="destructive"
                onClick={() => {
                  onOpenChange(false);
                  onDelete(client);
                }}
              >
                Delete Client
              </Button>
            ) : null}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
