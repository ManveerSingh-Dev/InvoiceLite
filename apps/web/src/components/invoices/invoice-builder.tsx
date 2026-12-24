'use client';

import * as React from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  GST_RATE_SLABS,
  INDIAN_STATES,
  type ClientSummary,
  type InvoiceCalculationPreview,
  type InvoiceSummary,
  type ItemSummary,
} from '@invoicelite/shared';
import { Plus, Trash2 } from 'lucide-react';
import { Controller, useFieldArray, useForm } from 'react-hook-form';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { ApiError, invoicesApi, type InvoiceMutationPayload } from '@/lib/api-client';
import {
  invoiceFormSchema,
  toInvoiceFormDefaults,
  toInvoiceMutationPayload,
  type InvoiceFormValues,
} from '@/lib/invoice-validation';

interface InvoiceBuilderProps {
  organizationId: string;
  currency: string;
  defaultSupplierState?: string | null;
  clients: ClientSummary[];
  catalogItems: ItemSummary[];
  initialInvoice?: InvoiceSummary | null;
  onSubmitPayload: (payload: InvoiceMutationPayload) => Promise<void>;
  onCancel: () => void;
  submitLabel: string;
}

export function InvoiceBuilder({
  organizationId,
  currency,
  defaultSupplierState,
  clients,
  catalogItems,
  initialInvoice,
  onSubmitPayload,
  onCancel,
  submitLabel,
}: InvoiceBuilderProps) {
  const isEdit = Boolean(initialInvoice);
  const [serverError, setServerError] = React.useState<string | null>(null);
  const [preview, setPreview] = React.useState<InvoiceCalculationPreview | null>(null);
  const [calculating, setCalculating] = React.useState(false);

  const {
    register,
    handleSubmit,
    control,
    watch,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<InvoiceFormValues>({
    resolver: zodResolver(invoiceFormSchema),
    defaultValues: toInvoiceFormDefaults(initialInvoice, defaultSupplierState),
  });

  const { fields, append, remove } = useFieldArray({
    control,
    name: 'lineItems',
  });

  const watchedSupplierState = watch('supplierStateCode');
  const watchedPosState = watch('placeOfSupplyStateCode');
  const watchedDiscount = watch('invoiceDiscount');
  const watchedLines = watch('lineItems');
  const watchedLinesKey = JSON.stringify(watchedLines);

  // Reconcile live tax summary with backend authoritative calculation endpoint
  React.useEffect(() => {
    const parsedLines = JSON.parse(watchedLinesKey) as InvoiceFormValues['lineItems'];
    const validLines = parsedLines.filter(
      (l) => l.quantity && Number(l.quantity) > 0 && l.unitPrice && /^\d+(?:\.\d{1,2})?$/.test(l.unitPrice),
    );

    if (!watchedSupplierState || !watchedPosState || validLines.length === 0) {
      setPreview(null);
      return;
    }

    const timer = window.setTimeout(async () => {
      setCalculating(true);
      try {
        const res = await invoicesApi.calculate(organizationId, {
          supplierStateCode: watchedSupplierState,
          placeOfSupplyStateCode: watchedPosState,
          invoiceDiscount: watchedDiscount?.trim() || '0',
          lineItems: validLines.map((l) => ({
            ...(l.itemId ? { itemId: l.itemId } : {}),
            itemName: l.itemName || 'Line Item',
            itemType: l.itemType,
            quantity: l.quantity,
            unitPrice: l.unitPrice,
            discountPercent: l.discountPercent?.trim() || '0',
            gstRate: l.gstRate,
            taxTreatment: l.taxTreatment,
            isTaxInclusive: l.isTaxInclusive,
          })),
        });
        setPreview(res);
      } catch {
        // Preview failure is surfaced on save if invalid
      } finally {
        setCalculating(false);
      }
    }, 250);

    return () => window.clearTimeout(timer);
  }, [organizationId, watchedSupplierState, watchedPosState, watchedDiscount, watchedLinesKey]);

  const handleSelectCatalogItem = (index: number, itemId: string) => {
    if (itemId === 'custom') {
      setValue(`lineItems.${index}.itemId`, '');
      return;
    }
    const found = catalogItems.find((i) => i.id === itemId);
    if (!found) return;
    setValue(`lineItems.${index}.itemId`, found.id);
    setValue(`lineItems.${index}.itemName`, found.name);
    setValue(`lineItems.${index}.itemDescription`, found.description ?? '');
    setValue(`lineItems.${index}.itemType`, found.type);
    setValue(
      `lineItems.${index}.hsnSacCode`,
      found.type === 'PRODUCT' ? (found.hsnCode ?? '') : (found.sacCode ?? ''),
    );
    setValue(`lineItems.${index}.unit`, found.unit ?? '');
    setValue(`lineItems.${index}.unitPrice`, found.unitPrice);
    setValue(
      `lineItems.${index}.gstRate`,
      String(Number.parseInt(found.gstRate.split('.')[0] ?? '0', 10)),
    );
    setValue(`lineItems.${index}.taxTreatment`, found.taxTreatment);
    setValue(`lineItems.${index}.isTaxInclusive`, found.isTaxInclusive);
  };

  const onSubmit = async (values: InvoiceFormValues) => {
    setServerError(null);
    try {
      await onSubmitPayload(toInvoiceMutationPayload(values, isEdit));
    } catch (error) {
      setServerError(
        error instanceof ApiError ? error.message : 'Unable to save invoice. Please try again.',
      );
    }
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-6">
      {serverError ? (
        <div
          role="alert"
          className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive"
        >
          {serverError}
        </div>
      ) : null}

      {/* Invoice Information */}
      <div className="space-y-3">
        <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          Invoice Information
        </h4>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="inv-client">Client *</Label>
            <Controller
              control={control}
              name="clientId"
              render={({ field }) => (
                <Select
                  value={field.value}
                  onValueChange={(val) => {
                    field.onChange(val);
                    const selected = clients.find((c) => c.id === val);
                    if (selected?.stateCode) {
                      setValue('placeOfSupplyStateCode', selected.stateCode);
                    }
                  }}
                >
                  <SelectTrigger id="inv-client">
                    <SelectValue placeholder="Select client" />
                  </SelectTrigger>
                  <SelectContent>
                    {clients.map((c) => (
                      <SelectItem key={c.id} value={c.id}>
                        {c.name} {c.gstin ? `(${c.gstin})` : ''}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
            {errors.clientId ? (
              <p className="text-xs text-destructive">{errors.clientId.message}</p>
            ) : null}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="inv-date">Invoice Date *</Label>
            <Input id="inv-date" type="date" {...register('invoiceDate')} />
            {errors.invoiceDate ? (
              <p className="text-xs text-destructive">{errors.invoiceDate.message}</p>
            ) : null}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="inv-due-date">Due Date</Label>
            <Input id="inv-due-date" type="date" {...register('dueDate')} />
            {errors.dueDate ? (
              <p className="text-xs text-destructive">{errors.dueDate.message}</p>
            ) : null}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="inv-supplier-state">Supplier State (Origin) *</Label>
            <Controller
              control={control}
              name="supplierStateCode"
              render={({ field }) => (
                <Select value={field.value} onValueChange={field.onChange}>
                  <SelectTrigger id="inv-supplier-state">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {INDIAN_STATES.map((s) => (
                      <SelectItem key={s.code} value={s.code}>
                        {s.code} — {s.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="inv-pos-state">Place of Supply *</Label>
            <Controller
              control={control}
              name="placeOfSupplyStateCode"
              render={({ field }) => (
                <Select value={field.value} onValueChange={field.onChange}>
                  <SelectTrigger id="inv-pos-state">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {INDIAN_STATES.map((s) => (
                      <SelectItem key={s.code} value={s.code}>
                        {s.code} — {s.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
          </div>
        </div>
      </div>

      {/* Line Items */}
      <div className="space-y-3 border-t border-border pt-4">
        <div className="flex items-center justify-between">
          <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Line Items
          </h4>
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="gap-1"
            onClick={() =>
              append({
                itemId: '',
                itemName: '',
                itemDescription: '',
                itemType: 'SERVICE',
                hsnSacCode: '',
                unit: 'hrs',
                quantity: '1',
                unitPrice: '',
                discountPercent: '0',
                gstRate: '18',
                taxTreatment: 'TAXABLE',
                isTaxInclusive: false,
              })
            }
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            Add Line
          </Button>
        </div>

        <div className="space-y-3">
          {fields.map((field, index) => {
            const lineErrors = errors.lineItems?.[index];
            return (
              <div
                key={field.id}
                className="space-y-3 rounded-md border border-border bg-muted/20 p-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-muted-foreground">
                    Line #{index + 1}
                  </span>
                  {fields.length > 1 ? (
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      aria-label={`Remove line ${index + 1}`}
                      onClick={() => remove(index)}
                    >
                      <Trash2 className="h-4 w-4 text-destructive" />
                    </Button>
                  ) : null}
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="space-y-1">
                    <Label htmlFor={`line-catalog-${index}`}>Catalog Item (Optional)</Label>
                    <Select
                      value={watchedLines[index]?.itemId || 'custom'}
                      onValueChange={(val) => handleSelectCatalogItem(index, val)}
                    >
                      <SelectTrigger id={`line-catalog-${index}`}>
                        <SelectValue placeholder="Select catalog item" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="custom">Custom Line Item</SelectItem>
                        {catalogItems.map((ci) => (
                          <SelectItem key={ci.id} value={ci.id}>
                            {ci.name} ({currency} {ci.unitPrice})
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-1">
                    <Label htmlFor={`line-name-${index}`}>Item Name *</Label>
                    <Input
                      id={`line-name-${index}`}
                      placeholder="Service or product name"
                      {...register(`lineItems.${index}.itemName`)}
                    />
                    {lineErrors?.itemName ? (
                      <p className="text-xs text-destructive">{lineErrors.itemName.message}</p>
                    ) : null}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
                  <div className="space-y-1">
                    <Label htmlFor={`line-qty-${index}`}>Qty *</Label>
                    <Input id={`line-qty-${index}`} {...register(`lineItems.${index}.quantity`)} />
                    {lineErrors?.quantity ? (
                      <p className="text-xs text-destructive">{lineErrors.quantity.message}</p>
                    ) : null}
                  </div>

                  <div className="space-y-1">
                    <Label htmlFor={`line-price-${index}`}>Unit Price *</Label>
                    <Input
                      id={`line-price-${index}`}
                      placeholder="1000.00"
                      {...register(`lineItems.${index}.unitPrice`)}
                    />
                    {lineErrors?.unitPrice ? (
                      <p className="text-xs text-destructive">{lineErrors.unitPrice.message}</p>
                    ) : null}
                  </div>

                  <div className="space-y-1">
                    <Label htmlFor={`line-disc-${index}`}>Disc %</Label>
                    <Input
                      id={`line-disc-${index}`}
                      placeholder="0"
                      {...register(`lineItems.${index}.discountPercent`)}
                    />
                  </div>

                  <div className="space-y-1">
                    <Label htmlFor={`line-tax-treatment-${index}`}>Treatment</Label>
                    <Controller
                      control={control}
                      name={`lineItems.${index}.taxTreatment`}
                      render={({ field: f }) => (
                        <Select
                          value={f.value}
                          onValueChange={(val) => {
                            f.onChange(val);
                            if (val !== 'TAXABLE') {
                              setValue(`lineItems.${index}.gstRate`, '0');
                            }
                          }}
                        >
                          <SelectTrigger id={`line-tax-treatment-${index}`}>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="TAXABLE">Taxable</SelectItem>
                            <SelectItem value="EXEMPT">Exempt</SelectItem>
                            <SelectItem value="NIL_RATED">Nil-Rated</SelectItem>
                            <SelectItem value="NON_GST">Non-GST</SelectItem>
                          </SelectContent>
                        </Select>
                      )}
                    />
                  </div>

                  <div className="space-y-1">
                    <Label htmlFor={`line-gst-${index}`}>GST %</Label>
                    <Controller
                      control={control}
                      name={`lineItems.${index}.gstRate`}
                      render={({ field: f }) => (
                        <Select
                          value={f.value}
                          onValueChange={f.onChange}
                          disabled={watchedLines[index]?.taxTreatment !== 'TAXABLE'}
                        >
                          <SelectTrigger id={`line-gst-${index}`}>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {GST_RATE_SLABS.map((slab) => (
                              <SelectItem key={slab} value={String(slab)}>
                                {slab}%
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      )}
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Invoice Discount & Notes */}
      <div className="grid grid-cols-1 gap-3 border-t border-border pt-4 sm:grid-cols-3">
        <div className="space-y-1.5">
          <Label htmlFor="inv-discount">Invoice Discount ({currency})</Label>
          <Input id="inv-discount" placeholder="0.00" {...register('invoiceDiscount')} />
        </div>
        <div className="space-y-1.5 sm:col-span-2">
          <Label htmlFor="inv-notes">Notes</Label>
          <Input id="inv-notes" placeholder="Thank you for your business" {...register('notes')} />
        </div>
      </div>

      {/* Authoritative Backend Tax Summary Preview */}
      <div className="rounded-md border border-border bg-card p-4 space-y-2 text-sm">
        <div className="flex items-center justify-between">
          <span className="font-semibold">GST Tax Summary</span>
          {preview ? (
            <Badge variant="outline">
              {preview.supplyType === 'INTRA_STATE'
                ? 'Intra-State (CGST + SGST)'
                : 'Inter-State (IGST)'}
            </Badge>
          ) : null}
        </div>
        {calculating ? (
          <p className="text-xs text-muted-foreground">Calculating with backend engine...</p>
        ) : preview ? (
          <dl className="grid grid-cols-2 gap-1.5 text-xs sm:grid-cols-4">
            <div>
              <dt className="text-muted-foreground">Subtotal</dt>
              <dd className="font-mono font-medium">
                {currency} {preview.subtotal}
              </dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Discounts</dt>
              <dd className="font-mono">
                {currency} {preview.discountTotal}
              </dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Taxable</dt>
              <dd className="font-mono">
                {currency} {preview.taxableAmount}
              </dd>
            </div>
            <div>
              <dt className="text-muted-foreground">CGST / SGST / IGST</dt>
              <dd className="font-mono">
                {preview.cgstTotal} / {preview.sgstTotal} / {preview.igstTotal}
              </dd>
            </div>
            <div className="col-span-2 border-t border-border pt-2 sm:col-span-4 flex items-center justify-between text-sm font-semibold">
              <span>Grand Total</span>
              <span className="font-mono">
                {currency} {preview.grandTotal}
              </span>
            </div>
          </dl>
        ) : (
          <p className="text-xs text-muted-foreground">
            Enter valid line item quantities and prices to preview GST totals.
          </p>
        )}
      </div>

      <div className="flex flex-wrap justify-end gap-2">
        <Button type="button" variant="outline" onClick={onCancel} disabled={isSubmitting}>
          Cancel
        </Button>
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? 'Saving...' : submitLabel}
        </Button>
      </div>
    </form>
  );
}
