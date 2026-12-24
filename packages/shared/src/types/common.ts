export type CurrencyCode = 'INR' | 'USD' | 'EUR' | 'GBP';

export type ThemeMode = 'light' | 'dark' | 'system';

export type FestiveOverlay = 'none' | 'diwali' | 'holi' | 'christmas';

export type OrganizationRole = 'OWNER' | 'ADMIN' | 'ACCOUNTANT' | 'STAFF';

export type UserStatus = 'INVITED' | 'ACTIVE' | 'SUSPENDED';

export type OrganizationStatus = 'ACTIVE' | 'SUSPENDED';

export type MembershipStatus = 'INVITED' | 'ACTIVE' | 'SUSPENDED';

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  status: UserStatus;
  emailVerifiedAt: string | null;
  createdAt: string;
}

export interface OrganizationSummary {
  id: string;
  name: string;
  slug: string;
  businessName: string | null;
  email: string | null;
  phone: string | null;
  timezone: string;
  currency: string;
  countryCode: string;
  stateCode: string | null;
  gstin: string | null;
  status: OrganizationStatus;
  createdAt: string;
  updatedAt: string;
}

export interface RoleSummary {
  id: string;
  key: string;
  name: string;
  description: string | null;
  isSystem: boolean;
}

export interface OrganizationMembershipContext {
  organization: OrganizationSummary;
  membershipId: string;
  role: RoleSummary;
  permissions: string[];
}

export interface OrganizationMemberItem {
  id: string;
  userId: string;
  name: string;
  email: string;
  status: MembershipStatus;
  joinedAt: string | null;
  createdAt: string;
  role: RoleSummary;
}

export interface PendingInvitationItem {
  membershipId: string;
  status: MembershipStatus;
  createdAt: string;
  organization: {
    id: string;
    name: string;
    slug: string;
  };
  role: RoleSummary;
}

export type InvoiceLifecycleStatus = 'DRAFT' | 'ISSUED' | 'CANCELLED';

export type InvoicePaymentStatus = 'UNPAID' | 'PARTIALLY_PAID' | 'PAID';

export type PaymentRecordStatus = 'RECORDED' | 'VOIDED';

export type PaymentMethod = 'CASH' | 'UPI' | 'BANK_TRANSFER' | 'CHEQUE' | 'CARD' | 'OTHER';

