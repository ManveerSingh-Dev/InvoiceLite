import { expect, test } from '@playwright/test';

const ORG_ID = '11111111-1111-4111-8111-111111111111';

function buildMockClientsApi(permissions: string[]) {
  const clients = [
    {
      id: 'c1111111-1111-4111-8111-111111111111',
      organizationId: ORG_ID,
      name: 'Kiran Enterprises',
      clientType: 'BUSINESS',
      email: 'accounts@kiran.in',
      phone: '+91 9820012345',
      alternatePhone: null,
      website: 'https://kiran.in',
      gstin: '27ABCDE1234F1Z5',
      pan: 'ABCDE1234F',
      billingLine1: '401 Linking Road',
      billingLine2: 'Bandra West',
      city: 'Mumbai',
      state: 'Maharashtra',
      stateCode: '27',
      postalCode: '400050',
      countryCode: 'IN',
      notes: 'Net 15',
      status: 'ACTIVE',
      createdAt: '2026-12-24T10:00:00.000Z',
      updatedAt: '2026-12-24T10:00:00.000Z',
    },
  ];
  return clients;
}

async function setupMockApi(
  page: import('@playwright/test').Page,
  permissions = ['client.read', 'client.create', 'client.update', 'client.delete'],
) {
  const store = buildMockClientsApi(permissions);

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

    if (path === `/api/v1/organizations/${ORG_ID}/clients` && req.method() === 'GET') {
      const search = (url.searchParams.get('search') ?? '').toLowerCase();
      const status = url.searchParams.get('status');
      const filtered = store.filter((c) => {
        const matchStatus = !status || c.status === status;
        const matchSearch =
          !search ||
          c.name.toLowerCase().includes(search) ||
          (c.email ?? '').toLowerCase().includes(search) ||
          (c.gstin ?? '').toLowerCase().includes(search);
        return matchStatus && matchSearch;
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

    if (path === `/api/v1/organizations/${ORG_ID}/clients` && req.method() === 'POST') {
      const body = req.postDataJSON() as Record<string, string>;
      const created = {
        id: 'c2222222-2222-4222-8222-222222222222',
        organizationId: ORG_ID,
        name: body.name,
        clientType: body.clientType ?? 'BUSINESS',
        email: body.email ?? null,
        phone: body.phone ?? null,
        alternatePhone: null,
        website: null,
        gstin: body.gstin ?? null,
        pan: body.pan ?? null,
        billingLine1: body.billingLine1 ?? null,
        billingLine2: null,
        city: body.city ?? null,
        state: body.state ?? null,
        stateCode: body.stateCode ?? null,
        postalCode: body.postalCode ?? null,
        countryCode: body.countryCode ?? 'IN',
        notes: null,
        status: body.status ?? 'ACTIVE',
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

    if (path.startsWith(`/api/v1/organizations/${ORG_ID}/clients/`) && req.method() === 'PATCH') {
      const id = path.split('/').pop()!;
      const body = req.postDataJSON() as Record<string, string>;
      const target = store.find((c) => c.id === id);
      if (target) {
        Object.assign(target, body);
      }
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(target),
      });
    }

    if (path.startsWith(`/api/v1/organizations/${ORG_ID}/clients/`) && req.method() === 'DELETE') {
      const id = path.split('/').pop()!;
      const idx = store.findIndex((c) => c.id === id);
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

async function navigateToClients(page: import('@playwright/test').Page) {
  await page.goto('/dashboard');
  await page.getByRole('button', { name: /Acme Studio/i }).click();
  const openMenuBtn = page.getByRole('button', { name: 'Open navigation menu' });
  if (await openMenuBtn.isVisible()) {
    await openMenuBtn.click();
  }
  await page.getByRole('link', { name: 'Clients' }).click();
}

test.describe('Clients Management E2E', () => {
  test('navigates to Clients, validates form, creates, views, edits, searches, and deletes a client', async ({
    page,
  }) => {
    await setupMockApi(page);
    await navigateToClients(page);

    await expect(page).toHaveURL(/\/clients$/);
    await expect(page.getByText('Kiran Enterprises').and(page.locator(':visible')).first()).toBeVisible();

    // Validation error on empty submit
    await page.getByRole('button', { name: /Add Client/i }).click();
    await page.getByRole('button', { name: 'Create Client' }).click();
    await expect(page.getByText('Client name must be at least 2 characters')).toBeVisible();

    // Create new client
    await page.getByLabel(/Client \/ Business Name/i).fill('Mehta Traders');
    await page.getByLabel('Email').fill('billing@mehta.in');
    await page.getByLabel('City').fill('Pune');
    await page.getByRole('button', { name: 'Create Client' }).click();

    await expect(page.getByText('Mehta Traders').and(page.locator(':visible')).first()).toBeVisible();

    // View details
    const viewBtn = page.getByRole('button', { name: /View Mehta Traders/i });
    if (await viewBtn.isVisible()) {
      await viewBtn.click();
    } else {
      await page.getByRole('button', { name: 'View' }).first().click();
    }
    await expect(page.getByText('billing@mehta.in').and(page.locator(':visible')).first()).toBeVisible();
    await page.keyboard.press('Escape');

    // Edit client
    const editBtn = page.getByRole('button', { name: /Edit Mehta Traders/i });
    if (await editBtn.isVisible()) {
      await editBtn.click();
    } else {
      await page.getByRole('button', { name: 'Edit' }).first().click();
    }
    await page.getByLabel('City').fill('Nashik');
    await page.getByRole('button', { name: 'Save Changes' }).click();
    await expect(page.getByText('Nashik').and(page.locator(':visible')).first()).toBeVisible();

    // Search
    await page.getByLabel('Search clients').fill('Mehta');
    await expect(page.getByText('Mehta Traders').and(page.locator(':visible')).first()).toBeVisible();

    // Delete with confirmation
    const delBtn = page.getByRole('button', { name: /Delete Mehta Traders/i });
    if (await delBtn.isVisible()) {
      await delBtn.click();
    } else {
      await page.getByRole('button', { name: 'Delete' }).first().click();
    }
    await page.getByRole('dialog').getByRole('button', { name: 'Delete' }).click();
    await expect(page.getByText('No matching clients found')).toBeVisible();

    // Responsive check (no horizontal overflow)
    const hasOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
    );
    expect(hasOverflow).toBe(false);
  });

  test('hides create, edit, and delete actions when user only has client.read permission', async ({
    page,
  }) => {
    await setupMockApi(page, ['client.read']);
    await navigateToClients(page);

    await expect(page.getByText('Kiran Enterprises').and(page.locator(':visible')).first()).toBeVisible();
    await expect(page.getByRole('button', { name: /Add Client/i })).toHaveCount(0);
    await expect(page.getByRole('button', { name: /Edit/i })).toHaveCount(0);
    await expect(page.getByRole('button', { name: /Delete/i })).toHaveCount(0);
  });
});
