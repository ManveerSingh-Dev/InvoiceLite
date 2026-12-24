'use client';

import { useCallback, useEffect, useState } from 'react';
import type {
  InvoicePaymentHistoryResponse,
  InvoiceSummary,
  PaymentSummary,
} from '@invoicelite/shared';
import { Banknote, Download, Eye, ExternalLink, X } from 'lucide-react';
import { RecordPaymentDialog } from '@/components/invoices/record-payment-dialog';
import { Badge } from '@/components/ui/badge';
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
import { useToast } from '@/components/ui/toast';
import { ApiError, invoicesApi, paymentsApi } from '@/lib/api-client';
import { PAYMENT_METHOD_LABELS } from '@/lib/payment-validation';

interface InvoiceDetailsDialogProps {
  invoice: InvoiceSummary | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  canUpdate: boolean;
  canSend: boolean;
  canDelete: boolean;
  canReadPayments?: boolean;
  canRecordPayments?: boolean;
  canVoidPayments?: boolean;
  onEditDraft: (invoice: InvoiceSummary) => void;
  onRequestFinalize: (invoice: InvoiceSummary) => void;
  onRequestCancel: (invoice: InvoiceSummary) => void;
  onRequestDelete: (invoice: InvoiceSummary) => void;
  onPaymentUpdated?: () => void;
}

