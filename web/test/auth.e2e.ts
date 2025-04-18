import { test, expect } from '@playwright/test';

test.describe('Auth Flow', () => {
  test('Sign up, sign in, and sign out', async ({ page }) => {
    // Use a unique email for this test run
    const email = 'e2euser+' + Date.now() + '@test.com';

    // Go to sign up page
    await page.goto('/auth/register');
    await expect(page).toHaveURL(/.*auth\/register/);

    // Fill registration form (adjust selectors as needed)
    await page.fill('input[name="email"]', email);
    await page.fill('input[name="password"]', 'E2Etest!123');
    await page.fill('input[name="confirmPassword"]', 'E2Etest!123');
    await page.click('button[type="submit"]');

    // Expect redirect to dashboard or sign-in
    await expect(page).toHaveURL(/dashboard|auth\/signin/);

    // If redirected to sign-in, sign in
    if (page.url().includes('/auth/signin')) {
      await page.fill('input[name="email"]', email);
      await page.fill('input[name="password"]', 'E2Etest!123');
      await page.click('button[type="submit"]');
      await expect(page).toHaveURL(/dashboard/);
    }

    // Dashboard should be visible
    await expect(page.locator('h1')).toContainText(/dashboard/i);

    // Sign out
    await page.click('button:has-text("Sign Out"),a:has-text("Sign Out")');
    await expect(page).toHaveURL(/auth\/signin/);
  });
});