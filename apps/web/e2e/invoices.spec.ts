import { expect, test } from '@playwright/test';

const ORG_ID = '11111111-1111-4111-8111-111111111111';
const CLIENT_ID = 'c1111111-1111-4111-8111-111111111111';
const ITEM_ID = 'i1111111-1111-4111-8111-111111111111';

async function setupMockInvoicesApi(page: import('@playwright/test').Page) {
  const invoices: Array<Record<string, unknown>> = [];
  const paymentsByInvoice = new Map<string, Array<Record<string, unknown>>>();

  function recomputeInvoicePayments(inv: Record<string, unknown>) {
    const id = inv.id as string;
    const list = paymentsByInvoice.get(id) ?? [];
    const total = Number(inv.grandTotal ?? 0);
    const paid = list
      .filter((p) => p.status === 'RECORDED')
      .reduce((acc, p) => acc + Number(p.amount), 0);
    const due = Math.max(0, total - paid);
    inv.paidAmount = paid.toFixed(2);
    inv.outstandingBalance = due.toFixed(2);
    inv.paymentStatus =
      paid > 0 && due <= 0 ? 'PAID' : paid > 0 ? 'PARTIALLY_PAID' : 'UNPAID';
    return {
      invoiceId: id,
      invoiceNumber: inv.invoiceNumber ?? null,
      currency: inv.currency ?? 'INR',
      grandTotal: total.toFixed(2),
      paidAmount: inv.paidAmount,
      outstandingBalance: inv.outstandingBalance,
      paymentStatus: inv.paymentStatus,
      payments: list,
    };
  }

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
            permissions: [
              'client.read',
              'item.read',
              'invoice.read',
              'invoice.create',
              'invoice.update',
              'invoice.delete',
              'invoice.send',
              'payment.read',
              'payment.record',
              'payment.void',
            ],
          },
        ]),
      });
    }

    if (path === '/api/v1/organizations/invitations') {
      return route.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
    }

    if (path === `/api/v1/organizations/${ORG_ID}/clients`) {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          items: [
            {
              id: CLIENT_ID,
              organizationId: ORG_ID,
              name: 'Kiran Enterprises',
              clientType: 'BUSINESS',
              email: 'accounts@kiran.in',
              phone: null,
              alternatePhone: null,
              website: null,
              gstin: '27AAAAA0000A1Z5',
              pan: null,
              billingLine1: 'Mumbai',
              billingLine2: null,
              city: 'Mumbai',
              state: 'Maharashtra',
              stateCode: '27',
              postalCode: '400001',
              countryCode: 'IN',
              notes: null,
              status: 'ACTIVE',
              createdAt: '2026-12-24T10:00:00.000Z',
              updatedAt: '2026-12-24T10:00:00.000Z',
            },
          ],
          meta: { total: 1, page: 1, limit: 100, totalPages: 1 },
        }),
      });
    }

    if (path === `/api/v1/organizations/${ORG_ID}/items`) {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          items: [
            {
              id: ITEM_ID,
              organizationId: ORG_ID,
              name: 'Consulting Hour',
              description: null,
              type: 'SERVICE',
              sku: 'SRV-1',
              unit: 'hrs',
              unitPrice: '1000.00',
              hsnCode: null,
              sacCode: '998314',
              gstRate: '18.00',
              taxTreatment: 'TAXABLE',
              isTaxInclusive: false,
              status: 'ACTIVE',
              createdAt: '2026-12-24T10:00:00.000Z',
              updatedAt: '2026-12-24T10:00:00.000Z',
            },
          ],
          meta: { total: 1, page: 1, limit: 100, totalPages: 1 },
        }),
      });
    }

    if (path === `/api/v1/organizations/${ORG_ID}/invoices/calculate` && req.method() === 'POST') {
      const body = req.postDataJSON() as {
        lineItems: Array<{ quantity: string; unitPrice: string; gstRate: string }>;
      };
      const sub = body.lineItems.reduce(
        (acc, l) => acc + Number(l.quantity) * Number(l.unitPrice),
        0,
      );
      const tax = body.lineItems.reduce(
        (acc, l) => acc + (Number(l.quantity) * Number(l.unitPrice) * Number(l.gstRate)) / 100,
        0,
      );
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          supplyType: 'INTRA_STATE',
          supplierStateCode: '27',
          placeOfSupplyStateCode: '27',
          subtotal: sub.toFixed(2),
          lineDiscountTotal: '0.00',
          invoiceDiscount: '0.00',
          discountTotal: '0.00',
          taxableAmount: sub.toFixed(2),
          cgstTotal: (tax / 2).toFixed(2),
          sgstTotal: (tax / 2).toFixed(2),
          igstTotal: '0.00',
          totalTax: tax.toFixed(2),
          grandTotal: (sub + tax).toFixed(2),
          lineItems: [],
        }),
      });
    }

    if (path === `/api/v1/organizations/${ORG_ID}/invoices` && req.method() === 'GET') {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          items: invoices,
          meta: { total: invoices.length, page: 1, limit: 10, totalPages: 1 },
        }),
      });
    }

    if (path === `/api/v1/organizations/${ORG_ID}/invoices` && req.method() === 'POST') {
      const body = req.postDataJSON() as {
        invoiceDate: string;
        lineItems: Array<{ itemName: string; quantity: string; unitPrice: string; gstRate: string }>;
      };
      const sub = body.lineItems.reduce(
        (acc, l) => acc + Number(l.quantity) * Number(l.unitPrice),
        0,
      );
      const tax = body.lineItems.reduce(
        (acc, l) => acc + (Number(l.quantity) * Number(l.unitPrice) * Number(l.gstRate)) / 100,
        0,
      );
      const created = {
        id: 'inv-1',
        organizationId: ORG_ID,
        clientId: CLIENT_ID,
        invoiceNumber: null,
        invoiceDate: body.invoiceDate,
        dueDate: null,
        status: 'DRAFT',
        currency: 'INR',
        supplierStateCode: '27',
        supplierGstinSnapshot: '27ABCDE1234F1Z5',
        supplierNameSnapshot: 'Acme Studio Pvt Ltd',
        placeOfSupplyStateCode: '27',
        supplyType: 'INTRA_STATE',
        clientNameSnapshot: 'Kiran Enterprises',
        clientGstinSnapshot: '27AAAAA0000A1Z5',
        clientEmailSnapshot: 'accounts@kiran.in',
        clientAddressSnapshot: 'Mumbai, Maharashtra (27), 400001, IN',
        subtotal: sub.toFixed(2),
        lineDiscountTotal: '0.00',
        invoiceDiscount: '0.00',
        discountTotal: '0.00',
        taxableAmount: sub.toFixed(2),
        cgstTotal: (tax / 2).toFixed(2),
        sgstTotal: (tax / 2).toFixed(2),
        igstTotal: '0.00',
        totalTax: tax.toFixed(2),
        grandTotal: (sub + tax).toFixed(2),
        paidAmount: '0.00',
        outstandingBalance: (sub + tax).toFixed(2),
        paymentStatus: 'UNPAID',
        notes: null,
        termsAndConditions: null,
        finalizedAt: null,
        cancelledAt: null,
        cancellationReason: null,
        createdById: 'u1',
        createdAt: '2026-12-24T10:00:00.000Z',
        updatedAt: '2026-12-24T10:00:00.000Z',
        lineItems: body.lineItems.map((l, idx) => ({
          id: `line-${idx}`,
          invoiceId: 'inv-1',
          itemId: ITEM_ID,
          itemName: l.itemName,
          itemDescription: null,
          itemType: 'SERVICE',
          hsnSacCode: '998314',
          unit: 'hrs',
          quantity: Number(l.quantity).toFixed(3),
          unitPrice: Number(l.unitPrice).toFixed(2),
          grossAmount: (Number(l.quantity) * Number(l.unitPrice)).toFixed(2),
          discountPercent: '0.00',
          discountAmount: '0.00',
          taxableAmount: (Number(l.quantity) * Number(l.unitPrice)).toFixed(2),
          gstRate: Number(l.gstRate).toFixed(2),
          taxTreatment: 'TAXABLE',
          isTaxInclusive: false,
          cgstAmount: '90.00',
          sgstAmount: '90.00',
          igstAmount: '0.00',
          totalTax: '180.00',
          totalAmount: (Number(l.quantity) * Number(l.unitPrice) * 1.18).toFixed(2),
          sortOrder: idx,
        })),
      };
      invoices.unshift(created);
      return route.fulfill({
        status: 201,
        contentType: 'application/json',
        body: JSON.stringify(created),
      });
    }

    if (path === `/api/v1/organizations/${ORG_ID}/invoices/inv-1` && req.method() === 'PATCH') {
      const target = invoices[0]!;
      target.grandTotal = '3540.00';
      target.outstandingBalance = '3540.00';
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(target),
      });
    }

    if (
      path === `/api/v1/organizations/${ORG_ID}/invoices/inv-1/finalize` &&
      req.method() === 'POST'
    ) {
      const target = invoices[0]!;
      target.status = 'ISSUED';
      target.invoiceNumber = 'INV-2026-27-0001';
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(target),
      });
    }

    if (
      path === `/api/v1/organizations/${ORG_ID}/invoices/inv-1/pdf` &&
      req.method() === 'GET'
    ) {
      const isDownload = url.searchParams.get('download') === 'true';
      const pdfBytes = Buffer.from(
        '%PDF-1.4\n1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n2 0 obj\n<< /Type /Pages /Kids [] /Count 0 >>\nendobj\ntrailer\n<< /Root 1 0 R >>\n%%EOF',
        'ascii',
      );
      return route.fulfill({
        status: 200,
        contentType: 'application/pdf',
        headers: {
          'Content-Disposition': `${isDownload ? 'attachment' : 'inline'}; filename="INV-2026-27-0001.pdf"`,
        },
        body: pdfBytes,
      });
    }

    if (
      path === `/api/v1/organizations/${ORG_ID}/invoices/inv-1/payments` &&
      req.method() === 'GET'
    ) {
      const target = invoices[0]!;
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(recomputeInvoicePayments(target)),
      });
    }

    if (
      path === `/api/v1/organizations/${ORG_ID}/invoices/inv-1/payments` &&
      req.method() === 'POST'
    ) {
      const body = req.postDataJSON() as {
        amount: string;
        paymentDate: string;
        paymentMethod: string;
        referenceNumber?: string;
        notes?: string;
      };
      const target = invoices[0]!;
      const list = paymentsByInvoice.get('inv-1') ?? [];
      list.unshift({
        id: `pmt-${list.length + 1}`,
        organizationId: ORG_ID,
        invoiceId: 'inv-1',
        amount: Number(body.amount).toFixed(2),
        paymentDate: body.paymentDate,
        paymentMethod: body.paymentMethod,
        referenceNumber: body.referenceNumber ?? null,
        notes: body.notes ?? null,
        status: 'RECORDED',
        voidReason: null,
        voidedAt: null,
        voidedById: null,
        voidedByName: null,
        createdById: 'u1',
        createdByName: 'Aarav',
        createdAt: '2026-12-24T10:00:00.000Z',
        updatedAt: '2026-12-24T10:00:00.000Z',
      });
      paymentsByInvoice.set('inv-1', list);
      return route.fulfill({
        status: 201,
        contentType: 'application/json',
        body: JSON.stringify(recomputeInvoicePayments(target)),
      });
    }

    if (
      path.startsWith(`/api/v1/organizations/${ORG_ID}/invoices/inv-1/payments/`) &&
      path.endsWith('/void') &&
      req.method() === 'POST'
    ) {
      const pmtId = path.split('/').at(-2)!;
      const body = req.postDataJSON() as { reason: string };
      const target = invoices[0]!;
      const list = paymentsByInvoice.get('inv-1') ?? [];
      const pmt = list.find((p) => p.id === pmtId);
      if (pmt) {
        pmt.status = 'VOIDED';
        pmt.voidReason = body.reason;
      }
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(recomputeInvoicePayments(target)),
      });
    }

    if (
      path === `/api/v1/organizations/${ORG_ID}/invoices/inv-1/cancel` &&
      req.method() === 'POST'
    ) {
      const body = req.postDataJSON() as { reason: string };
      const target = invoices[0]!;
      target.status = 'CANCELLED';
      target.cancellationReason = body.reason;
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(target),
      });
    }

    return route.fulfill({ status: 404, body: '{}' });
  });
}

