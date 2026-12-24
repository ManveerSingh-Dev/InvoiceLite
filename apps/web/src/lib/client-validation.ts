import {
  isValidGstinFormat,
  isValidPanFormat,
  isValidPostalCode,
  type ClientSummary,
} from '@invoicelite/shared';
import * as z from 'zod';
import type { ClientMutationPayload } from '@/lib/api-client';

const optionalPhone = z
  .string()
  .trim()
  .refine((v) => v === '' || /^[+\d\s()-]{6,30}$/.test(v), 'Enter a valid phone number')
  .optional();

export const clientFormSchema = z
  .object({
    name: z.string().trim().min(2, 'Client name must be at least 2 characters').max(180),
    clientType: z.enum(['INDIVIDUAL', 'BUSINESS']),
    email: z.union([z.literal(''), z.email('Enter a valid email address')]).optional(),
    phone: optionalPhone,
    alternatePhone: optionalPhone,
    website: z
      .union([
        z.literal(''),
        z.url('Enter a valid URL starting with http:// or https://').refine(
          (v) => v.startsWith('http://') || v.startsWith('https://'),
          'URL must start with http:// or https://',
        ),
      ])
      .optional(),
    gstin: z
      .string()
      .trim()
      .refine((v) => v === '' || isValidGstinFormat(v), 'Invalid Indian GSTIN format')
      .optional(),
    pan: z
      .string()
      .trim()
      .refine((v) => v === '' || isValidPanFormat(v), 'Invalid Indian PAN format')
      .optional(),
    billingLine1: z.string().trim().max(255).optional(),
    billingLine2: z.string().trim().max(255).optional(),
    city: z.string().trim().max(100).optional(),
    state: z.string().trim().max(100).optional(),
    stateCode: z
      .string()
      .trim()
      .refine((v) => v === '' || /^[0-9]{2}$/.test(v), 'State code must be 2 digits')
      .optional(),
    postalCode: z.string().trim().max(20).optional(),
    countryCode: z
      .string()
      .trim()
      .regex(/^[A-Za-z]{2}$/, 'Use 2-letter country code (e.g. IN)'),
    notes: z.string().trim().max(2000).optional(),
    status: z.enum(['ACTIVE', 'INACTIVE']),
  })
  .superRefine((values, ctx) => {
    if (values.postalCode && values.postalCode.trim().length > 0) {
      if (!isValidPostalCode(values.postalCode, values.countryCode)) {
        ctx.addIssue({
          code: 'custom',
          path: ['postalCode'],
          message:
            values.countryCode.toUpperCase() === 'IN'
              ? 'Enter a valid 6-digit Indian PIN code'
              : 'Enter a valid postal code',
        });
      }
    }
    if (values.gstin && values.stateCode && values.gstin.trim() && values.stateCode.trim()) {
      if (values.gstin.trim().toUpperCase().slice(0, 2) !== values.stateCode.trim()) {
        ctx.addIssue({
          code: 'custom',
          path: ['stateCode'],
          message: 'State code must match GSTIN prefix',
        });
      }
    }
  });

export type ClientFormValues = z.infer<typeof clientFormSchema>;

export function toClientFormDefaults(client?: ClientSummary | null): ClientFormValues {
  return {
    name: client?.name ?? '',
    clientType: client?.clientType ?? 'BUSINESS',
    email: client?.email ?? '',
    phone: client?.phone ?? '',
    alternatePhone: client?.alternatePhone ?? '',
    website: client?.website ?? '',
    gstin: client?.gstin ?? '',
    pan: client?.pan ?? '',
    billingLine1: client?.billingLine1 ?? '',
    billingLine2: client?.billingLine2 ?? '',
    city: client?.city ?? '',
    state: client?.state ?? '',
    stateCode: client?.stateCode ?? '',
    postalCode: client?.postalCode ?? '',
    countryCode: client?.countryCode ?? 'IN',
    notes: client?.notes ?? '',
    status: client?.status ?? 'ACTIVE',
  };
}

export function toClientMutationPayload(
  values: ClientFormValues,
  isEdit: boolean,
): ClientMutationPayload {
  const emptyToTarget = (v: string | undefined) => {
    const trimmed = v?.trim() ?? '';
    if (trimmed.length > 0) return trimmed;
    return isEdit ? null : undefined;
  };

  return {
    name: values.name.trim(),
    clientType: values.clientType,
    email: emptyToTarget(values.email),
    phone: emptyToTarget(values.phone),
    alternatePhone: emptyToTarget(values.alternatePhone),
    website: emptyToTarget(values.website),
    gstin: emptyToTarget(values.gstin?.toUpperCase()),
    pan: emptyToTarget(values.pan?.toUpperCase()),
    billingLine1: emptyToTarget(values.billingLine1),
    billingLine2: emptyToTarget(values.billingLine2),
    city: emptyToTarget(values.city),
    state: emptyToTarget(values.state),
    stateCode: emptyToTarget(values.stateCode),
    postalCode: emptyToTarget(values.postalCode),
    countryCode: values.countryCode.trim().toUpperCase(),
    notes: emptyToTarget(values.notes),
    status: values.status,
  };
}
