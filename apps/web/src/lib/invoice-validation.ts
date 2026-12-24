import { isValidDecimalPrice, isValidGstRateSlab, type InvoiceSummary } from '@invoicelite/shared';
import * as z from 'zod';
import type { InvoiceMutationPayload } from '@/lib/api-client';

export const invoiceLineSchema = z
  .object({
    itemId: z.string().optional(),
    itemName: z.string().trim().min(1, 'Item name is required').max(180),
    itemDescription: z.string().trim().max(2000).optional(),
    itemType: z.enum(['PRODUCT', 'SERVICE']),
    hsnSacCode: z.string().trim().max(8).optional(),
    unit: z.string().trim().max(32).optional(),
    quantity: z
      .string()
      .trim()
      .refine((v) => /^\d+(?:\.\d{1,3})?$/.test(v) && Number(v) > 0, 'Qty must be > 0'),
    unitPrice: z
      .string()
      .trim()
      .refine((v) => isValidDecimalPrice(v), 'Enter valid unit price'),
    discountPercent: z
      .string()
      .trim()
      .refine(
        (v) => v === '' || (/^\d+(?:\.\d{1,2})?$/.test(v) && Number(v) >= 0 && Number(v) <= 100),
        'Discount % must be 0–100',
      )
      .optional(),
    gstRate: z
      .string()
      .trim()
      .refine((v) => isValidGstRateSlab(v), 'Select valid GST slab'),
    taxTreatment: z.enum(['TAXABLE', 'EXEMPT', 'NIL_RATED', 'NON_GST']),
    isTaxInclusive: z.boolean(),
  })
  .superRefine((line, ctx) => {
    if (line.taxTreatment !== 'TAXABLE' && Number(line.gstRate) !== 0) {
      ctx.addIssue({
        code: 'custom',
        path: ['gstRate'],
        message: 'Must be 0% for non-taxable treatment',
      });
    }
  });

export const invoiceFormSchema = z
  .object({
    clientId: z.string().uuid('Select a client'),
    invoiceDate: z.string().min(1, 'Invoice date is required'),
    dueDate: z.string().optional(),
    supplierStateCode: z.string().regex(/^[0-9]{2}$/, 'Select supplier state'),
    placeOfSupplyStateCode: z.string().regex(/^[0-9]{2}$/, 'Select place of supply'),
    invoiceDiscount: z
      .string()
      .trim()
      .refine((v) => v === '' || isValidDecimalPrice(v), 'Invalid invoice discount')
      .optional(),
    notes: z.string().trim().max(2000).optional(),
    termsAndConditions: z.string().trim().max(4000).optional(),
    lineItems: z.array(invoiceLineSchema).min(1, 'Add at least one line item'),
  })
  .superRefine((values, ctx) => {
    if (values.dueDate && values.dueDate < values.invoiceDate) {
      ctx.addIssue({
        code: 'custom',
        path: ['dueDate'],
        message: 'Due date cannot be earlier than invoice date',
      });
    }
  });

export type InvoiceFormValues = z.infer<typeof invoiceFormSchema>;

export function toInvoiceFormDefaults(
  invoice?: InvoiceSummary | null,
  defaultSupplierState?: string | null,
): InvoiceFormValues {
  const today = new Date().toISOString().slice(0, 10);
  if (!invoice) {
    return {
      clientId: '',
      invoiceDate: today,
      dueDate: '',
      supplierStateCode: defaultSupplierState || '27',
      placeOfSupplyStateCode: defaultSupplierState || '27',
      invoiceDiscount: '0',
      notes: '',
      termsAndConditions: '',
      lineItems: [
        {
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
        },
      ],
    };
  }

  return {
    clientId: invoice.clientId,
    invoiceDate: invoice.invoiceDate,
    dueDate: invoice.dueDate ?? '',
    supplierStateCode: invoice.supplierStateCode,
    placeOfSupplyStateCode: invoice.placeOfSupplyStateCode,
    invoiceDiscount: invoice.invoiceDiscount,
    notes: invoice.notes ?? '',
    termsAndConditions: invoice.termsAndConditions ?? '',
    lineItems: invoice.lineItems.map((line) => ({
      itemId: line.itemId ?? '',
      itemName: line.itemName,
      itemDescription: line.itemDescription ?? '',
      itemType: line.itemType,
      hsnSacCode: line.hsnSacCode ?? '',
      unit: line.unit ?? '',
      quantity: line.quantity.replace(/\.000$/, ''),
      unitPrice: line.unitPrice,
      discountPercent: line.discountPercent,
      gstRate: String(Number.parseInt(line.gstRate.split('.')[0] ?? '0', 10)),
      taxTreatment: line.taxTreatment,
      isTaxInclusive: line.isTaxInclusive,
    })),
  };
}

export function toInvoiceMutationPayload(
  values: InvoiceFormValues,
  isEdit: boolean,
): InvoiceMutationPayload {
  return {
    clientId: values.clientId,
    invoiceDate: values.invoiceDate,
    dueDate: values.dueDate ? values.dueDate : isEdit ? null : undefined,
    supplierStateCode: values.supplierStateCode,
    placeOfSupplyStateCode: values.placeOfSupplyStateCode,
    invoiceDiscount: values.invoiceDiscount?.trim() || '0',
    notes: values.notes?.trim() ? values.notes.trim() : isEdit ? null : undefined,
    termsAndConditions: values.termsAndConditions?.trim()
      ? values.termsAndConditions.trim()
      : isEdit
        ? null
        : undefined,
    lineItems: values.lineItems.map((l) => ({
      ...(l.itemId ? { itemId: l.itemId } : {}),
      itemName: l.itemName.trim(),
      ...(l.itemDescription?.trim() ? { itemDescription: l.itemDescription.trim() } : {}),
      itemType: l.itemType,
      ...(l.hsnSacCode?.trim() ? { hsnSacCode: l.hsnSacCode.trim() } : {}),
      ...(l.unit?.trim() ? { unit: l.unit.trim() } : {}),
      quantity: l.quantity.trim(),
      unitPrice: l.unitPrice.trim(),
      ...(l.discountPercent?.trim() ? { discountPercent: l.discountPercent.trim() } : {}),
      gstRate: l.gstRate.trim(),
      taxTreatment: l.taxTreatment,
      isTaxInclusive: l.isTaxInclusive,
    })),
  };
}
