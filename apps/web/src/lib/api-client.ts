import type {
  AuthUser,
  ClientSummary,
  ClientType,
  ClientStatus,
  DashboardGroupBy,
  DashboardSummaryResponse,
  InvoiceCalculationPreview,
  InvoiceLifecycleStatus,
  InvoicePaymentHistoryResponse,
  InvoiceSummary,
  ItemStatus,
  ItemSummary,
  ItemType,
  OrganizationMemberItem,
  OrganizationMembershipContext,
  OrganizationSummary,
  PaginatedClientsResponse,
  PaginatedInvoicesResponse,
  PaginatedItemsResponse,
  PaymentMethod,
  PendingInvitationItem,
  RoleSummary,
  TaxTreatment,
} from '@invoicelite/shared';
import { publicEnv } from '@/lib/env';

export class ApiError extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

const API_BASE = `${publicEnv.NEXT_PUBLIC_API_URL}/api/v1`;
const STATE_CHANGING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

let inMemoryCsrfToken: string | null = null;
let refreshPromise: Promise<boolean> | null = null;
let sessionExpiredHandler: (() => void) | null = null;

export function setSessionExpiredHandler(handler: (() => void) | null): void {
  sessionExpiredHandler = handler;
}

export function resetApiClientStateForTests(): void {
  inMemoryCsrfToken = null;
  refreshPromise = null;
}

async function ensureCsrfToken(): Promise<string> {
  if (inMemoryCsrfToken) {
    return inMemoryCsrfToken;
  }

  const response = await fetch(`${API_BASE}/auth/csrf`, {
    method: 'GET',
    credentials: 'include',
  });

  if (!response.ok) {
    throw new ApiError('Failed to initialize CSRF protection', response.status);
  }

  const data = (await response.json()) as { csrfToken: string };
  inMemoryCsrfToken = data.csrfToken;
  return inMemoryCsrfToken;
}

async function attemptSessionRefresh(): Promise<boolean> {
  if (!refreshPromise) {
    refreshPromise = (async () => {
      try {
        const csrfToken = await ensureCsrfToken();
        const response = await fetch(`${API_BASE}/auth/refresh`, {
          method: 'POST',
          credentials: 'include',
          headers: {
            'Content-Type': 'application/json',
            'X-CSRF-Token': csrfToken,
          },
        });
        return response.ok;
      } catch {
        return false;
      } finally {
        refreshPromise = null;
      }
    })();
  }
  return refreshPromise;
}

interface RequestOptions extends RequestInit {
  skipAuthRefresh?: boolean;
}

export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { skipAuthRefresh = false, headers: customHeaders, method = 'GET', ...rest } = options;
  const upperMethod = method.toUpperCase();

  const headers = new Headers(customHeaders);
  if (!headers.has('Content-Type') && rest.body !== undefined) {
    headers.set('Content-Type', 'application/json');
  }

  if (STATE_CHANGING_METHODS.has(upperMethod)) {
    const csrfToken = await ensureCsrfToken();
    headers.set('X-CSRF-Token', csrfToken);
  }

  const execute = () =>
    fetch(`${API_BASE}${path}`, {
      ...rest,
      method: upperMethod,
      credentials: 'include',
      headers,
    });

  let response = await execute();

  if (response.status === 401 && !skipAuthRefresh) {
    const refreshed = await attemptSessionRefresh();
    if (refreshed) {
      response = await execute();
    } else {
      sessionExpiredHandler?.();
    }
  }

  if (!response.ok) {
    let message = `Request failed with status ${response.status}`;
    try {
      const errorBody = (await response.json()) as { message?: string | string[] };
      if (Array.isArray(errorBody.message)) {
        message = errorBody.message.join(', ');
      } else if (typeof errorBody.message === 'string') {
        message = errorBody.message;
      }
    } catch {
      // ignore non-JSON error body
    }
    throw new ApiError(message, response.status);
  }

  return (await response.json()) as T;
}

function parseFilenameFromDisposition(headerValue: string | null): string | null {
  if (!headerValue) {
    return null;
  }
  const match = /filename="([^"]+)"/i.exec(headerValue);
  return match?.[1] ?? null;
}

