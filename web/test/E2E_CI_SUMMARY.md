### Audio Test Asset Integration

- The file `testingbeat.wav` is now available at `vocahire-coach/web/test/testingbeat.wav` for use in Playwright and API tests.
- Update your Playwright E2E tests and any API route tests that require an audio file to use this path for upload or streaming scenarios.
- Example Playwright usage:

```ts
import path from 'path';
const audioPath = path.resolve(__dirname, 'testingbeat.wav');
await page.setInputFiles('input[type="file"]', audioPath);
```

- Example Jest (API) usage:

```ts
import fs from 'fs';
const audioBuffer = fs.readFileSync(path.resolve(__dirname, '../test/testingbeat.wav'));
// Use audioBuffer in your API test payload
```

- This ensures all automated and manual test flows can reliably use a known-good audio asset for regression and integration testing.

# E2E & CI Integration Summary

## Playwright E2E Coverage

- **Auth Flow:** Sign-up, sign-in, and sign-out are tested for a new user.
- **Dashboard:** Dashboard load and navigation to Interview, Analytics, and Settings are verified.
- **Interview Session:** New interview session start, file upload (simulated), and feedback/results view are covered.

**Test Location:**  
All E2E tests are in `web/test/` and follow the `*.e2e.ts` naming convention.

**Fixtures:**  
A placeholder file is provided at `web/test/fixtures/test-audio.txt` for upload simulation.

## CI Integration

- **Workflow:** `.github/workflows/web.yml`
- **Runs:** On push and PR to `web/**`
- **Steps:**
  - Installs dependencies with pnpm
  - Runs Jest unit tests with coverage (`pnpm --filter web test:ci`)
  - Fails PR if coverage is below 85%
  - Runs Playwright E2E tests (`pnpm --filter web test:e2e`)
  - Uploads Playwright HTML report as artifact

## Coverage Gate

- **Threshold:** 85% line coverage enforced via workflow.
- **Fail Condition:** PRs will fail if coverage drops below threshold.

---

**Manual QA and post-upgrade validation are not included in this phase.**