export interface PaymentSummary {
  id: string;
  organizationId: string;
  invoiceId: string;
  amount: string;
  paymentDate: string;
  paymentMethod: PaymentMethod;
  referenceNumber: string | null;
  notes: string | null;
  status: PaymentRecordStatus;
  voidReason: string | null;
  voidedAt: string | null;
  voidedById: string | null;
  voidedByName: string | null;
  createdById: string;
  createdByName: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface InvoicePaymentHistoryResponse {
  invoiceId: string;
  invoiceNumber: string | null;
  currency: string;
  grandTotal: string;
  paidAmount: string;
  outstandingBalance: string;
  paymentStatus: InvoicePaymentStatus;
  payments: PaymentSummary[];
}

export type DashboardGroupBy = 'day' | 'week' | 'month';

export interface DashboardSummaryKpis {
  totalInvoiced: string;
  totalReceived: string;
  outstandingAmount: string;
  overdueAmount: string;
  overdueCount: number;
  totalInvoicesCount: number;
  paidInvoicesCount: number;
}

export interface DashboardInvoicedVsReceivedPoint {
  period: string;
  label: string;
  invoiced: string;
  received: string;
}

export interface DashboardPaymentStatusItem {
  status: InvoicePaymentStatus;
  count: number;
  totalAmount: string;
  outstandingAmount: string;
}

export interface DashboardOutstandingBreakdown {
  notYetDueAmount: string;
  notYetDueCount: number;
  overdueAmount: string;
  overdueCount: number;
}

export interface DashboardTopClientItem {
  clientId: string;
  clientName: string;
  invoicedAmount: string;
  paidAmount: string;
  invoiceCount: number;
}

export type DashboardActivityType =
  | 'INVOICE_ISSUED'
  | 'INVOICE_CANCELLED'
  | 'PAYMENT_RECORDED'
  | 'PAYMENT_VOIDED';

export interface DashboardRecentActivityItem {
  id: string;
  type: DashboardActivityType;
  timestamp: string;
  title: string;
  description: string;
  amount: string | null;
}

export interface DashboardSummaryResponse {
  organizationId: string;
  currency: string;
  timezone: string;
  startDate: string;
  endDate: string;
  groupBy: DashboardGroupBy;
  kpis: DashboardSummaryKpis;
  invoicedVsReceived: DashboardInvoicedVsReceivedPoint[];
  paymentStatusDistribution: DashboardPaymentStatusItem[];
  outstandingBreakdown: DashboardOutstandingBreakdown;
  topClients: DashboardTopClientItem[];
  recentActivity: DashboardRecentActivityItem[];
}

export interface InvoiceLineItemSummary {
  id: string;
  invoiceId: string;
  itemId: string | null;
  itemName: string;
  itemDescription: string | null;
  itemType: ItemType;
  hsnSacCode: string | null;
  unit: string | null;
  quantity: string;
  unitPrice: string;
  grossAmount: string;
  discountPercent: string;
  discountAmount: string;
  taxableAmount: string;
  gstRate: string;
  taxTreatment: TaxTreatment;
  isTaxInclusive: boolean;
  cgstAmount: string;
  sgstAmount: string;
  igstAmount: string;
  totalTax: string;
  totalAmount: string;
  sortOrder: number;
}

export interface InvoiceSummary {
  id: string;
  organizationId: string;
  clientId: string;
  invoiceNumber: string | null;
  invoiceDate: string;
  dueDate: string | null;
  status: InvoiceLifecycleStatus;
  currency: string;
  supplierStateCode: string;
  supplierGstinSnapshot: string | null;
  supplierNameSnapshot: string | null;
  placeOfSupplyStateCode: string;
  supplyType: GstSupplyType;
  clientNameSnapshot: string;
  clientGstinSnapshot: string | null;
  clientEmailSnapshot: string | null;
  clientAddressSnapshot: string | null;
  subtotal: string;
  lineDiscountTotal: string;
  invoiceDiscount: string;
  discountTotal: string;
  taxableAmount: string;
  cgstTotal: string;
  sgstTotal: string;
  igstTotal: string;
  totalTax: string;
  grandTotal: string;
  paidAmount: string;
  outstandingBalance: string;
  paymentStatus: InvoicePaymentStatus;
  notes: string | null;
  termsAndConditions: string | null;
  finalizedAt: string | null;
  cancelledAt: string | null;
  cancellationReason: string | null;
  createdById: string;
  createdAt: string;
  updatedAt: string;
  lineItems: InvoiceLineItemSummary[];
}

export interface PaginatedInvoicesResponse {
  items: InvoiceSummary[];
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

export interface InvoiceCalculationPreview {
  supplyType: GstSupplyType;
  supplierStateCode: string;
  placeOfSupplyStateCode: string;
  subtotal: string;
  lineDiscountTotal: string;
  invoiceDiscount: string;
  discountTotal: string;
  taxableAmount: string;
  cgstTotal: string;
  sgstTotal: string;
  igstTotal: string;
  totalTax: string;
  grandTotal: string;
  lineItems: Array<{
    sortOrder: number;
    grossAmount: string;
    discountAmount: string;
    taxableAmount: string;
    gstRate: string;
    taxTreatment: TaxTreatment;
    cgstAmount: string;
    sgstAmount: string;
    igstAmount: string;
    totalTax: string;
    totalAmount: string;
  }>;
}

export type InvoiceStatus =
  | 'DRAFT'
  | 'SENT'
  | 'PARTIALLY_PAID'
  | 'PAID'
  | 'OVERDUE'
  | 'VOID';

export type GstSupplyType = 'INTRA_STATE' | 'INTER_STATE';

export type ClientType = 'INDIVIDUAL' | 'BUSINESS';

export type ClientStatus = 'ACTIVE' | 'INACTIVE';

export interface ClientSummary {
  id: string;
  organizationId: string;
  name: string;
  clientType: ClientType;
  email: string | null;
  phone: string | null;
  alternatePhone: string | null;
  website: string | null;
  gstin: string | null;
  pan: string | null;
  billingLine1: string | null;
  billingLine2: string | null;
  city: string | null;
  state: string | null;
  stateCode: string | null;
  postalCode: string | null;
  countryCode: string;
  notes: string | null;
  status: ClientStatus;
  createdAt: string;
  updatedAt: string;
}

export interface PaginatedClientsResponse {
  items: ClientSummary[];
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

export type ItemType = 'PRODUCT' | 'SERVICE';

export type ItemStatus = 'ACTIVE' | 'INACTIVE';

export type TaxTreatment = 'TAXABLE' | 'EXEMPT' | 'NIL_RATED' | 'NON_GST';

export interface ItemSummary {
  id: string;
  organizationId: string;
  name: string;
  description: string | null;
  type: ItemType;
  sku: string | null;
  unit: string | null;
  unitPrice: string;
  hsnCode: string | null;
  sacCode: string | null;
  gstRate: string;
  taxTreatment: TaxTreatment;
  isTaxInclusive: boolean;
  status: ItemStatus;
  createdAt: string;
  updatedAt: string;
}

export interface PaginatedItemsResponse {
  items: ItemSummary[];
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}
