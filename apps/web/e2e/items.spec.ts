import { expect, test } from '@playwright/test';

const ORG_ID = '11111111-1111-4111-8111-111111111111';

async function setupMockItemsApi(
  page: import('@playwright/test').Page,
  permissions = ['item.read', 'item.create', 'item.update', 'item.delete'],
) {
  const store = [
    {
      id: 'i1111111-1111-4111-8111-111111111111',
      organizationId: ORG_ID,
      name: 'Retainer Package',
      description: 'Monthly advisory',
      type: 'SERVICE',
      sku: 'SRV-RET-01',
      unit: 'month',
      unitPrice: '15000.00',
      hsnCode: null,
      sacCode: '998314',
      gstRate: '18.00',
      taxTreatment: 'TAXABLE',
      isTaxInclusive: false,
      status: 'ACTIVE',
      createdAt: '2026-12-24T10:00:00.000Z',
      updatedAt: '2026-12-24T10:00:00.000Z',
    },
  ];

  await page.route('**/api/v1/**', async (route) => {
    const req = route.request();
    const url = new URL(req.url());
    const path = url.pathname;

    if (path === '/api/v1/auth/me') {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          user: {
            id: 'u1',
            name: 'Aarav',
            email: 'aarav@example.com',
            status: 'ACTIVE',
            emailVerifiedAt: null,
            createdAt: '2026-12-24T10:00:00.000Z',
          },
        }),
      });
    }

    if (path === '/api/v1/auth/csrf') {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ csrfToken: 'mock-csrf' }),
      });
    }

    if (path === '/api/v1/organizations') {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify([
          {
            organization: {
              id: ORG_ID,
              name: 'Acme Studio',
              slug: 'acme-studio',
              businessName: null,
              email: null,
              phone: null,
              timezone: 'Asia/Kolkata',
              currency: 'INR',
              countryCode: 'IN',
              status: 'ACTIVE',
              createdAt: '2026-12-24T10:00:00.000Z',
              updatedAt: '2026-12-24T10:00:00.000Z',
            },
            membershipId: 'm1',
            role: { id: 'r1', key: 'OWNER', name: 'Owner', description: null, isSystem: true },
            permissions,
          },
        ]),
      });
    }

    if (path === '/api/v1/organizations/invitations') {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify([]),
      });
    }

    if (path === `/api/v1/organizations/${ORG_ID}/items` && req.method() === 'GET') {
      const search = (url.searchParams.get('search') ?? '').toLowerCase();
      const type = url.searchParams.get('type');
      const status = url.searchParams.get('status');
      const filtered = store.filter((item) => {
        const matchType = !type || item.type === type;
        const matchStatus = !status || item.status === status;
        const matchSearch =
          !search ||
          item.name.toLowerCase().includes(search) ||
          (item.sku ?? '').toLowerCase().includes(search) ||
          (item.hsnCode ?? '').toLowerCase().includes(search) ||
          (item.sacCode ?? '').toLowerCase().includes(search);
        return matchType && matchStatus && matchSearch;
      });
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          items: filtered,
          meta: { total: filtered.length, page: 1, limit: 10, totalPages: 1 },
        }),
      });
    }

    if (path === `/api/v1/organizations/${ORG_ID}/items` && req.method() === 'POST') {
      const body = req.postDataJSON() as Record<string, unknown>;
      const created = {
        id: `i-${store.length + 1}`,
        organizationId: ORG_ID,
        name: String(body.name),
        description: (body.description as string) ?? null,
        type: (body.type as string) ?? 'SERVICE',
        sku: (body.sku as string) ?? null,
        unit: (body.unit as string) ?? 'pcs',
        unitPrice: Number(body.unitPrice).toFixed(2),
        hsnCode: (body.hsnCode as string) ?? null,
        sacCode: (body.sacCode as string) ?? null,
        gstRate: Number(body.gstRate ?? 0).toFixed(2),
        taxTreatment: (body.taxTreatment as string) ?? 'TAXABLE',
        isTaxInclusive: Boolean(body.isTaxInclusive),
        status: (body.status as string) ?? 'ACTIVE',
        createdAt: '2026-12-24T10:00:00.000Z',
        updatedAt: '2026-12-24T10:00:00.000Z',
      };
      store.unshift(created as (typeof store)[number]);
      return route.fulfill({
        status: 201,
        contentType: 'application/json',
        body: JSON.stringify(created),
      });
    }

    if (path.startsWith(`/api/v1/organizations/${ORG_ID}/items/`) && req.method() === 'PATCH') {
      const id = path.split('/').pop()!;
      const body = req.postDataJSON() as Record<string, unknown>;
      const target = store.find((item) => item.id === id);
      if (target) {
        Object.assign(target, body);
        if (body.unitPrice) target.unitPrice = Number(body.unitPrice).toFixed(2);
      }
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(target),
      });
    }

    if (path.startsWith(`/api/v1/organizations/${ORG_ID}/items/`) && req.method() === 'DELETE') {
      const id = path.split('/').pop()!;
      const idx = store.findIndex((item) => item.id === id);
      if (idx >= 0) store.splice(idx, 1);
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ success: true }),
      });
    }

    return route.fulfill({ status: 404, body: '{}' });
  });
}

