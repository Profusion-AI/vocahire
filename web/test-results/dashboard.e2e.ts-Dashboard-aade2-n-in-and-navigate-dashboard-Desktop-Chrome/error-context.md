# Test info

- Name: Dashboard Navigation >> User can sign in and navigate dashboard
- Location: /Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/test/dashboard.e2e.ts:4:7

# Error details

```
Error: page.fill: Test timeout of 30000ms exceeded.
Call log:
  - waiting for locator('input[name="email"]')

    at /Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/test/dashboard.e2e.ts:11:16
```

# Page snapshot

```yaml
- text: VocaHire
- navigation:
  - link "Dashboard":
    - /url: /dashboard
  - link "Interview Studio":
    - /url: /interview-studio
  - link "Analytics":
    - /url: /analytics
  - link "Settings":
    - /url: /settings
- main:
  - heading "Create your account" [level=2]
  - paragraph: Registration functionality coming soon.
  - link "Back to Sign In":
    - /url: /auth/signin
- alert
- button "Open Next.js Dev Tools":
  - img
```

# Test source

```ts
   1 | import { test, expect } from '@playwright/test';
   2 |
   3 | test.describe('Dashboard Navigation', () => {
   4 |   test('User can sign in and navigate dashboard', async ({ page }) => {
   5 |     // Use a unique email for this test run
   6 |     const email = 'e2euser_dash+' + Date.now() + '@test.com';
   7 |     const password = 'E2Etest!123';
   8 |
   9 |     // Register a new user
  10 |     await page.goto('/auth/register');
> 11 |     await page.fill('input[name="email"]', email);
     |                ^ Error: page.fill: Test timeout of 30000ms exceeded.
  12 |     await page.fill('input[name="password"]', password);
  13 |     await page.fill('input[name="confirmPassword"]', password);
  14 |     await page.click('button[type="submit"]');
  15 |     await expect(page).toHaveURL(/dashboard|auth\/signin/);
  16 |
  17 |     // If redirected to sign-in, sign in
  18 |     if (page.url().includes('/auth/signin')) {
  19 |       await page.fill('input[name="email"]', email);
  20 |       await page.fill('input[name="password"]', password);
  21 |       await page.click('button[type="submit"]');
  22 |       await expect(page).toHaveURL(/dashboard/);
  23 |     }
  24 |
  25 |     // Dashboard should be visible
  26 |     await expect(page.locator('h1')).toContainText(/dashboard/i);
  27 |
  28 |     // Navigate to Interview page
  29 |     await page.click('a:has-text("Interview")');
  30 |     await expect(page).toHaveURL(/interview/);
  31 |
  32 |     // Navigate to Analytics page
  33 |     await page.click('a:has-text("Analytics")');
  34 |     await expect(page).toHaveURL(/analytics/);
  35 |
  36 |     // Navigate to Settings page
  37 |     await page.click('a:has-text("Settings")');
  38 |     await expect(page).toHaveURL(/settings/);
  39 |
  40 |     // Return to Dashboard
  41 |     await page.click('a:has-text("Dashboard")');
  42 |     await expect(page).toHaveURL(/dashboard/);
  43 |   });
  44 | });
```