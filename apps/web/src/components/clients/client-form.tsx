'use client';

import * as React from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { INDIAN_STATES, type ClientSummary } from '@invoicelite/shared';
import { Controller, useForm } from 'react-hook-form';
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
import {
  clientFormSchema,
  toClientFormDefaults,
  toClientMutationPayload,
  type ClientFormValues,
} from '@/lib/client-validation';
import { ApiError, type ClientMutationPayload } from '@/lib/api-client';

interface ClientFormProps {
  initialClient?: ClientSummary | null;
  onSubmitPayload: (payload: ClientMutationPayload) => Promise<void>;
  onCancel: () => void;
  submitLabel: string;
}

export function ClientForm({
  initialClient,
  onSubmitPayload,
  onCancel,
  submitLabel,
}: ClientFormProps) {
  const isEdit = Boolean(initialClient);
  const [serverError, setServerError] = React.useState<string | null>(null);

  const {
    register,
    handleSubmit,
    control,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<ClientFormValues>({
    resolver: zodResolver(clientFormSchema),
    defaultValues: toClientFormDefaults(initialClient),
  });

  const onSubmit = async (values: ClientFormValues) => {
    setServerError(null);
    try {
      await onSubmitPayload(toClientMutationPayload(values, isEdit));
    } catch (error) {
      setServerError(
        error instanceof ApiError ? error.message : 'Unable to save client. Please try again.',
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
            <Label htmlFor="client-name">Client / Business Name *</Label>
            <Input id="client-name" placeholder="Kiran Enterprises" {...register('name')} />
            {errors.name ? <p className="text-xs text-destructive">{errors.name.message}</p> : null}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="client-type">Client Type</Label>
            <Controller
              control={control}
              name="clientType"
              render={({ field }) => (
                <Select value={field.value} onValueChange={field.onChange}>
                  <SelectTrigger id="client-type">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="BUSINESS">Business</SelectItem>
                    <SelectItem value="INDIVIDUAL">Individual</SelectItem>
                  </SelectContent>
                </Select>
              )}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="client-status">Status</Label>
            <Controller
              control={control}
              name="status"
              render={({ field }) => (
                <Select value={field.value} onValueChange={field.onChange}>
                  <SelectTrigger id="client-status">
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
            <Label htmlFor="client-email">Email</Label>
            <Input
              id="client-email"
              type="email"
              placeholder="accounts@kiran.in"
              {...register('email')}
            />
            {errors.email ? (
              <p className="text-xs text-destructive">{errors.email.message}</p>
            ) : null}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="client-phone">Phone</Label>
            <Input id="client-phone" placeholder="+91 9820012345" {...register('phone')} />
            {errors.phone ? (
              <p className="text-xs text-destructive">{errors.phone.message}</p>
            ) : null}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="client-alt-phone">Alternate Phone</Label>
            <Input
              id="client-alt-phone"
              placeholder="+91 2226001234"
              {...register('alternatePhone')}
            />
            {errors.alternatePhone ? (
              <p className="text-xs text-destructive">{errors.alternatePhone.message}</p>
            ) : null}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="client-website">Website</Label>
            <Input id="client-website" placeholder="https://kiran.in" {...register('website')} />
            {errors.website ? (
              <p className="text-xs text-destructive">{errors.website.message}</p>
            ) : null}
          </div>
        </div>
      </div>

      {/* Tax Details */}
      <div className="space-y-3 border-t border-border pt-4">
        <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          Indian Tax Details (Optional)
        </h4>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="client-gstin">GSTIN</Label>
            <Input
              id="client-gstin"
              placeholder="27ABCDE1234F1Z5"
              maxLength={15}
              {...register('gstin')}
            />
            {errors.gstin ? (
              <p className="text-xs text-destructive">{errors.gstin.message}</p>
            ) : null}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="client-pan">PAN</Label>
            <Input id="client-pan" placeholder="ABCDE1234F" maxLength={10} {...register('pan')} />
            {errors.pan ? <p className="text-xs text-destructive">{errors.pan.message}</p> : null}
          </div>
        </div>
      </div>

      {/* Billing Address */}
      <div className="space-y-3 border-t border-border pt-4">
        <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          Billing Address
        </h4>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="client-line1">Address Line 1</Label>
            <Input id="client-line1" placeholder="401 Linking Road" {...register('billingLine1')} />
          </div>

          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="client-line2">Address Line 2</Label>
            <Input id="client-line2" placeholder="Bandra West" {...register('billingLine2')} />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="client-city">City</Label>
            <Input id="client-city" placeholder="Mumbai" {...register('city')} />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="client-state-select">State (India GST)</Label>
            <Controller
              control={control}
              name="stateCode"
              render={({ field }) => (
                <Select
                  value={field.value || 'none'}
                  onValueChange={(val) => {
                    if (val === 'none') {
                      field.onChange('');
                      setValue('state', '');
                    } else {
                      field.onChange(val);
                      const matched = INDIAN_STATES.find((s) => s.code === val);
                      if (matched) {
                        setValue('state', matched.name);
                      }
                    }
                  }}
                >
                  <SelectTrigger id="client-state-select">
                    <SelectValue placeholder="Select state" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Unspecified</SelectItem>
                    {INDIAN_STATES.map((s) => (
                      <SelectItem key={s.code} value={s.code}>
                        {s.code} — {s.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
            {errors.stateCode ? (
              <p className="text-xs text-destructive">{errors.stateCode.message}</p>
            ) : null}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="client-postal">Postal / PIN Code</Label>
            <Input id="client-postal" placeholder="400050" {...register('postalCode')} />
            {errors.postalCode ? (
              <p className="text-xs text-destructive">{errors.postalCode.message}</p>
            ) : null}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="client-country">Country Code</Label>
            <Input id="client-country" placeholder="IN" maxLength={2} {...register('countryCode')} />
            {errors.countryCode ? (
              <p className="text-xs text-destructive">{errors.countryCode.message}</p>
            ) : null}
          </div>
        </div>
      </div>

      {/* Additional Information */}
      <div className="space-y-1.5 border-t border-border pt-4">
        <Label htmlFor="client-notes">Notes</Label>
        <textarea
          id="client-notes"
          rows={2}
          placeholder="Optional billing or payment notes"
          className="flex w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground shadow-sm placeholder:text-muted-foreground"
          {...register('notes')}
        />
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