async function navigateToItems(page: import('@playwright/test').Page) {
  await page.goto('/dashboard');
  await page.getByRole('button', { name: /Acme Studio/i }).click();
  const openMenuBtn = page.getByRole('button', { name: 'Open navigation menu' });
  if (await openMenuBtn.isVisible()) {
    await openMenuBtn.click();
  }
  await page.getByRole('link', { name: 'Items' }).click();
}

test.describe('Items & Service Catalog E2E', () => {
  test('creates product & service, views details, edits, searches/filters, and deletes item', async ({
    page,
  }) => {
    await setupMockItemsApi(page);
    await navigateToItems(page);

    await expect(page).toHaveURL(/\/items$/);
    await expect(page.getByText('Retainer Package').and(page.locator(':visible')).first()).toBeVisible();

    // Validation error on invalid submit
    await page.getByRole('button', { name: /Add Item/i }).click();
    await page.getByRole('button', { name: 'Create Item' }).click();
    await expect(page.getByText('Item name must be at least 2 characters')).toBeVisible();

    // Create a PRODUCT with HSN
    await page.getByLabel(/Item \/ Service Name/i).fill('USB-C Dock');
    await page.getByRole('combobox', { name: 'Type' }).click();
    await page.getByRole('option', { name: 'Product' }).click();
    await page.getByLabel(/Unit Price/i).fill('1499.95');
    await page.getByLabel('HSN Code').fill('847130');
    await page.getByRole('button', { name: 'Create Item' }).click();

    await expect(page.getByText('USB-C Dock').and(page.locator(':visible')).first()).toBeVisible();

    // View details
    const viewBtn = page.getByRole('button', { name: /View USB-C Dock/i });
    if (await viewBtn.isVisible()) {
      await viewBtn.click();
    } else {
      await page.getByRole('button', { name: 'View' }).first().click();
    }
    await expect(page.getByText('847130').and(page.locator(':visible')).first()).toBeVisible();
    await page.keyboard.press('Escape');

    // Edit item
    const editBtn = page.getByRole('button', { name: /Edit USB-C Dock/i });
    if (await editBtn.isVisible()) {
      await editBtn.click();
    } else {
      await page.getByRole('button', { name: 'Edit' }).first().click();
    }
    await page.getByLabel(/Unit Price/i).fill('1599.00');
    await page.getByRole('button', { name: 'Save Changes' }).click();
    await expect(page.getByText('1599.00').and(page.locator(':visible')).first()).toBeVisible();

    // Search
    await page.getByLabel('Search items').fill('USB-C');
    await expect(page.getByText('USB-C Dock').and(page.locator(':visible')).first()).toBeVisible();

    // Delete with confirmation
    const delBtn = page.getByRole('button', { name: /Delete USB-C Dock/i });
    if (await delBtn.isVisible()) {
      await delBtn.click();
    } else {
      await page.getByRole('button', { name: 'Delete' }).first().click();
    }
    await page.getByRole('dialog').getByRole('button', { name: 'Delete' }).click();
    await expect(page.getByText('No matching items found')).toBeVisible();

    const hasOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
    );
    expect(hasOverflow).toBe(false);
  });

  test('hides create, edit, and delete actions when user only has item.read permission', async ({
    page,
  }) => {
    await setupMockItemsApi(page, ['item.read']);
    await navigateToItems(page);

    await expect(page.getByText('Retainer Package').and(page.locator(':visible')).first()).toBeVisible();
    await expect(page.getByRole('button', { name: /Add Item/i })).toHaveCount(0);
    await expect(page.getByRole('button', { name: /Edit/i })).toHaveCount(0);
    await expect(page.getByRole('button', { name: /Delete/i })).toHaveCount(0);
  });
});
