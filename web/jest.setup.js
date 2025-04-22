<<<<<<< HEAD
// Import this to extend Jest matchers with DOM-specific matchers
import '@testing-library/jest-dom';

// Mock Next.js router
jest.mock('next/navigation', () => ({
  ...jest.requireActual('next/navigation'),
  useRouter: jest.fn(() => ({
    push: jest.fn(),
    back: jest.fn(),
    forward: jest.fn(),
    refresh: jest.fn(),
    replace: jest.fn(),
    prefetch: jest.fn(),
  })),
  usePathname: jest.fn(() => '/'),
  useParams: jest.fn(() => ({})),
  useSearchParams: jest.fn(() => ({ get: jest.fn() })),
}));

// Set up globals for animations
global.requestAnimationFrame = function(callback) {
  return setTimeout(callback, 0);
};

global.cancelAnimationFrame = function(id) {
  clearTimeout(id);
};

// Mock IntersectionObserver
global.IntersectionObserver = class IntersectionObserver {
  constructor(callback) {
    this.callback = callback;
  }
  disconnect() {
    return null;
  }
  observe() {
    return null;
  }
  takeRecords() {
    return null;
  }
  unobserve() {
    return null;
  }
};

// Mock window.fetch
global.fetch = jest.fn();

// Reset mocks before each test
beforeEach(() => {
  jest.clearAllMocks();
});
=======
/**
 * Polyfills web APIs (TextEncoder, TextDecoder, ReadableStream, fetch, Request, Response, Headers)
 * for Node-based Jest tests to ensure compatibility with browser-like environments.
 */

// Ensure that global TextEncoder/TextDecoder exist before other polyfills that
// rely on them (e.g. `undici`'s WHATWG `fetch` implementation) are imported.
// Node < 21 does not expose these in the global scope by default when running
// inside Jest, so we manually wire them up from the built‑in `util` module **first**.

// Setup web‑APIs that JSDOM / the Node test runtime are missing.
import { TextEncoder, TextDecoder } from 'util';
import 'web-streams-polyfill/polyfill';

global.TextEncoder = TextEncoder;
global.TextDecoder = TextDecoder;

// Provide a WHATWG‑compatible `fetch` implementation if the environment does
// not already expose one. We defer the `require('undici')` call until *after*
// the encoder/decoder have been installed so that Undici can rely on them.
// Modern versions of Node expose a stable WHATWG `fetch` implementation out of
// the box (enabled by default from Node 18).  If you intend to support older
// Node LTS releases you could fall back to a polyfill such as `undici` here.
// However importing `undici` inside Jest currently introduces additional
// globals (`ReadableStream`, etc.) that complicate the test environment.  Since
// the project targets a recent Node runtime we simply rely on the built‑in
// implementation instead.

/**
 * NOTE: We do NOT polyfill fetch, Request, Response, or Headers using 'undici' in Jest,
 * because undici requires MessagePort, which is not available in the Jest/Node environment.
 * Node 18+ provides a built-in fetch implementation. If you see errors about missing fetch,
 * upgrade your Node version to >=18 for test compatibility.
 */
if (
  typeof global.fetch === 'undefined' ||
  typeof global.Request === 'undefined' ||
  typeof global.Response === 'undefined' ||
  typeof global.Headers === 'undefined'
) {
  throw new Error(
    "global.fetch, Request, Response, or Headers are not available in this Node environment. " +
    "Please use Node 18+ for built-in fetch support in Jest tests."
  );
}
>>>>>>> 89fe35bd9ec62ed9401cb176a2f5c6874488bfcf
