import { expect, test } from '@playwright/test';

const ORG_ID = '11111111-1111-4111-8111-111111111111';

test.describe('Dashboard & Business Analytics E2E', () => {
  test('renders KPIs, updates on date preset/custom changes, handles error/retry and empty states without overflow', async ({
    page,
  }) => {
    let mode: 'normal' | 'empty' | 'error' = 'normal';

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
                businessName: 'Acme Studio Pvt Ltd',
                email: null,
                phone: null,
                timezone: 'Asia/Kolkata',
                currency: 'INR',
                countryCode: 'IN',
                stateCode: '27',
                gstin: '27ABCDE1234F1Z5',
                status: 'ACTIVE',
                createdAt: '2026-12-24T10:00:00.000Z',
                updatedAt: '2026-12-24T10:00:00.000Z',
              },
              membershipId: 'm1',
              role: { id: 'r1', key: 'OWNER', name: 'Owner', description: null, isSystem: true },
              permissions: ['report.read', 'organization.read'],
            },
          ]),
        });
      }

      if (path === '/api/v1/organizations/invitations') {
        return route.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
      }

      if (path === `/api/v1/organizations/${ORG_ID}/dashboard/summary`) {
        if (mode === 'error') {
          return route.fulfill({
            status: 500,
            contentType: 'application/json',
            body: JSON.stringify({ message: 'Analytics temporarily unavailable' }),
          });
        }
        if (mode === 'empty') {
          return route.fulfill({
            status: 200,
            contentType: 'application/json',
            body: JSON.stringify({
              organizationId: ORG_ID,
              currency: 'INR',
              timezone: 'Asia/Kolkata',
              startDate: url.searchParams.get('startDate') ?? '2026-12-01',
              endDate: url.searchParams.get('endDate') ?? '2026-12-24',
              groupBy: 'day',
              kpis: {
                totalInvoiced: '0.00',
                totalReceived: '0.00',
                outstandingAmount: '0.00',
                overdueAmount: '0.00',
                overdueCount: 0,
                totalInvoicesCount: 0,
                paidInvoicesCount: 0,
              },
              invoicedVsReceived: [],
              paymentStatusDistribution: [
                { status: 'UNPAID', count: 0, totalAmount: '0.00', outstandingAmount: '0.00' },
                { status: 'PARTIALLY_PAID', count: 0, totalAmount: '0.00', outstandingAmount: '0.00' },
                { status: 'PAID', count: 0, totalAmount: '0.00', outstandingAmount: '0.00' },
              ],
              outstandingBreakdown: {
                notYetDueAmount: '0.00',
                notYetDueCount: 0,
                overdueAmount: '0.00',
                overdueCount: 0,
              },
              topClients: [],
              recentActivity: [],
            }),
          });
        }

        const isFy = url.searchParams.get('startDate')?.endsWith('04-01');
        return route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            organizationId: ORG_ID,
            currency: 'INR',
            timezone: 'Asia/Kolkata',
            startDate: url.searchParams.get('startDate') ?? '2026-12-01',
            endDate: url.searchParams.get('endDate') ?? '2026-12-24',
            groupBy: isFy ? 'month' : 'day',
            kpis: {
              totalInvoiced: isFy ? '125000.00' : '3540.00',
              totalReceived: isFy ? '90000.00' : '2860.00',
              outstandingAmount: '680.00',
              overdueAmount: '680.00',
              overdueCount: 1,
              totalInvoicesCount: isFy ? 12 : 2,
              paidInvoicesCount: isFy ? 10 : 1,
            },
            invoicedVsReceived: [
              {
                period: '2026-12-01',
                label: isFy ? 'Dec 26' : '01 Dec',
                invoiced: isFy ? '125000.00' : '3540.00',
                received: isFy ? '90000.00' : '2860.00',
              },
            ],
            paymentStatusDistribution: [
              { status: 'UNPAID', count: 0, totalAmount: '0.00', outstandingAmount: '0.00' },
              { status: 'PARTIALLY_PAID', count: 1, totalAmount: '1180.00', outstandingAmount: '680.00' },
              { status: 'PAID', count: 1, totalAmount: '2360.00', outstandingAmount: '0.00' },
            ],
            outstandingBreakdown: {
              notYetDueAmount: '0.00',
              notYetDueCount: 0,
              overdueAmount: '680.00',
              overdueCount: 1,
            },
            topClients: [
              {
                clientId: 'c1',
                clientName: 'Kiran Enterprises',
                invoicedAmount: isFy ? '125000.00' : '3540.00',
                paidAmount: isFy ? '90000.00' : '2860.00',
                invoiceCount: isFy ? 12 : 2,
              },
            ],
            recentActivity: [
              {
                id: 'act-1',
                type: 'PAYMENT_RECORDED',
                timestamp: '2026-12-16T10:00:00.000Z',
                title: 'Payment recorded (UPI)',
                description: 'INV-2026-27-0002 · Kiran Enterprises',
                amount: '2360.00',
              },
            ],
          }),
        });
      }

      return route.fulfill({ status: 404, body: '{}' });
    });

    await page.goto('/dashboard');
    await page.getByRole('button', { name: /Acme Studio/i }).click();

    await expect(page.getByRole('heading', { name: 'Business Dashboard' })).toBeVisible();
    await expect(page.getByText('₹3,540.00').first()).toBeVisible();
    await expect(page.getByText('₹2,860.00').first()).toBeVisible();
    await expect(page.getByText('Kiran Enterprises').first()).toBeVisible();

    // Switch to This financial year -> updates KPIs
    await page.getByRole('combobox', { name: 'Date Range' }).click();
    await page.getByRole('option', { name: 'This financial year' }).click();
    await expect(page.getByText('₹1,25,000.00').first()).toBeVisible();

    // Custom date range validation
    await page.getByRole('combobox', { name: 'Date Range' }).click();
    await page.getByRole('option', { name: 'Custom range' }).click();
    await page.getByLabel('Start Date').fill('2026-12-25');
    await page.getByLabel('End Date').fill('2026-12-01');
    await expect(page.getByText('Start date cannot be after end date.')).toBeVisible();

    // Error state & Retry -> Empty state
    mode = 'error';
    await page.getByLabel('Start Date').fill('2026-12-01');
    await expect(page.getByText('Analytics temporarily unavailable')).toBeVisible();

    mode = 'empty';
    await page.getByRole('button', { name: 'Retry' }).click();
    await expect(
      page.getByText('No issued invoices or recorded payments in the selected period.'),
    ).toBeVisible();

    const hasOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
    );
    expect(hasOverflow).toBe(false);
  });
});
