'use client';

import type { ItemSummary } from '@invoicelite/shared';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

interface ItemDetailsDialogProps {
  item: ItemSummary | null;
  currency: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  canUpdate: boolean;
  canDelete: boolean;
  onEdit: (item: ItemSummary) => void;
  onDelete: (item: ItemSummary) => void;
}

export function ItemDetailsDialog({
  item,
  currency,
  open,
  onOpenChange,
  canUpdate,
  canDelete,
  onEdit,
  onDelete,
}: ItemDetailsDialogProps) {
  if (!item) {
    return null;
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[85vh] max-w-xl overflow-y-auto">
        <DialogHeader>
          <div className="flex flex-wrap items-center gap-2 pr-6">
            <DialogTitle>{item.name}</DialogTitle>
            <Badge variant={item.status === 'ACTIVE' ? 'success' : 'secondary'}>
              {item.status}
            </Badge>
            <Badge variant="outline">{item.type}</Badge>
          </div>
          <DialogDescription>Catalog classification, tax treatment, and unit pricing.</DialogDescription>
        </DialogHeader>

        <div className="space-y-5 text-sm">
          <section className="space-y-2">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Basic Information
            </h4>
            <dl className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <div>
                <dt className="text-xs text-muted-foreground">SKU / Code</dt>
                <dd className="font-mono">{item.sku ?? '—'}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">Unit</dt>
                <dd>{item.unit ?? '—'}</dd>
              </div>
            </dl>
            {item.description ? (
              <p className="pt-1 text-muted-foreground">{item.description}</p>
            ) : null}
          </section>

          <section className="space-y-2 border-t border-border pt-4">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Pricing &amp; Tax Treatment
            </h4>
            <dl className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <div>
                <dt className="text-xs text-muted-foreground">Unit Price ({currency})</dt>
                <dd className="font-mono font-medium">
                  {currency} {item.unitPrice}{' '}
                  <span className="text-xs font-normal text-muted-foreground">
                    ({item.isTaxInclusive ? 'GST Inclusive' : 'GST Exclusive'})
                  </span>
                </dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">GST Rate</dt>
                <dd>{item.gstRate}%</dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">Tax Treatment</dt>
                <dd>{item.taxTreatment}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">
                  {item.type === 'PRODUCT' ? 'HSN Code' : 'SAC Code'}
                </dt>
                <dd className="font-mono">
                  {item.type === 'PRODUCT' ? (item.hsnCode ?? '—') : (item.sacCode ?? '—')}
                </dd>
              </div>
            </dl>
          </section>

          <div className="flex flex-wrap justify-end gap-2 border-t border-border pt-4">
            {canUpdate ? (
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  onOpenChange(false);
                  onEdit(item);
                }}
              >
                Edit Item
              </Button>
            ) : null}
            {canDelete ? (
              <Button
                size="sm"
                variant="destructive"
                onClick={() => {
                  onOpenChange(false);
                  onDelete(item);
                }}
              >
                Delete Item
              </Button>
            ) : null}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
