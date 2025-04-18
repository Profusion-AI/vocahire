import { test, expect } from '@playwright/test';

test.describe('Dashboard Navigation', () => {
  test('User can sign in and navigate dashboard', async ({ page }) => {
    // Use a unique email for this test run
    const email = 'e2euser_dash+' + Date.now() + '@test.com';
    const password = 'E2Etest!123';

    // Register a new user
    await page.goto('/auth/register');
    await page.fill('input[name="email"]', email);
    await page.fill('input[name="password"]', password);
    await page.fill('input[name="confirmPassword"]', password);
    await page.click('button[type="submit"]');
    await expect(page).toHaveURL(/dashboard|auth\/signin/);

    // If redirected to sign-in, sign in
    if (page.url().includes('/auth/signin')) {
      await page.fill('input[name="email"]', email);
      await page.fill('input[name="password"]', password);
      await page.click('button[type="submit"]');
      await expect(page).toHaveURL(/dashboard/);
    }

    // Dashboard should be visible
    await expect(page.locator('h1')).toContainText(/dashboard/i);

    // Navigate to Interview page
    await page.click('a:has-text("Interview")');
    await expect(page).toHaveURL(/interview/);

    // Navigate to Analytics page
    await page.click('a:has-text("Analytics")');
    await expect(page).toHaveURL(/analytics/);

    // Navigate to Settings page
    await page.click('a:has-text("Settings")');
    await expect(page).toHaveURL(/settings/);

    // Return to Dashboard
    await page.click('a:has-text("Dashboard")');
    await expect(page).toHaveURL(/dashboard/);
  });
});