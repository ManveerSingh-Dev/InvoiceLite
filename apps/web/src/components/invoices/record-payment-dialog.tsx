'use client';

import { useEffect, useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import type { InvoicePaymentHistoryResponse, PaymentMethod } from '@invoicelite/shared';
import { useForm } from 'react-hook-form';
import { Button } from '@/components/ui/button';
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
import { useToast } from '@/components/ui/toast';
import { ApiError, paymentsApi } from '@/lib/api-client';
import {
  PAYMENT_METHOD_OPTIONS,
  type RecordPaymentFormValues,
  exceedsOutstandingBalance,
  recordPaymentFormSchema,
} from '@/lib/payment-validation';

interface RecordPaymentDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  organizationId: string;
  invoiceId: string;
  invoiceNumber: string | null;
  currency: string;
  outstandingBalance: string;
  onSuccess: (history: InvoicePaymentHistoryResponse) => void;
}

export function RecordPaymentDialog({
  open,
  onOpenChange,
  organizationId,
  invoiceId,
  invoiceNumber,
  currency,
  outstandingBalance,
  onSuccess,
}: RecordPaymentDialogProps) {
  const { toast } = useToast();
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [idempotencyKey, setIdempotencyKey] = useState<string>('');

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    reset,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<RecordPaymentFormValues>({
    resolver: zodResolver(recordPaymentFormSchema),
    defaultValues: {
      amount: outstandingBalance,
      paymentDate: new Date().toISOString().slice(0, 10),
      paymentMethod: 'UPI',
      referenceNumber: '',
      notes: '',
    },
  });

  useEffect(() => {
    if (open) {
      setSubmitError(null);
      setIdempotencyKey(
        typeof crypto !== 'undefined' && 'randomUUID' in crypto
          ? crypto.randomUUID()
          : `${Date.now()}-${Math.random().toString(36).slice(2)}`,
      );
      reset({
        amount: outstandingBalance,
        paymentDate: new Date().toISOString().slice(0, 10),
        paymentMethod: 'UPI',
        referenceNumber: '',
        notes: '',
      });
    }
  }, [open, outstandingBalance, reset]);

  const paymentMethod = watch('paymentMethod');

  const onSubmit = async (values: RecordPaymentFormValues) => {
    setSubmitError(null);
    if (exceedsOutstandingBalance(values.amount, outstandingBalance)) {
      setError('amount', {
        message: `Amount cannot exceed outstanding balance (${currency} ${outstandingBalance})`,
      });
      return;
    }

    try {
      const updated = await paymentsApi.record(organizationId, invoiceId, {
        amount: values.amount.trim(),
        paymentDate: values.paymentDate,
        paymentMethod: values.paymentMethod,
        referenceNumber: values.referenceNumber?.trim() || undefined,
        notes: values.notes?.trim() || undefined,
        idempotencyKey,
      });
      toast({
        title: 'Payment recorded',
        description: `${currency} ${values.amount.trim()} recorded against ${invoiceNumber ?? 'invoice'}.`,
        variant: 'success',
      });
      onSuccess(updated);
      onOpenChange(false);
    } catch (err) {
      setSubmitError(err instanceof ApiError ? err.message : 'Unable to record payment');
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Record Payment</DialogTitle>
          <DialogDescription>
            {invoiceNumber ?? 'Issued Invoice'} · Outstanding Balance:{' '}
            <span className="font-mono font-semibold text-foreground">
              {currency} {outstandingBalance}
            </span>
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={(e) => void handleSubmit(onSubmit)(e)} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="payment-amount">Amount ({currency}) *</Label>
            <Input
              id="payment-amount"
              inputMode="decimal"
              placeholder="0.00"
              {...register('amount')}
            />
            {errors.amount ? (
              <p className="text-xs text-destructive">{errors.amount.message}</p>
            ) : null}
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="payment-date">Payment Date *</Label>
              <Input id="payment-date" type="date" {...register('paymentDate')} />
              {errors.paymentDate ? (
                <p className="text-xs text-destructive">{errors.paymentDate.message}</p>
              ) : null}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="payment-method">Payment Method *</Label>
              <Select
                value={paymentMethod}
                onValueChange={(val) => setValue('paymentMethod', val as PaymentMethod)}
              >
                <SelectTrigger id="payment-method" aria-label="Payment Method">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {PAYMENT_METHOD_OPTIONS.map((opt) => (
                    <SelectItem key={opt.value} value={opt.value}>
                      {opt.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="payment-reference">Reference / UTR Number</Label>
            <Input
              id="payment-reference"
              placeholder="Optional UTR, cheque no., or transaction ref"
              {...register('referenceNumber')}
            />
            {errors.referenceNumber ? (
              <p className="text-xs text-destructive">{errors.referenceNumber.message}</p>
            ) : null}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="payment-notes">Notes</Label>
            <Input
              id="payment-notes"
              placeholder="Optional payment notes"
              {...register('notes')}
            />
            {errors.notes ? (
              <p className="text-xs text-destructive">{errors.notes.message}</p>
            ) : null}
          </div>

          {submitError ? (
            <div
              role="alert"
              className="rounded-md border border-destructive/40 bg-destructive/10 p-2.5 text-xs text-destructive"
            >
              {submitError}
            </div>
          ) : null}

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              disabled={isSubmitting}
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? 'Recording…' : 'Save Payment'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
