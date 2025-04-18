# Test info

- Name: Interview Session Flow >> Start interview, upload file, view feedback
- Location: /Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/test/interview.e2e.ts:5:7

# Error details

```
Error: page.fill: Test timeout of 30000ms exceeded.
Call log:
  - waiting for locator('input[name="email"]')

    at /Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/test/interview.e2e.ts:12:16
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
   2 | import path from 'path';
   3 |
   4 | test.describe('Interview Session Flow', () => {
   5 |   test('Start interview, upload file, view feedback', async ({ page }) => {
   6 |     // Use a unique email for this test run
   7 |     const email = 'e2euser_interview+' + Date.now() + '@test.com';
   8 |     const password = 'E2Etest!123';
   9 |
  10 |     // Register a new user
  11 |     await page.goto('/auth/register');
> 12 |     await page.fill('input[name="email"]', email);
     |                ^ Error: page.fill: Test timeout of 30000ms exceeded.
  13 |     await page.fill('input[name="password"]', password);
  14 |     await page.fill('input[name="confirmPassword"]', password);
  15 |     await page.click('button[type="submit"]');
  16 |     await expect(page).toHaveURL(/dashboard|auth\/signin/);
  17 |
  18 |     // If redirected to sign-in, sign in
  19 |     if (page.url().includes('/auth/signin')) {
  20 |       await page.fill('input[name="email"]', email);
  21 |       await page.fill('input[name="password"]', password);
  22 |       await page.click('button[type="submit"]');
  23 |       await expect(page).toHaveURL(/dashboard/);
  24 |     }
  25 |
  26 |     // Navigate to Interview page
  27 |     await page.click('a:has-text("Interview")');
  28 |     await expect(page).toHaveURL(/interview/);
  29 |
  30 |     // Start a new interview session
  31 |     await page.click('button:has-text("Start Interview")');
  32 |     await expect(page).toHaveURL(/interview\/session/);
  33 |
  34 |     // Upload a file (simulate with a small test file)
  35 |     const filePath = path.resolve(__dirname, 'fixtures', 'test-audio.txt');
  36 |     await page.setInputFiles('input[type="file"]', filePath);
  37 |
  38 |     // Submit/upload
  39 |     await page.click('button:has-text("Upload")');
  40 |
  41 |     // Wait for feedback/results page
  42 |     await expect(page).toHaveURL(/interview\/results|feedback/);
  43 |
  44 |     // Check for feedback content
  45 |     await expect(page.locator('h2')).toContainText(/feedback|results/i);
  46 |     await expect(page.locator('text=Improvements')).toBeVisible();
  47 |     await expect(page.locator('text=Strengths')).toBeVisible();
  48 |   });
  49 | });
```