test.describe('Invoices & GST E2E', () => {
  test('creates draft with multiple line items, edits draft, finalizes, views read-only, and cancels invoice', async ({
    page,
  }) => {
    await setupMockInvoicesApi(page);

    await page.goto('/dashboard');
    await page.getByRole('button', { name: /Acme Studio/i }).click();
    const openMenuBtn = page.getByRole('button', { name: 'Open navigation menu' });
    if (await openMenuBtn.isVisible()) {
      await openMenuBtn.click();
    }
    await page.getByRole('link', { name: 'Invoices' }).click();

    await expect(page).toHaveURL(/\/invoices$/);

    // Create draft invoice with 2 line items
    await page.getByRole('button', { name: /New Invoice/i }).click();
    await page.getByRole('combobox', { name: /Client/i }).click();
    await page.getByRole('option', { name: /Kiran Enterprises/i }).click();

    await page.getByLabel('Item Name *').first().fill('Consulting Hour');
    await page.getByLabel('Unit Price *').first().fill('1000.00');

    await page.getByRole('button', { name: 'Add Line' }).click();
    await page.getByLabel('Item Name *').nth(1).fill('Setup Fee');
    await page.getByLabel('Unit Price *').nth(1).fill('1000.00');

    await expect(page.getByText('INR 2360.00')).toBeVisible();
    await page.getByRole('button', { name: 'Save Draft' }).click();

    await expect(page.getByText('Kiran Enterprises').and(page.locator(':visible')).first()).toBeVisible();

    // Edit draft
    const editBtn = page.getByRole('button', { name: 'Edit Draft' });
    if (await editBtn.isVisible()) {
      await editBtn.click();
    } else {
      await page.getByRole('button', { name: 'Edit' }).first().click();
    }
    await page.getByRole('button', { name: 'Update Draft' }).click();
    await expect(page.getByText('3540.00').and(page.locator(':visible')).first()).toBeVisible();

    // Finalize invoice
    const finBtn = page.getByRole('button', { name: 'Finalize Invoice' });
    if (await finBtn.isVisible()) {
      await finBtn.click();
    } else {
      await page.getByRole('button', { name: 'Finalize' }).first().click();
    }
    await page.getByRole('button', { name: 'Confirm Finalize' }).click();
    await expect(page.getByText('INV-2026-27-0001').and(page.locator(':visible')).first()).toBeVisible();

    // View finalized invoice -> verify Edit Draft is not present, preview & download PDF
    const viewBtn = page.getByRole('button', { name: /View INV-2026-27-0001/i });
    if (await viewBtn.isVisible()) {
      await viewBtn.click();
    } else {
      await page.getByRole('button', { name: 'View' }).first().click();
    }
    const dialog = page.getByRole('dialog');
    await expect(dialog.getByRole('button', { name: 'Edit Draft' })).toHaveCount(0);

    await dialog.getByRole('button', { name: 'Preview PDF' }).click();
    await expect(dialog.locator('iframe[title*="PDF Preview"]')).toBeVisible();
    await expect(dialog.getByRole('link', { name: /Open in Tab/i })).toBeVisible();

    const [download] = await Promise.all([
      page.waitForEvent('download'),
      dialog.getByRole('button', { name: 'Download PDF' }).click(),
    ]);
    expect(download.suggestedFilename()).toBe('INV-2026-27-0001.pdf');

    // Record partial payment (1000.00), test overpayment validation, then pay remaining (2540.00) -> PAID, then void one
    await dialog.getByRole('button', { name: 'Record Payment' }).click();
    await page.getByLabel(/Amount/i).fill('5000.00');
    await page.getByRole('button', { name: 'Save Payment' }).click();
    await expect(page.getByText(/cannot exceed outstanding balance/i)).toBeVisible();

    await page.getByLabel(/Amount/i).fill('1000.00');
    await page.getByRole('button', { name: 'Save Payment' }).click();
    await expect(dialog.getByText('PARTIALLY PAID')).toBeVisible();

    await dialog.getByRole('button', { name: 'Record Payment' }).click();
    await page.getByLabel(/Amount/i).fill('2540.00');
    await page.getByRole('button', { name: 'Save Payment' }).click();
    await expect(dialog.getByText('PAID', { exact: true }).first()).toBeVisible();

    await dialog.getByRole('button', { name: 'Void' }).first().click();
    await page.getByLabel(/Void Reason/i).fill('Duplicate payment entry');
    await page.getByRole('button', { name: 'Confirm Void' }).click();
    await expect(dialog.getByText('VOIDED')).toBeVisible();
    await expect(dialog.getByText('PARTIALLY PAID')).toBeVisible();

    await page.keyboard.press('Escape');

    // Cancel invoice
    const cancelBtn = page.getByRole('button', { name: 'Cancel Invoice' });
    if (await cancelBtn.isVisible()) {
      await cancelBtn.click();
    } else {
      await page.getByRole('button', { name: 'Cancel' }).first().click();
    }
    await page.getByLabel(/Cancellation Reason/i).fill('Client requested revision');
    await page.getByRole('button', { name: 'Confirm Cancel' }).click();
    await expect(page.getByText('CANCELLED').and(page.locator(':visible')).first()).toBeVisible();

    const hasOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
    );
    expect(hasOverflow).toBe(false);
  });
});
