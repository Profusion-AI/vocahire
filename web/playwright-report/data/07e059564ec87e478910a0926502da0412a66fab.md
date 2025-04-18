# Test info

- Name: Auth Flow >> Sign up, sign in, and sign out
- Location: /Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/test/auth.e2e.ts:4:7

# Error details

```
Error: page.fill: Test timeout of 30000ms exceeded.
Call log:
  - waiting for locator('input[name="email"]')

    at /Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/test/auth.e2e.ts:13:16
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
   3 | test.describe('Auth Flow', () => {
   4 |   test('Sign up, sign in, and sign out', async ({ page }) => {
   5 |     // Use a unique email for this test run
   6 |     const email = 'e2euser+' + Date.now() + '@test.com';
   7 |
   8 |     // Go to sign up page
   9 |     await page.goto('/auth/register');
  10 |     await expect(page).toHaveURL(/.*auth\/register/);
  11 |
  12 |     // Fill registration form (adjust selectors as needed)
> 13 |     await page.fill('input[name="email"]', email);
     |                ^ Error: page.fill: Test timeout of 30000ms exceeded.
  14 |     await page.fill('input[name="password"]', 'E2Etest!123');
  15 |     await page.fill('input[name="confirmPassword"]', 'E2Etest!123');
  16 |     await page.click('button[type="submit"]');
  17 |
  18 |     // Expect redirect to dashboard or sign-in
  19 |     await expect(page).toHaveURL(/dashboard|auth\/signin/);
  20 |
  21 |     // If redirected to sign-in, sign in
  22 |     if (page.url().includes('/auth/signin')) {
  23 |       await page.fill('input[name="email"]', email);
  24 |       await page.fill('input[name="password"]', 'E2Etest!123');
  25 |       await page.click('button[type="submit"]');
  26 |       await expect(page).toHaveURL(/dashboard/);
  27 |     }
  28 |
  29 |     // Dashboard should be visible
  30 |     await expect(page.locator('h1')).toContainText(/dashboard/i);
  31 |
  32 |     // Sign out
  33 |     await page.click('button:has-text("Sign Out"),a:has-text("Sign Out")');
  34 |     await expect(page).toHaveURL(/auth\/signin/);
  35 |   });
  36 | });
```