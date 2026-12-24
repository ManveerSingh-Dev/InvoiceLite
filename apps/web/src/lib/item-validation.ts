import {
  isValidDecimalPrice,
  isValidGstRateSlab,
  isValidHsnFormat,
  isValidSacFormat,
  type ItemSummary,
} from '@invoicelite/shared';
import * as z from 'zod';
import type { ItemMutationPayload } from '@/lib/api-client';

export const itemFormSchema = z
  .object({
    name: z.string().trim().min(2, 'Item name must be at least 2 characters').max(180),
    description: z.string().trim().max(2000).optional(),
    type: z.enum(['PRODUCT', 'SERVICE']),
    sku: z.string().trim().max(64).optional(),
    unit: z.string().trim().max(32).optional(),
    unitPrice: z
      .string()
      .trim()
      .refine((v) => isValidDecimalPrice(v), 'Enter a valid non-negative price (up to 2 decimals)'),
    hsnCode: z.string().trim().max(8).optional(),
    sacCode: z.string().trim().max(6).optional(),
    gstRate: z
      .string()
      .trim()
      .refine((v) => isValidGstRateSlab(v), 'Select a valid GST slab (0, 5, 12, 18, or 28%)'),
    taxTreatment: z.enum(['TAXABLE', 'EXEMPT', 'NIL_RATED', 'NON_GST']),
    isTaxInclusive: z.boolean(),
    status: z.enum(['ACTIVE', 'INACTIVE']),
  })
  .superRefine((values, ctx) => {
    if (values.type === 'PRODUCT' && values.hsnCode && values.hsnCode.trim().length > 0) {
      if (!isValidHsnFormat(values.hsnCode)) {
        ctx.addIssue({
          code: 'custom',
          path: ['hsnCode'],
          message: 'HSN code must be 4, 6, or 8 digits',
        });
      }
    }
    if (values.type === 'SERVICE' && values.sacCode && values.sacCode.trim().length > 0) {
      if (!isValidSacFormat(values.sacCode)) {
        ctx.addIssue({
          code: 'custom',
          path: ['sacCode'],
          message: 'SAC code must be 6 digits starting with 99',
        });
      }
    }
    if (values.taxTreatment !== 'TAXABLE' && Number(values.gstRate) !== 0) {
      ctx.addIssue({
        code: 'custom',
        path: ['gstRate'],
        message: `GST rate must be 0% when tax treatment is ${values.taxTreatment}`,
      });
    }
  });

export type ItemFormValues = z.infer<typeof itemFormSchema>;

export function toItemFormDefaults(item?: ItemSummary | null): ItemFormValues {
  const gstSlab = item ? String(Number.parseInt(item.gstRate.split('.')[0] ?? '0', 10)) : '18';
  return {
    name: item?.name ?? '',
    description: item?.description ?? '',
    type: item?.type ?? 'SERVICE',
    sku: item?.sku ?? '',
    unit: item?.unit ?? 'hrs',
    unitPrice: item?.unitPrice ?? '',
    hsnCode: item?.hsnCode ?? '',
    sacCode: item?.sacCode ?? '',
    gstRate: gstSlab,
    taxTreatment: item?.taxTreatment ?? 'TAXABLE',
    isTaxInclusive: item?.isTaxInclusive ?? false,
    status: item?.status ?? 'ACTIVE',
  };
}

export function toItemMutationPayload(
  values: ItemFormValues,
  isEdit: boolean,
): ItemMutationPayload {
  const emptyToTarget = (v: string | undefined) => {
    const trimmed = v?.trim() ?? '';
    if (trimmed.length > 0) return trimmed;
    return isEdit ? null : undefined;
  };

  return {
    name: values.name.trim(),
    description: emptyToTarget(values.description),
    type: values.type,
    sku: emptyToTarget(values.sku?.toUpperCase()),
    unit: emptyToTarget(values.unit),
    unitPrice: values.unitPrice.trim(),
    hsnCode: values.type === 'PRODUCT' ? emptyToTarget(values.hsnCode) : isEdit ? null : undefined,
    sacCode: values.type === 'SERVICE' ? emptyToTarget(values.sacCode) : isEdit ? null : undefined,
    gstRate: values.gstRate.trim(),
    taxTreatment: values.taxTreatment,
    isTaxInclusive: values.isTaxInclusive,
    status: values.status,
  };
}
