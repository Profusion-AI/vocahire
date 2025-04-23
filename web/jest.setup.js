/**
 * Polyfills web APIs (TextEncoder, TextDecoder, ReadableStream, fetch, Request, Response, Headers)
 * for Node-based Jest tests to ensure compatibility with browser-like environments.
 */

// Ensure that global TextEncoder/TextDecoder exist before other polyfills that
// rely on them (e.g. `undici`'s WHATWG `fetch` implementation) are imported.
// Node < 21 does not expose these in the global scope by default when running
// inside Jest, so we manually wire them up from the built-in `util` module.
import { TextEncoder, TextDecoder } from 'util';
import 'web-streams-polyfill/polyfill';

global.TextEncoder = TextEncoder;
global.TextDecoder = TextDecoder;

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