export function InvoiceDetailsDialog({
  invoice,
  open,
  onOpenChange,
  canUpdate,
  canSend,
  canDelete,
  canReadPayments = false,
  canRecordPayments = false,
  canVoidPayments = false,
  onEditDraft,
  onRequestFinalize,
  onRequestCancel,
  onRequestDelete,
  onPaymentUpdated,
}: InvoiceDetailsDialogProps) {
  const { toast } = useToast();
  const [pdfLoading, setPdfLoading] = useState<'preview' | 'download' | null>(null);
  const [pdfError, setPdfError] = useState<string | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [previewFilename, setPreviewFilename] = useState<string>('invoice.pdf');

  const [paymentHistory, setPaymentHistory] = useState<InvoicePaymentHistoryResponse | null>(
    null,
  );
  const [paymentsLoading, setPaymentsLoading] = useState(false);
  const [paymentsError, setPaymentsError] = useState<string | null>(null);
  const [recordPaymentOpen, setRecordPaymentOpen] = useState(false);
  const [voidingPayment, setVoidingPayment] = useState<PaymentSummary | null>(null);
  const [voidReason, setVoidReason] = useState('');
  const [voidLoading, setVoidLoading] = useState(false);

  const loadPayments = useCallback(async () => {
    if (!invoice || invoice.status === 'DRAFT' || !canReadPayments) {
      setPaymentHistory(null);
      return;
    }
    setPaymentsLoading(true);
    setPaymentsError(null);
    try {
      const history = await paymentsApi.list(invoice.organizationId, invoice.id);
      setPaymentHistory(history);
    } catch (err) {
      setPaymentsError(err instanceof ApiError ? err.message : 'Unable to load payment history');
    } finally {
      setPaymentsLoading(false);
    }
  }, [invoice, canReadPayments]);

  useEffect(() => {
    if (open) {
      void loadPayments();
    } else {
      setPaymentHistory(null);
      setPaymentsError(null);
      setRecordPaymentOpen(false);
      setVoidingPayment(null);
      setVoidReason('');
    }
  }, [open, loadPayments]);

  useEffect(() => {
    return () => {
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [previewUrl]);

  useEffect(() => {
    if (!open) {
      setPdfError(null);
      setPdfLoading(null);
      setPreviewUrl((prev) => {
        if (prev) {
          URL.revokeObjectURL(prev);
        }
        return null;
      });
    }
  }, [open, invoice?.id]);

  if (!invoice) {
    return null;
  }

  const handlePreviewPdf = async () => {
    setPdfError(null);
    setPdfLoading('preview');
    try {
      const { blob, filename } = await invoicesApi.getPdf(
        invoice.organizationId,
        invoice.id,
        false,
      );
      const nextUrl = URL.createObjectURL(blob);
      setPreviewUrl((prev) => {
        if (prev) {
          URL.revokeObjectURL(prev);
        }
        return nextUrl;
      });
      setPreviewFilename(filename ?? `${invoice.invoiceNumber ?? 'invoice'}.pdf`);
    } catch (err) {
      setPdfError(err instanceof ApiError ? err.message : 'Unable to preview invoice PDF');
    } finally {
      setPdfLoading(null);
    }
  };

  const handleDownloadPdf = async () => {
    setPdfError(null);
    setPdfLoading('download');
    try {
      const { blob, filename } = await invoicesApi.getPdf(
        invoice.organizationId,
        invoice.id,
        true,
      );
      const downloadName = filename ?? `${invoice.invoiceNumber ?? 'invoice'}.pdf`;
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = downloadName;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      setPdfError(err instanceof ApiError ? err.message : 'Unable to download invoice PDF');
    } finally {
      setPdfLoading(null);
    }
  };

  const statusVariant =
    invoice.status === 'ISSUED'
      ? 'success'
      : invoice.status === 'CANCELLED'
        ? 'destructive'
        : 'secondary';

  const effectivePaidAmount = paymentHistory?.paidAmount ?? invoice.paidAmount;
  const effectiveOutstanding = paymentHistory?.outstandingBalance ?? invoice.outstandingBalance;
  const effectivePaymentStatus = paymentHistory?.paymentStatus ?? invoice.paymentStatus;
  const paymentStatusVariant =
    effectivePaymentStatus === 'PAID'
      ? 'success'
      : effectivePaymentStatus === 'PARTIALLY_PAID'
        ? 'warning'
        : 'secondary';

  const handleVoidPayment = async () => {
    if (!voidingPayment || !voidReason.trim()) {
      return;
    }
    setVoidLoading(true);
    try {
      const updated = await paymentsApi.voidPayment(
        invoice.organizationId,
        invoice.id,
        voidingPayment.id,
        voidReason.trim(),
      );
      setPaymentHistory(updated);
      setVoidingPayment(null);
      setVoidReason('');
      toast({
        title: 'Payment voided',
        description: 'Payment record has been voided and balance recalculated.',
        variant: 'success',
      });
      onPaymentUpdated?.();
    } catch (err) {
      toast({
        title: 'Failed to void payment',
        description: err instanceof ApiError ? err.message : 'Unable to void payment',
        variant: 'destructive',
      });
    } finally {
      setVoidLoading(false);
    }
  };

  return (
    <>
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[85vh] max-w-3xl overflow-y-auto">
        <DialogHeader>
          <div className="flex flex-wrap items-center gap-2 pr-6">
            <DialogTitle>{invoice.invoiceNumber ?? 'Draft Invoice'}</DialogTitle>
            <Badge variant={statusVariant}>{invoice.status}</Badge>
            {invoice.status !== 'DRAFT' ? (
              <Badge variant={paymentStatusVariant}>
                {effectivePaymentStatus.replace('_', ' ')}
              </Badge>
            ) : null}
            <Badge variant="outline">
              {invoice.supplyType === 'INTRA_STATE' ? 'Intra-State' : 'Inter-State'}
            </Badge>
          </div>
          <DialogDescription>
            Invoice Date: {invoice.invoiceDate}
            {invoice.dueDate ? ` · Due: ${invoice.dueDate}` : ''}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-5 text-sm">
          {/* Snapshots */}
          <div className="grid grid-cols-1 gap-4 rounded-md border border-border p-3 sm:grid-cols-2">
            <div>
              <p className="text-xs font-semibold uppercase text-muted-foreground">
                Billed To (Snapshot)
              </p>
              <p className="mt-1 font-medium">{invoice.clientNameSnapshot}</p>
              {invoice.clientGstinSnapshot ? (
                <p className="font-mono text-xs text-muted-foreground">
                  GSTIN: {invoice.clientGstinSnapshot}
                </p>
              ) : null}
              {invoice.clientAddressSnapshot ? (
                <p className="mt-1 text-xs text-muted-foreground">
                  {invoice.clientAddressSnapshot}
                </p>
              ) : null}
            </div>
            <div>
              <p className="text-xs font-semibold uppercase text-muted-foreground">
                Tax Jurisdiction
              </p>
              <p className="mt-1 text-xs">Supplier State: {invoice.supplierStateCode}</p>
              <p className="text-xs">Place of Supply: {invoice.placeOfSupplyStateCode}</p>
              {invoice.supplierGstinSnapshot ? (
                <p className="font-mono text-xs text-muted-foreground">
                  Supplier GSTIN: {invoice.supplierGstinSnapshot}
                </p>
              ) : null}
            </div>
          </div>

          {/* Line Items */}
          <div className="overflow-x-auto rounded-md border border-border">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-border bg-muted/40 text-muted-foreground">
                  <th className="p-2.5">Item</th>
                  <th className="p-2.5">Qty</th>
                  <th className="p-2.5">Rate</th>
                  <th className="p-2.5">Taxable</th>
                  <th className="p-2.5">GST</th>
                  <th className="p-2.5 text-right">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {invoice.lineItems.map((line) => (
                  <tr key={line.id}>
                    <td className="p-2.5">
                      <p className="font-medium">{line.itemName}</p>
                      {line.hsnSacCode ? (
                        <p className="font-mono text-[11px] text-muted-foreground">
                          {line.itemType === 'PRODUCT' ? 'HSN' : 'SAC'}: {line.hsnSacCode}
                        </p>
                      ) : null}
                    </td>
                    <td className="p-2.5 font-mono">{line.quantity}</td>
                    <td className="p-2.5 font-mono">{line.unitPrice}</td>
                    <td className="p-2.5 font-mono">{line.taxableAmount}</td>
                    <td className="p-2.5 font-mono">
                      {line.gstRate}% ({line.totalTax})
                    </td>
                    <td className="p-2.5 text-right font-mono font-medium">
                      {invoice.currency} {line.totalAmount}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Totals Breakdown */}
          <div className="space-y-1.5 rounded-md border border-border p-3 text-xs">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Subtotal</span>
              <span className="font-mono">
                {invoice.currency} {invoice.subtotal}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Discounts</span>
              <span className="font-mono">
                -{invoice.currency} {invoice.discountTotal}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Taxable Amount</span>
              <span className="font-mono">
                {invoice.currency} {invoice.taxableAmount}
              </span>
            </div>
            {invoice.supplyType === 'INTRA_STATE' ? (
              <>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">CGST</span>
                  <span className="font-mono">
                    {invoice.currency} {invoice.cgstTotal}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">SGST</span>
                  <span className="font-mono">
                    {invoice.currency} {invoice.sgstTotal}
                  </span>
                </div>
              </>
            ) : (
              <div className="flex justify-between">
                <span className="text-muted-foreground">IGST</span>
                <span className="font-mono">
                  {invoice.currency} {invoice.igstTotal}
                </span>
              </div>
            )}
            <div className="flex justify-between border-t border-border pt-2 text-sm font-semibold">
              <span>Grand Total</span>
              <span className="font-mono">
                {invoice.currency} {invoice.grandTotal}
              </span>
            </div>
          </div>

          {invoice.cancellationReason ? (
            <div className="rounded-md border border-destructive/40 bg-destructive/10 p-3 text-xs">
              <p className="font-semibold text-destructive">Cancellation Reason</p>
              <p className="mt-1">{invoice.cancellationReason}</p>
            </div>
          ) : null}

          {invoice.notes ? (
            <div className="text-xs text-muted-foreground">
              <span className="font-semibold text-foreground">Notes:</span> {invoice.notes}
            </div>
          ) : null}

          {/* Payment Summary & History */}
          {invoice.status !== 'DRAFT' ? (
            <div className="space-y-3 rounded-md border border-border p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-semibold uppercase text-muted-foreground">
                  Payment Summary & History
                </p>
                <div className="flex flex-wrap items-center gap-3 text-xs">
                  <span>
                    Paid:{' '}
                    <span className="font-mono font-semibold text-foreground">
                      {invoice.currency} {effectivePaidAmount}
                    </span>
                  </span>
                  <span>
                    Outstanding:{' '}
                    <span className="font-mono font-semibold text-foreground">
                      {invoice.currency} {effectiveOutstanding}
                    </span>
                  </span>
                </div>
              </div>

              {canReadPayments ? (
                paymentsLoading ? (
                  <p className="text-xs text-muted-foreground">Loading payment history…</p>
                ) : paymentsError ? (
                  <p role="alert" className="text-xs text-destructive">
                    {paymentsError}
                  </p>
                ) : !paymentHistory || paymentHistory.payments.length === 0 ? (
                  <p className="text-xs text-muted-foreground">No payments recorded yet.</p>
                ) : (
                  <div className="overflow-x-auto rounded border border-border">
                    <table className="w-full border-collapse text-left text-xs">
                      <thead>
                        <tr className="border-b border-border bg-muted/40 text-muted-foreground">
                          <th className="p-2">Date</th>
                          <th className="p-2">Method</th>
                          <th className="p-2">Reference</th>
                          <th className="p-2">Recorded By</th>
                          <th className="p-2">Status</th>
                          <th className="p-2 text-right">Amount</th>
                          {canVoidPayments ? <th className="p-2 text-right">Action</th> : null}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border">
                        {paymentHistory.payments.map((pmt) => (
                          <tr key={pmt.id} className={pmt.status === 'VOIDED' ? 'opacity-65' : ''}>
                            <td className="p-2">{pmt.paymentDate}</td>
                            <td className="p-2">{PAYMENT_METHOD_LABELS[pmt.paymentMethod]}</td>
                            <td className="p-2 font-mono text-[11px]">
                              {pmt.referenceNumber ?? '—'}
                            </td>
                            <td className="p-2">{pmt.createdByName ?? '—'}</td>
                            <td className="p-2">
                              <Badge
                                variant={pmt.status === 'RECORDED' ? 'success' : 'destructive'}
                              >
                                {pmt.status}
                              </Badge>
                              {pmt.voidReason ? (
                                <p className="mt-0.5 text-[11px] text-muted-foreground">
                                  {pmt.voidReason}
                                </p>
                              ) : null}
                            </td>
                            <td className="p-2 text-right font-mono font-medium">
                              {invoice.currency} {pmt.amount}
                            </td>
                            {canVoidPayments ? (
                              <td className="p-2 text-right">
                                {pmt.status === 'RECORDED' ? (
                                  <Button
                                    size="sm"
                                    variant="ghost"
                                    className="h-7 px-2 text-xs text-destructive"
                                    onClick={() => {
                                      setVoidingPayment(pmt);
                                      setVoidReason('');
                                    }}
                                  >
                                    Void
                                  </Button>
                                ) : (
                                  <span className="text-[11px] text-muted-foreground">—</span>
                                )}
                              </td>
                            ) : null}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )
              ) : null}
            </div>
          ) : null}

          <div className="flex flex-wrap justify-end gap-2 border-t border-border pt-3">
            {invoice.status === 'DRAFT' && canUpdate ? (
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  onOpenChange(false);
                  onEditDraft(invoice);
                }}
              >
                Edit Draft
              </Button>
            ) : null}
            {invoice.status === 'DRAFT' && canSend ? (
              <Button
                size="sm"
                onClick={() => {
                  onOpenChange(false);
                  onRequestFinalize(invoice);
                }}
              >
                Finalize Invoice
              </Button>
            ) : null}
            {invoice.status === 'DRAFT' && canDelete ? (
              <Button
                size="sm"
                variant="destructive"
                onClick={() => {
                  onOpenChange(false);
                  onRequestDelete(invoice);
                }}
              >
                Delete Draft
              </Button>
            ) : null}
            {invoice.status === 'ISSUED' && canUpdate ? (
              <Button
                size="sm"
                variant="destructive"
                onClick={() => {
                  onOpenChange(false);
                  onRequestCancel(invoice);
                }}
              >
                Cancel Invoice
              </Button>
            ) : null}
            {invoice.status === 'ISSUED' &&
            canRecordPayments &&
            Number(effectiveOutstanding) > 0 ? (
              <Button
                size="sm"
                variant="default"
                onClick={() => setRecordPaymentOpen(true)}
              >
                <Banknote className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
                Record Payment
              </Button>
            ) : null}
            {invoice.status === 'ISSUED' ? (
              <>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={pdfLoading !== null}
                  onClick={() => void handlePreviewPdf()}
                >
                  <Eye className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
                  {pdfLoading === 'preview' ? 'Generating…' : 'Preview PDF'}
                </Button>
                <Button
                  size="sm"
                  variant="default"
                  disabled={pdfLoading !== null}
                  onClick={() => void handleDownloadPdf()}
                >
                  <Download className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
                  {pdfLoading === 'download' ? 'Downloading…' : 'Download PDF'}
                </Button>
              </>
            ) : null}
          </div>

          {pdfError ? (
            <div
              role="alert"
              className="rounded-md border border-destructive/40 bg-destructive/10 p-3 text-xs text-destructive"
            >
              {pdfError}
            </div>
          ) : null}

          {previewUrl ? (
            <div className="space-y-2 rounded-md border border-border bg-muted/20 p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-semibold">PDF Preview — {previewFilename}</p>
                <div className="flex items-center gap-2">
                  <Button size="sm" variant="outline" asChild>
                    <a href={previewUrl} target="_blank" rel="noopener noreferrer">
                      <ExternalLink className="mr-1 h-3.5 w-3.5" aria-hidden="true" />
                      Open in Tab
                    </a>
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    aria-label="Close PDF preview"
                    onClick={() => setPreviewUrl(null)}
                  >
                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                  </Button>
                </div>
              </div>
              <iframe
                src={previewUrl}
                title={`PDF Preview for ${invoice.invoiceNumber ?? 'Invoice'}`}
                className="h-[55vh] w-full rounded border border-border bg-white sm:h-[60vh]"
              />
            </div>
          ) : null}
        </div>
      </DialogContent>
    </Dialog>

    <RecordPaymentDialog
      open={recordPaymentOpen}
      onOpenChange={setRecordPaymentOpen}
      organizationId={invoice.organizationId}
      invoiceId={invoice.id}
      invoiceNumber={invoice.invoiceNumber}
      currency={invoice.currency}
      outstandingBalance={effectiveOutstanding}
      onSuccess={(updatedHistory) => {
        setPaymentHistory(updatedHistory);
        onPaymentUpdated?.();
      }}
    />

    <Dialog
      open={Boolean(voidingPayment)}
      onOpenChange={(isOpen) => {
        if (!isOpen) {
          setVoidingPayment(null);
          setVoidReason('');
        }
      }}
    >
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Void Payment</DialogTitle>
          <DialogDescription>
            Voiding this {invoice.currency} {voidingPayment?.amount} payment preserves the record in
            audit history and recalculates the invoice balance.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <div className="space-y-1.5">
            <Label htmlFor="void-payment-reason">Void Reason *</Label>
            <Input
              id="void-payment-reason"
              placeholder="e.g. Duplicate entry or bounced cheque"
              value={voidReason}
              onChange={(e) => setVoidReason(e.target.value)}
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button
              variant="outline"
              disabled={voidLoading}
              onClick={() => {
                setVoidingPayment(null);
                setVoidReason('');
              }}
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              disabled={voidLoading || !voidReason.trim()}
              onClick={() => void handleVoidPayment()}
            >
              {voidLoading ? 'Voiding…' : 'Confirm Void'}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
    </>
  );
}
