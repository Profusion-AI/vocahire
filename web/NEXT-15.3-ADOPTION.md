# Next.js 15.3 Feature Adoption – Evaluation & Implementation

_Last updated: 2025-04-17_

## 1. Turbopack for Builds (Staging)

- **Status:** Documented, not enabled by default.
- **How to enable:**  
  Add the environment variable when building for staging:
  ```
  NEXT_BUILD_TURBOPACK=1 next build
  ```
  See [Next.js Turbopack docs](https://nextjs.org/docs/app/building-your-application/configuring/turbopack).
- **Reasoning:**  
  Turbopack is not yet production-critical. Enable for staging only to compare build performance.
- **Implementation:**  
  - Added a comment in `next.config.ts` to document the correct approach.
  - No code changes required; enable via environment variable.

---

## 2. `instrumentation-client.ts` for Analytics/Monitoring

- **Status:** Implemented (minimal).
- **File:** `vocahire-coach/web/instrumentation-client.ts`
- **Details:**  
  - Provides a `register()` function that logs navigation events as a placeholder.
  - Ready for extension with real analytics/monitoring logic.
  - See [Next.js instrumentation docs](https://nextjs.org/docs/app/building-your-application/optimizing/instrumentation).

---

## 3. New Navigation Hooks (`useLinkStatus`, `onNavigate`)

- **Status:** Evaluated, not adopted (type support missing).
- **Details:**  
  - Attempted to use `useLinkStatus` in `src/components/navigation/MainNavigation.tsx`.
  - The hook is not available in the current Next.js type definitions (`next/navigation`).
  - Left a code comment referencing the official docs for future adoption.
  - No functional changes made to navigation at this time.

---

## 4. Issues & Notes

- **Turbopack:**  
  - TypeScript error if attempting to enable via `next.config.ts` (`turbopack.enabled` is not a valid config property).
  - Must use the environment variable approach.

- **Navigation Hooks:**  
  - Awaiting type support in the installed Next.js version/types.
  - No user-facing impact; navigation remains as before.

---

## 5. Summary

- Turbopack is ready for staging builds via env var.
- Analytics instrumentation is scaffolded and ready for extension.
- Navigation hooks are not yet available for use; documented for future upgrade.
- No breaking changes introduced.