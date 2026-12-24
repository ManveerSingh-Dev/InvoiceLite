'use client';

import * as React from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { GST_RATE_SLABS, type ItemSummary } from '@invoicelite/shared';
import { Controller, useForm } from 'react-hook-form';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { ApiError, type ItemMutationPayload } from '@/lib/api-client';
import {
  itemFormSchema,
  toItemFormDefaults,
  toItemMutationPayload,
  type ItemFormValues,
} from '@/lib/item-validation';

interface ItemFormProps {
  currency: string;
  initialItem?: ItemSummary | null;
  onSubmitPayload: (payload: ItemMutationPayload) => Promise<void>;
  onCancel: () => void;
  submitLabel: string;
}

export function ItemForm({
  currency,
  initialItem,
  onSubmitPayload,
  onCancel,
  submitLabel,
}: ItemFormProps) {
  const isEdit = Boolean(initialItem);
  const [serverError, setServerError] = React.useState<string | null>(null);

  const {
    register,
    handleSubmit,
    control,
    watch,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<ItemFormValues>({
    resolver: zodResolver(itemFormSchema),
    defaultValues: toItemFormDefaults(initialItem),
  });

  const itemType = watch('type');
  const taxTreatment = watch('taxTreatment');

  const onSubmit = async (values: ItemFormValues) => {
    setServerError(null);
    try {
      await onSubmitPayload(toItemMutationPayload(values, isEdit));
    } catch (error) {
      setServerError(
        error instanceof ApiError ? error.message : 'Unable to save item. Please try again.',
      );
    }
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-5">
      {serverError ? (
        <div
          role="alert"
          className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive"
        >
          {serverError}
        </div>
      ) : null}

      {/* Basic Details */}
      <div className="space-y-3">
        <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          Basic Details
        </h4>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="item-name">Item / Service Name *</Label>
            <Input id="item-name" placeholder="Web Development Retainer" {...register('name')} />
            {errors.name ? <p className="text-xs text-destructive">{errors.name.message}</p> : null}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="item-type">Type</Label>
            <Controller
              control={control}
              name="type"
              render={({ field }) => (
                <Select
                  value={field.value}
                  onValueChange={(val) => {
                    field.onChange(val);
                    if (!isEdit) {
                      setValue('unit', val === 'PRODUCT' ? 'pcs' : 'hrs');
                    }
                  }}
                >
                  <SelectTrigger id="item-type">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="SERVICE">Service</SelectItem>
                    <SelectItem value="PRODUCT">Product</SelectItem>
                  </SelectContent>
                </Select>
              )}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="item-status">Status</Label>
            <Controller
              control={control}
              name="status"
              render={({ field }) => (
                <Select value={field.value} onValueChange={field.onChange}>
                  <SelectTrigger id="item-status">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ACTIVE">Active</SelectItem>
                    <SelectItem value="INACTIVE">Inactive</SelectItem>
                  </SelectContent>
                </Select>
              )}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="item-sku">SKU / Code (Optional)</Label>
            <Input id="item-sku" placeholder="SRV-WEB-01" {...register('sku')} />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="item-unit">Unit</Label>
            <Input id="item-unit" placeholder="hrs / pcs / project" {...register('unit')} />
          </div>

          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="item-description">Description</Label>
            <textarea
              id="item-description"
              rows={2}
              placeholder="Optional description shown on future invoices"
              className="flex w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground shadow-sm placeholder:text-muted-foreground"
              {...register('description')}
            />
          </div>
        </div>
      </div>

      {/* Pricing */}
      <div className="space-y-3 border-t border-border pt-4">
        <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          Pricing ({currency})
        </h4>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="item-price">Unit Price ({currency}) *</Label>
            <Input
              id="item-price"
              inputMode="decimal"
              placeholder="2500.00"
              {...register('unitPrice')}
            />
            {errors.unitPrice ? (
              <p className="text-xs text-destructive">{errors.unitPrice.message}</p>
            ) : null}
          </div>

          <div className="flex items-center gap-2 pt-6">
            <Controller
              control={control}
              name="isTaxInclusive"
              render={({ field }) => (
                <Checkbox
                  id="item-tax-inclusive"
                  checked={field.value}
                  onCheckedChange={(v) => field.onChange(v === true)}
                />
              )}
            />
            <Label htmlFor="item-tax-inclusive">Price includes GST</Label>
          </div>
        </div>
      </div>

      {/* Tax Details */}
      <div className="space-y-3 border-t border-border pt-4">
        <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          Indian GST &amp; Classification
        </h4>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          {itemType === 'PRODUCT' ? (
            <div className="space-y-1.5">
              <Label htmlFor="item-hsn">HSN Code</Label>
              <Input id="item-hsn" placeholder="8471" maxLength={8} {...register('hsnCode')} />
              {errors.hsnCode ? (
                <p className="text-xs text-destructive">{errors.hsnCode.message}</p>
              ) : null}
            </div>
          ) : (
            <div className="space-y-1.5">
              <Label htmlFor="item-sac">SAC Code</Label>
              <Input id="item-sac" placeholder="998314" maxLength={6} {...register('sacCode')} />
              {errors.sacCode ? (
                <p className="text-xs text-destructive">{errors.sacCode.message}</p>
              ) : null}
            </div>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="item-tax-treatment">Tax Treatment</Label>
            <Controller
              control={control}
              name="taxTreatment"
              render={({ field }) => (
                <Select
                  value={field.value}
                  onValueChange={(val) => {
                    field.onChange(val);
                    if (val !== 'TAXABLE') {
                      setValue('gstRate', '0');
                    }
                  }}
                >
                  <SelectTrigger id="item-tax-treatment">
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

          <div className="space-y-1.5">
            <Label htmlFor="item-gst-rate">GST Rate</Label>
            <Controller
              control={control}
              name="gstRate"
              render={({ field }) => (
                <Select
                  value={field.value}
                  onValueChange={field.onChange}
                  disabled={taxTreatment !== 'TAXABLE'}
                >
                  <SelectTrigger id="item-gst-rate">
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
            {errors.gstRate ? (
              <p className="text-xs text-destructive">{errors.gstRate.message}</p>
            ) : null}
          </div>
        </div>
      </div>

      <div className="flex flex-wrap justify-end gap-2 pt-2">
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
