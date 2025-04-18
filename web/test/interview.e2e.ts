import { test, expect } from '@playwright/test';
import path from 'path';

test.describe('Interview Session Flow', () => {
  test('Start interview, upload file, view feedback', async ({ page }) => {
    // Use a unique email for this test run
    const email = 'e2euser_interview+' + Date.now() + '@test.com';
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

    // Navigate to Interview page
    await page.click('a:has-text("Interview")');
    await expect(page).toHaveURL(/interview/);

    // Start a new interview session
    await page.click('button:has-text("Start Interview")');
    await expect(page).toHaveURL(/interview\/session/);

    // Upload a file (simulate with a small test file)
    const filePath = path.resolve(__dirname, 'fixtures', 'test-audio.txt');
    await page.setInputFiles('input[type="file"]', filePath);

    // Submit/upload
    await page.click('button:has-text("Upload")');

    // Wait for feedback/results page
    await expect(page).toHaveURL(/interview\/results|feedback/);

    // Check for feedback content
    await expect(page.locator('h2')).toContainText(/feedback|results/i);
    await expect(page.locator('text=Improvements')).toBeVisible();
    await expect(page.locator('text=Strengths')).toBeVisible();
  });
});