export async function apiRequestBlob(
  path: string,
  options: RequestOptions = {},
): Promise<{ blob: Blob; filename: string | null }> {
  const { skipAuthRefresh = false, headers: customHeaders, method = 'GET', ...rest } = options;
  const upperMethod = method.toUpperCase();
  const headers = new Headers(customHeaders);

  const execute = () =>
    fetch(`${API_BASE}${path}`, {
      ...rest,
      method: upperMethod,
      credentials: 'include',
      headers,
    });

  let response = await execute();

  if (response.status === 401 && !skipAuthRefresh) {
    const refreshed = await attemptSessionRefresh();
    if (refreshed) {
      response = await execute();
    } else {
      sessionExpiredHandler?.();
    }
  }

  if (!response.ok) {
    let message = `Request failed with status ${response.status}`;
    try {
      const errorBody = (await response.json()) as { message?: string | string[] };
      if (Array.isArray(errorBody.message)) {
        message = errorBody.message.join(', ');
      } else if (typeof errorBody.message === 'string') {
        message = errorBody.message;
      }
    } catch {
      // ignore non-JSON error body
    }
    throw new ApiError(message, response.status);
  }

  const blob = await response.blob();
  const filename = parseFilenameFromDisposition(response.headers.get('Content-Disposition'));
  return { blob, filename };
}

export const authApi = {
  getMe: () => apiRequest<{ user: AuthUser }>('/auth/me'),
  login: (payload: { email: string; password: string }) =>
    apiRequest<{ user: AuthUser }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
      skipAuthRefresh: true,
    }),
  register: (payload: { name: string; email: string; password: string }) =>
    apiRequest<{ user: AuthUser }>('/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
      skipAuthRefresh: true,
    }),
  logout: () =>
    apiRequest<{ success: true }>('/auth/logout', {
      method: 'POST',
      skipAuthRefresh: true,
    }),
  logoutAll: () =>
    apiRequest<{ success: true }>('/auth/logout-all', {
      method: 'POST',
    }),
};

export interface RoleWithPermissions extends RoleSummary {
  permissions: string[];
}

