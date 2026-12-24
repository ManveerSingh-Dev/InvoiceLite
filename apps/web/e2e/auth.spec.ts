import { expect, test } from '@playwright/test';

test.describe('Authentication UI & Route Protection', () => {
  test('redirects unauthenticated /dashboard access to /login', async ({ page }) => {
    await page.goto('/dashboard');
    await expect(page).toHaveURL(/\/login$/);
    await expect(page.getByRole('heading', { name: /Sign in to InvoiceLite/i })).toBeVisible();
  });

  test('renders login and registration forms with client validation and zero JWTs in storage', async ({
    page,
  }) => {
    await page.goto('/login');
    await page.getByRole('button', { name: 'Sign In' }).click();
    await expect(page.getByText('Enter a valid email address')).toBeVisible();

    await page.getByRole('link', { name: 'Create one' }).click();
    await expect(page).toHaveURL(/\/register$/);
    await page.getByRole('button', { name: 'Create Account' }).click();
    await expect(page.getByText('Name must be at least 2 characters')).toBeVisible();

    const storageKeys = await page.evaluate(() => ({
      local: Object.keys(localStorage),
      session: Object.keys(sessionStorage),
    }));
    expect(storageKeys.session).toEqual([]);
    expect(storageKeys.local.some((k) => k.toLowerCase().includes('token'))).toBe(false);
  });
});
