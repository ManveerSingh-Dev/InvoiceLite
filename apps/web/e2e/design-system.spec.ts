import { expect, test } from '@playwright/test';

test.describe('Design System & Application Shell', () => {
  test('supports Light, Dark, and System themes with persistence and OS preference tracking', async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme: 'light' });
    await page.goto('/');

    const html = page.locator('html');
    await expect(html).not.toHaveClass(/dark/);

    // System mode responds to OS preference changes
    await page.emulateMedia({ colorScheme: 'dark' });
    await expect(html).toHaveClass(/dark/);

    // Manual Light selection overrides OS dark preference and persists across reload
    await page.getByRole('button', { name: /Theme mode:/i }).click();
    await page.getByRole('menuitemradio', { name: 'Light' }).click();
    await expect(html).not.toHaveClass(/dark/);

    await page.reload();
    await expect(html).not.toHaveClass(/dark/);

    // Manual Dark selection persists across reload without light-mode flash
    await page.getByRole('button', { name: /Theme mode:/i }).click();
    await page.getByRole('menuitemradio', { name: 'Dark' }).click();
    await expect(html).toHaveClass(/dark/);

    await page.reload();
    await expect(html).toHaveClass(/dark/);
    const storedTheme = await page.evaluate(() => localStorage.getItem('invoicelite.theme'));
    expect(storedTheme).toBe('dark');
  });

  test('supports independent festive overlays without blocking UI interactions', async ({
    page,
  }) => {
    await page.goto('/');

    await page.getByRole('button', { name: /Festive overlay:/i }).click();
    await page.getByRole('menuitemradio', { name: /Diwali Lights/i }).click();

    const overlay = page.locator('[data-festive-overlay="diwali"]');
    await expect(overlay).toBeVisible();

    // Switching theme does not clear or couple with festive overlay
    await page.getByRole('button', { name: /Theme mode:/i }).click();
    await page.getByRole('menuitemradio', { name: 'Dark' }).click();
    await expect(overlay).toBeVisible();

    // Interactive controls still work while overlay is active
    await page.getByRole('button', { name: 'Trigger Toast' }).click();
    await expect(page.getByRole('status')).toContainText('Design System Ready');

    // Can disable overlay back to None
    await page.getByRole('button', { name: /Festive overlay:/i }).click();
    await page.getByRole('menuitemradio', { name: /None \(Default\)/i }).click();
    await expect(overlay).toHaveCount(0);
  });

  test('supports keyboard navigation, Dialog Escape close, and Tooltip', async ({ page }) => {
    await page.goto('/');

    // Tooltip appears on hover/focus of theme trigger
    const themeBtn = page.getByRole('button', { name: /Theme mode:/i });
    await themeBtn.focus();
    await expect(page.getByRole('tooltip')).toContainText('Switch theme');

    // Dialog opens and closes via Escape key
    await page.getByRole('button', { name: 'Open Dialog' }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(dialog).toHaveCount(0);
  });

  test('renders mobile drawer and avoids horizontal overflow across viewports', async ({
    page,
  }) => {
    // Mobile viewport
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');

    const openMenuBtn = page.getByRole('button', { name: 'Open navigation menu' });
    await expect(openMenuBtn).toBeVisible();
    await openMenuBtn.click();

    const mobileNav = page.getByRole('dialog', { name: 'Mobile navigation' });
    await expect(mobileNav).toBeVisible();
    await page.getByRole('button', { name: 'Close navigation menu' }).click();
    await expect(mobileNav).toHaveCount(0);

    const mobileOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
    );
    expect(mobileOverflow).toBe(false);

    // Tablet viewport
    await page.setViewportSize({ width: 768, height: 1024 });
    const tabletOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
    );
    expect(tabletOverflow).toBe(false);

    // Desktop viewport
    await page.setViewportSize({ width: 1280, height: 800 });
    await expect(page.getByRole('complementary', { name: 'Primary navigation' })).toBeVisible();
    const desktopOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
    );
    expect(desktopOverflow).toBe(false);
  });
});