export const organizationsApi = {
  list: () => apiRequest<OrganizationMembershipContext[]>('/organizations'),
  create: (payload: {
    name: string;
    slug?: string;
    businessName?: string;
    email?: string;
    phone?: string;
    timezone?: string;
    currency?: string;
    countryCode?: string;
  }) =>
    apiRequest<OrganizationMembershipContext>('/organizations', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  get: (organizationId: string) =>
    apiRequest<OrganizationMembershipContext>(`/organizations/${organizationId}`),
  update: (
    organizationId: string,
    payload: {
      name?: string;
      businessName?: string | null;
      email?: string | null;
      phone?: string | null;
      timezone?: string;
      currency?: string;
      countryCode?: string;
    },
  ) =>
    apiRequest<OrganizationSummary>(`/organizations/${organizationId}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  listRoles: (organizationId: string) =>
    apiRequest<RoleWithPermissions[]>(`/organizations/${organizationId}/roles`),
  listMembers: (organizationId: string) =>
    apiRequest<OrganizationMemberItem[]>(`/organizations/${organizationId}/members`),
  inviteMember: (organizationId: string, payload: { email: string; roleId: string }) =>
    apiRequest<{ member: OrganizationMemberItem; invitationNote: string }>(
      `/organizations/${organizationId}/members/invite`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
    ),
  updateMembership: (
    organizationId: string,
    membershipId: string,
    payload: { roleId?: string; status?: 'ACTIVE' | 'SUSPENDED' },
  ) =>
    apiRequest<OrganizationMemberItem>(
      `/organizations/${organizationId}/members/${membershipId}`,
      {
        method: 'PATCH',
        body: JSON.stringify(payload),
      },
    ),
  removeMembership: (organizationId: string, membershipId: string) =>
    apiRequest<{ success: true }>(`/organizations/${organizationId}/members/${membershipId}`, {
      method: 'DELETE',
    }),
  transferOwnership: (organizationId: string, targetMembershipId: string) =>
    apiRequest<{ newOwnerMembershipId: string; previousOwnerMembershipId: string }>(
      `/organizations/${organizationId}/transfer-ownership`,
      {
        method: 'POST',
        body: JSON.stringify({ targetMembershipId }),
      },
    ),
  listInvitations: () => apiRequest<PendingInvitationItem[]>('/organizations/invitations'),
  acceptInvitation: (membershipId: string) =>
    apiRequest<OrganizationMembershipContext>(`/organizations/invitations/${membershipId}/accept`, {
      method: 'POST',
    }),
  rejectInvitation: (membershipId: string) =>
    apiRequest<{ success: true }>(`/organizations/invitations/${membershipId}/reject`, {
      method: 'POST',
    }),
};

export interface ClientMutationPayload {
  name: string;
  clientType?: ClientType;
  email?: string | null;
  phone?: string | null;
  alternatePhone?: string | null;
  website?: string | null;
  gstin?: string | null;
  pan?: string | null;
  billingLine1?: string | null;
  billingLine2?: string | null;
  city?: string | null;
  state?: string | null;
  stateCode?: string | null;
  postalCode?: string | null;
  countryCode?: string;
  notes?: string | null;
  status?: ClientStatus;
}

export const clientsApi = {
  list: (
    organizationId: string,
    params: {
      page?: number;
      limit?: number;
      search?: string;
      status?: ClientStatus;
      sortBy?: 'name' | 'createdAt' | 'updatedAt';
      sortOrder?: 'asc' | 'desc';
    } = {},
  ) => {
    const searchParams = new URLSearchParams();
    if (params.page) searchParams.set('page', String(params.page));
    if (params.limit) searchParams.set('limit', String(params.limit));
    if (params.search?.trim()) searchParams.set('search', params.search.trim());
    if (params.status) searchParams.set('status', params.status);
    if (params.sortBy) searchParams.set('sortBy', params.sortBy);
    if (params.sortOrder) searchParams.set('sortOrder', params.sortOrder);
    const qs = searchParams.toString();
    return apiRequest<PaginatedClientsResponse>(
      `/organizations/${organizationId}/clients${qs ? `?${qs}` : ''}`,
    );
  },
  get: (organizationId: string, clientId: string) =>
    apiRequest<ClientSummary>(`/organizations/${organizationId}/clients/${clientId}`),
  create: (organizationId: string, payload: ClientMutationPayload) =>
    apiRequest<ClientSummary>(`/organizations/${organizationId}/clients`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  update: (organizationId: string, clientId: string, payload: Partial<ClientMutationPayload>) =>
    apiRequest<ClientSummary>(`/organizations/${organizationId}/clients/${clientId}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  remove: (organizationId: string, clientId: string) =>
    apiRequest<{ success: true }>(`/organizations/${organizationId}/clients/${clientId}`, {
      method: 'DELETE',
    }),
};

export interface ItemMutationPayload {
  name: string;
  description?: string | null;
  type?: ItemType;
  sku?: string | null;
  unit?: string | null;
  unitPrice: string;
  hsnCode?: string | null;
  sacCode?: string | null;
  gstRate?: string;
  taxTreatment?: TaxTreatment;
  isTaxInclusive?: boolean;
  status?: ItemStatus;
}

export const itemsApi = {
  list: (
    organizationId: string,
    params: {
      page?: number;
      limit?: number;
      search?: string;
      type?: ItemType;
      status?: ItemStatus;
      sortBy?: 'name' | 'unitPrice' | 'createdAt' | 'updatedAt';
      sortOrder?: 'asc' | 'desc';
    } = {},
  ) => {
    const searchParams = new URLSearchParams();
    if (params.page) searchParams.set('page', String(params.page));
    if (params.limit) searchParams.set('limit', String(params.limit));
    if (params.search?.trim()) searchParams.set('search', params.search.trim());
    if (params.type) searchParams.set('type', params.type);
    if (params.status) searchParams.set('status', params.status);
    if (params.sortBy) searchParams.set('sortBy', params.sortBy);
    if (params.sortOrder) searchParams.set('sortOrder', params.sortOrder);
    const qs = searchParams.toString();
    return apiRequest<PaginatedItemsResponse>(
      `/organizations/${organizationId}/items${qs ? `?${qs}` : ''}`,
    );
  },
  get: (organizationId: string, itemId: string) =>
    apiRequest<ItemSummary>(`/organizations/${organizationId}/items/${itemId}`),
  create: (organizationId: string, payload: ItemMutationPayload) =>
    apiRequest<ItemSummary>(`/organizations/${organizationId}/items`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  update: (organizationId: string, itemId: string, payload: Partial<ItemMutationPayload>) =>
    apiRequest<ItemSummary>(`/organizations/${organizationId}/items/${itemId}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  remove: (organizationId: string, itemId: string) =>
    apiRequest<{ success: true }>(`/organizations/${organizationId}/items/${itemId}`, {
      method: 'DELETE',
    }),
};

export interface InvoiceLineItemInput {
  itemId?: string;
  itemName?: string;
  itemDescription?: string;
  itemType?: ItemType;
  hsnSacCode?: string;
  unit?: string;
  quantity: string;
  unitPrice?: string;
  discountPercent?: string;
  discountAmount?: string;
  gstRate?: string;
  taxTreatment?: TaxTreatment;
  isTaxInclusive?: boolean;
}

export interface InvoiceMutationPayload {
  clientId: string;
  invoiceDate: string;
  dueDate?: string | null;
  supplierStateCode?: string;
  placeOfSupplyStateCode: string;
  invoiceDiscount?: string;
  notes?: string | null;
  termsAndConditions?: string | null;
  lineItems: InvoiceLineItemInput[];
}

export const invoicesApi = {
  calculate: (
    organizationId: string,
    payload: {
      supplierStateCode?: string;
      placeOfSupplyStateCode: string;
      invoiceDiscount?: string;
      lineItems: InvoiceLineItemInput[];
    },
  ) =>
    apiRequest<InvoiceCalculationPreview>(`/organizations/${organizationId}/invoices/calculate`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  list: (
    organizationId: string,
    params: {
      page?: number;
      limit?: number;
      search?: string;
      status?: InvoiceLifecycleStatus;
      clientId?: string;
      invoiceDateFrom?: string;
      invoiceDateTo?: string;
      sortBy?: 'invoiceDate' | 'dueDate' | 'grandTotal' | 'createdAt';
      sortOrder?: 'asc' | 'desc';
    } = {},
  ) => {
    const searchParams = new URLSearchParams();
    if (params.page) searchParams.set('page', String(params.page));
    if (params.limit) searchParams.set('limit', String(params.limit));
    if (params.search?.trim()) searchParams.set('search', params.search.trim());
    if (params.status) searchParams.set('status', params.status);
    if (params.clientId) searchParams.set('clientId', params.clientId);
    if (params.invoiceDateFrom) searchParams.set('invoiceDateFrom', params.invoiceDateFrom);
    if (params.invoiceDateTo) searchParams.set('invoiceDateTo', params.invoiceDateTo);
    if (params.sortBy) searchParams.set('sortBy', params.sortBy);
    if (params.sortOrder) searchParams.set('sortOrder', params.sortOrder);
    const qs = searchParams.toString();
    return apiRequest<PaginatedInvoicesResponse>(
      `/organizations/${organizationId}/invoices${qs ? `?${qs}` : ''}`,
    );
  },
  get: (organizationId: string, invoiceId: string) =>
    apiRequest<InvoiceSummary>(`/organizations/${organizationId}/invoices/${invoiceId}`),
  create: (organizationId: string, payload: InvoiceMutationPayload) =>
    apiRequest<InvoiceSummary>(`/organizations/${organizationId}/invoices`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  update: (
    organizationId: string,
    invoiceId: string,
    payload: Partial<InvoiceMutationPayload>,
  ) =>
    apiRequest<InvoiceSummary>(`/organizations/${organizationId}/invoices/${invoiceId}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  remove: (organizationId: string, invoiceId: string) =>
    apiRequest<{ success: true }>(`/organizations/${organizationId}/invoices/${invoiceId}`, {
      method: 'DELETE',
    }),
  finalize: (organizationId: string, invoiceId: string) =>
    apiRequest<InvoiceSummary>(
      `/organizations/${organizationId}/invoices/${invoiceId}/finalize`,
      { method: 'POST' },
    ),
  cancel: (organizationId: string, invoiceId: string, reason: string) =>
    apiRequest<InvoiceSummary>(
      `/organizations/${organizationId}/invoices/${invoiceId}/cancel`,
      {
        method: 'POST',
        body: JSON.stringify({ reason }),
      },
    ),
  getPdf: (organizationId: string, invoiceId: string, download = false) =>
    apiRequestBlob(
      `/organizations/${organizationId}/invoices/${invoiceId}/pdf${download ? '?download=true' : ''}`,
    ),
};

export const paymentsApi = {
  list: (organizationId: string, invoiceId: string) =>
    apiRequest<InvoicePaymentHistoryResponse>(
      `/organizations/${organizationId}/invoices/${invoiceId}/payments`,
    ),
  record: (
    organizationId: string,
    invoiceId: string,
    payload: {
      amount: string;
      paymentDate: string;
      paymentMethod: PaymentMethod;
      referenceNumber?: string;
      notes?: string;
      idempotencyKey?: string;
    },
  ) =>
    apiRequest<InvoicePaymentHistoryResponse>(
      `/organizations/${organizationId}/invoices/${invoiceId}/payments`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
    ),
  voidPayment: (
    organizationId: string,
    invoiceId: string,
    paymentId: string,
    reason: string,
  ) =>
    apiRequest<InvoicePaymentHistoryResponse>(
      `/organizations/${organizationId}/invoices/${invoiceId}/payments/${paymentId}/void`,
      {
        method: 'POST',
        body: JSON.stringify({ reason }),
      },
    ),
};

export const dashboardApi = {
  getSummary: (
    organizationId: string,
    params: {
      startDate?: string;
      endDate?: string;
      groupBy?: DashboardGroupBy;
      signal?: AbortSignal;
    } = {},
  ) => {
    const searchParams = new URLSearchParams();
    if (params.startDate) searchParams.set('startDate', params.startDate);
    if (params.endDate) searchParams.set('endDate', params.endDate);
    if (params.groupBy) searchParams.set('groupBy', params.groupBy);
    const qs = searchParams.toString();
    return apiRequest<DashboardSummaryResponse>(
      `/organizations/${organizationId}/dashboard/summary${qs ? `?${qs}` : ''}`,
      { signal: params.signal },
    );
  },
};
