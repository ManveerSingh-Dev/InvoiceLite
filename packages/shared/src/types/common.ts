export type CurrencyCode = 'INR' | 'USD' | 'EUR' | 'GBP';

export type ThemeMode = 'light' | 'dark' | 'system';

export type FestiveOverlay = 'none' | 'diwali' | 'holi' | 'christmas';

export type OrganizationRole = 'OWNER' | 'ADMIN' | 'MEMBER';

export type InvoiceStatus =
  | 'DRAFT'
  | 'SENT'
  | 'PARTIALLY_PAID'
  | 'PAID'
  | 'OVERDUE'
  | 'VOID';

export type PaymentMethod = 'UPI' | 'BANK_TRANSFER' | 'CASH' | 'CARD' | 'OTHER';

export type GstSupplyType = 'INTRA_STATE' | 'INTER_STATE';
