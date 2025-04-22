function __ARIANA_robustStringify(value) {
    const seen = new WeakSet();
    const MAX_STRING_LENGTH = 1000;
    const MAX_ARRAY_LENGTH = 100;
    const MAX_OBJECT_KEYS = 50;
    const MAX_DEPTH = 10;
    function truncateString(str) {
        if (str.length <= MAX_STRING_LENGTH)
            return str;
        return str.slice(0, MAX_STRING_LENGTH) + `... [truncated ${str.length - MAX_STRING_LENGTH} chars]`;
    }
    function replacer(key, val, depth = 0) {
        try {
            if (val === undefined) {
                return '[undefined]';
            }
            if (val === null) {
                return null;
            }
            if (typeof val === 'string') {
                return truncateString(val);
            }
            if (typeof val === 'symbol') {
                return val.toString();
            }
            if (typeof val === 'bigint') {
                return `${val}n`;
            }
            if (typeof val === 'function') {
                return `[Function: ${val.name || 'anonymous'}]`;
            }
            if (val instanceof Error) {
                return {
                    name: val.name,
                    message: val.message,
                    stack: val.stack?.split('\n').slice(0, 10) ?? '[stack unavailable]'
                };
            }
            if (ArrayBuffer.isView(val)) {
                const arr = Array.from(val);
                if (arr.length > MAX_ARRAY_LENGTH) {
                    return arr.slice(0, MAX_ARRAY_LENGTH).concat([`... [truncated ${arr.length - MAX_ARRAY_LENGTH} elements]`]);
                }
                return arr;
            }
            if (depth >= MAX_DEPTH) {
                if (Array.isArray(val)) {
                    return '[Array]';
                }
                if (typeof val === 'object') {
                    return '[Object]';
                }
                return val;
            }
            if (Array.isArray(val)) {
                if (val.length > MAX_ARRAY_LENGTH) {
                    return val.slice(0, MAX_ARRAY_LENGTH).map(item => replacer(null, item, depth + 1))
                        .concat([`... [truncated ${val.length - MAX_ARRAY_LENGTH} elements]`]);
                }
                return val.map(item => replacer(null, item, depth + 1));
            }
            if (val && typeof val === 'object') {
                if (seen.has(val)) {
                    return '[Circular]';
                }
                seen.add(val);
                // Handle special objects that might have shape/dtype properties (tensor-like)
                if (val.shape !== undefined && val.dtype !== undefined) {
                    const shape = Array.isArray(val.shape) ? val.shape : [val.shape];
                    return {
                        type: 'Tensor',
                        shape: shape,
                        dtype: String(val.dtype),
                        sample: Array.isArray(val.data) ?
                            val.data.slice(0, MAX_ARRAY_LENGTH).map((item) => replacer(null, item, depth + 1)) :
                            '[Data not accessible]'
                    };
                }
                // Handle regular objects
                const keys = Object.keys(val);
                if (keys.length > MAX_OBJECT_KEYS) {
                    const truncated = {};
                    keys.slice(0, MAX_OBJECT_KEYS).forEach(key => {
                        truncated[key] = replacer(key, val[key], depth + 1);
                    });
                    truncated['... [truncated]'] = `${keys.length - MAX_OBJECT_KEYS} more keys`;
                    return truncated;
                }
                const result = {};
                keys.forEach(key => {
                    result[key] = replacer(key, val[key], depth + 1);
                });
                return result;
            }
            return val;
        }
        catch (error) {
            return `[Error serializing value: ${error}]`;
        }
    }
    try {
        // Start with depth 0 and use a custom toJSON-like approach
        const processed = replacer(null, value);
        return JSON.stringify(processed);
    }
    catch (error) {
        return `[Critical JSON.stringify error: ${error}]`;
    }
}
function __ARIANA_isBrowserEnvironment() {
    const isWebpack = (function () {
        try {
            // @ts-expect-error
            return typeof __webpack_require__ === 'function' || (typeof process !== 'undefined' && process.env.WEBPACK === true);
        }
        catch (e) {
            return false;
        }
    })();
    const isBrowser = typeof window !== 'undefined' &&
        typeof window.document !== 'undefined';
    // @ts-expect-error
    const isNode = typeof process !== 'undefined' &&
        // @ts-expect-error
        process.versions != null &&
        // @ts-expect-error
        process.versions.node != null &&
        !isWebpack;
    return (isBrowser || isWebpack) && !isNode;
}
// Embedded worker script content
const WORKER_SCRIPT = `// Worker to batch and send logs
let tracesQueue = [];
let apiUrl = '';
let vaultSecretKey = '';

self.onmessage = function(event) {
    if (event.data.type === 'trace') {
        tracesQueue.push(event.data.trace);
        if (!self.isFlushing) {
            self.isFlushing = true;
            setTimeout(() => {
                flushTraces();
                self.isFlushing = false;
            }, 100);
        }
    } else if (event.data.type === 'init') {
        apiUrl = event.data.apiUrl;
        vaultSecretKey = event.data.vaultSecretKey;
    }
};

function flushTraces() {
    if (tracesQueue.length === 0) return;
    const body = {
        traces: [...tracesQueue],
    };
    tracesQueue = [];
    fetch(\`\${apiUrl}/vaults/traces/\${vaultSecretKey}/push\`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
        },
        body: JSON.stringify(body),
    }).then(response => {
        if (!response.ok) {
            console.error('[Ariana] Failed to send traces:', response);
        }
    });
}`;
class __ARIANA_Tracer {
    apiUrl;
    vaultSecretKey;
    constructor(apiUrl, vaultSecretKey) {
        this.apiUrl = apiUrl;
        this.vaultSecretKey = vaultSecretKey;
    }
    generateId() {
        return `trace-${Math.random().toString(36).slice(2, 9)}`;
    }
    generateOrphanId() {
        return `orphan-${Math.random().toString(36).slice(2, 9)}`;
    }
    sendTrace(trace) {
        if (!__ARIANA_isBrowserEnvironment()) {
            console.log(`<trace id="${trace.trace_id}">${JSON.stringify(trace)}</trace>`);
            return;
        }
        // @ts-expect-error
        if (!window.__variableTrackerWorker) {
            // Create a blob URL from the embedded worker script
            const blob = new Blob([WORKER_SCRIPT], { type: 'application/javascript' });
            const workerUrl = URL.createObjectURL(blob);
            // @ts-expect-error
            window.__variableTrackerWorker = new Worker(workerUrl);
            // @ts-expect-error
            window.__variableTrackerWorker.postMessage({
                type: 'init',
                apiUrl: this.apiUrl,
                vaultSecretKey: this.vaultSecretKey,
            });
        }
        // @ts-expect-error
        window.__variableTrackerWorker.postMessage({
            type: 'trace',
            trace,
        });
    }
    withTracing(parentId, startPos, fn, endPos) {
        const traceId = this.generateId();
        const context = {
            trace_id: traceId,
            start_pos: startPos,
            end_pos: endPos,
            parent_id: parentId,
            timestamp: Math.trunc(10e4 * (performance.now() + performance.timeOrigin)),
            trace_type: 'Normal',
        };
        this.sendTrace({ ...context, trace_type: 'Enter' });
        const start = performance.now();
        try {
            const result = fn(traceId);
            const inter = performance.now();
            if (result instanceof Promise) {
                const trace = {
                    ...context,
                    timestamp: Math.trunc(10e4 * (performance.now() + performance.timeOrigin)),
                    trace_type: 'Awaited',
                };
                this.sendTrace(trace);
                result.then((resolvedResult) => {
                    const finished = performance.now();
                    const trace = {
                        ...context,
                        timestamp: Math.trunc(10e4 * (performance.now() + performance.timeOrigin)),
                        trace_type: { Exit: { duration_ns: Math.trunc(10e9 * (finished - start)), return_value: __ARIANA_robustStringify(resolvedResult) } },
                    };
                    this.sendTrace(trace);
                    return resolvedResult;
                }).catch((error) => {
                    const finished = performance.now();
                    const trace = {
                        ...context,
                        timestamp: Math.trunc(10e4 * (performance.now() + performance.timeOrigin)),
                        trace_type: { Error: { duration_ns: Math.trunc(10e9 * (finished - start)), error_message: error instanceof Error ? error.message : String(error) } },
                    };
                    this.sendTrace(trace);
                    throw error;
                });
            }
            else {
                const trace = {
                    ...context,
                    timestamp: Math.trunc(10e4 * (performance.now() + performance.timeOrigin)),
                    trace_type: { Exit: { duration_ns: Math.trunc(10e9 * (inter - start)), return_value: __ARIANA_robustStringify(result) } },
                };
                this.sendTrace(trace);
            }
            return result;
        }
        catch (error) {
            const inter = performance.now();
            const trace = {
                ...context,
                timestamp: Math.trunc(10e4 * (performance.now() + performance.timeOrigin)),
                trace_type: { Error: { duration_ns: Math.trunc(10e9 * (inter - start)), error_message: error instanceof Error ? error.message : String(error) } },
            };
            this.sendTrace(trace);
            throw error;
        }
    }
}
function __ARIANA_pos(filepath, line, column) {
    return { filepath, line, column };
}

const __ARIANA_tracer = new __ARIANA_Tracer("https://api.ariana.dev/", "ARIANA_9222092111479900418"); const __ARIANA_parentId = __ARIANA_tracer.generateOrphanId();
import { NextRequest, NextResponse } from 'next/server';

/**
 * Simple in-memory store for rate limiting
 * In production, use Redis or another distributed cache
 */
interface RateLimitStore {
  [key: string]: {
    count: number;
    resetTime: number;
  };
}

const rateLimitStore: RateLimitStore = {};

/**
 * Rate limit options
 */
export interface RateLimitOptions {
  windowMs: number;  // Time window in milliseconds
  maxRequests: number;  // Maximum requests allowed in the window
  message?: string;  // Custom message when rate limit is exceeded
  statusCode?: number;  // Status code to return when rate limit is exceeded
  keyGenerator?: (req: NextRequest) => string;  // Function to generate a unique key for the request
}

/**
 * Default rate limit options
 */
const defaultOptions: RateLimitOptions = {
  windowMs: __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/middlewareUtils/rateLimit.ts", 30, 12), (__ARIANA_parentId: string) => { return 60 * 1000 }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/middlewareUtils/rateLimit.ts", 30, 20)),  // 1 minute
  maxRequests: 60,  // 60 requests per minute
  message: 'Too many requests, please try again later',
  statusCode: 429,
  keyGenerator: (req: NextRequest) => {    const __ARIANA_parentId = __ARIANA_tracer.generateOrphanId(); 
    // Default key generator uses IP address
    // In production, use X-Forwarded-For or similar headers
    const forwardedFor = __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/middlewareUtils/rateLimit.ts", 37, 25), (__ARIANA_parentId: string) => { return req.headers.get('x-forwarded-for') }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/middlewareUtils/rateLimit.ts", 37, 58));
    const ip = forwardedFor ? __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/middlewareUtils/rateLimit.ts", 38, 30), (__ARIANA_parentId: string) => { return forwardedFor.split(',')[0].trim() }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/middlewareUtils/rateLimit.ts", 38, 62)) : 'unknown';
    return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/middlewareUtils/rateLimit.ts", 39, 11), (__ARIANA_parentId: string) => { return ip }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/middlewareUtils/rateLimit.ts", 39, 12));
  }
};

/**
 * Middleware to implement rate limiting
 * @param options Rate limit options
 * @returns Middleware function for rate limiting
 */
export function rateLimit(customOptions: Partial<RateLimitOptions> = {}) {  const __ARIANA_parentId = __ARIANA_tracer.generateOrphanId(); 
  const options = { ...defaultOptions, ...customOptions };

  return async function rateLimitMiddleware(
    req: NextRequest,
    next: () => Promise<NextResponse>
  ): Promise<NextResponse> {    const __ARIANA_parentId = __ARIANA_tracer.generateOrphanId(); 
    try {
      // Generate a unique key for this request
      const key = __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/middlewareUtils/rateLimit.ts", 57, 18), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/middlewareUtils/rateLimit.ts", 57, 18), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/middlewareUtils/rateLimit.ts", 57, 18), (__ARIANA_parentId: string) => { return options }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/middlewareUtils/rateLimit.ts", 57, 24)).keyGenerator }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/middlewareUtils/rateLimit.ts", 57, 37))!(__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/middlewareUtils/rateLimit.ts", 57, 40), (__ARIANA_parentId: string) => { return req }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/middlewareUtils/rateLimit.ts", 57, 42))) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/middlewareUtils/rateLimit.ts", 57, 43));
      const now = __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/middlewareUtils/rateLimit.ts", 58, 18), (__ARIANA_parentId: string) => { return Date.now() }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/middlewareUtils/rateLimit.ts", 58, 27));
      
      // Check if we have a record for this key
      if (__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/middlewareUtils/rateLimit.ts", 61, 10), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/middlewareUtils/rateLimit.ts", 61, 10), (__ARIANA_parentId: string) => { return !__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/middlewareUtils/rateLimit.ts", 61, 11), (__ARIANA_parentId: string) => { return rateLimitStore[__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/middlewareUtils/rateLimit.ts", 61, 26), (__ARIANA_parentId: string) => { return key }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/middlewareUtils/rateLimit.ts", 61, 28))] }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/middlewareUtils/rateLimit.ts", 61, 29)) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/middlewareUtils/rateLimit.ts", 61, 29)) || __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/middlewareUtils/rateLimit.ts", 61, 34), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/middlewareUtils/rateLimit.ts", 61, 34), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/middlewareUtils/rateLimit.ts", 61, 34), (__ARIANA_parentId: string) => { return rateLimitStore[__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/middlewareUtils/rateLimit.ts", 61, 49), (__ARIANA_parentId: string) => { return key }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/middlewareUtils/rateLimit.ts", 61, 51))] }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/middlewareUtils/rateLimit.ts", 61, 52)).resetTime }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/middlewareUtils/rateLimit.ts", 61, 62)) < __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/middlewareUtils/rateLimit.ts", 61, 66), (__ARIANA_parentId: string) => { return now }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/middlewareUtils/rateLimit.ts", 61, 68)) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/middlewareUtils/rateLimit.ts", 61, 68)) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/middlewareUtils/rateLimit.ts", 61, 68))) {
        // First request or window expired, create new record
        rateLimitStore[key] = {
          count: 1,
          resetTime: __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/middlewareUtils/rateLimit.ts", 65, 21), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/middlewareUtils/rateLimit.ts", 65, 21), (__ARIANA_parentId: string) => { return now }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/middlewareUtils/rateLimit.ts", 65, 23)) + __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/middlewareUtils/rateLimit.ts", 65, 27), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/middlewareUtils/rateLimit.ts", 65, 27), (__ARIANA_parentId: string) => { return options }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/middlewareUtils/rateLimit.ts", 65, 33)).windowMs }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/middlewareUtils/rateLimit.ts", 65, 42)) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/middlewareUtils/rateLimit.ts", 65, 42))
        };
      } else {
        // Increment request count
        rateLimitStore[key].count += 1;
      }
      
      // Check if rate limit is exceeded
      if (__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/middlewareUtils/rateLimit.ts", 73, 10), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/middlewareUtils/rateLimit.ts", 73, 10), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/middlewareUtils/rateLimit.ts", 73, 10), (__ARIANA_parentId: string) => { return rateLimitStore[__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/middlewareUtils/rateLimit.ts", 73, 25), (__ARIANA_parentId: string) => { return key }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/middlewareUtils/rateLimit.ts", 73, 27))] }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/middlewareUtils/rateLimit.ts", 73, 28)).count }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/middlewareUtils/rateLimit.ts", 73, 34)) > __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/middlewareUtils/rateLimit.ts", 73, 38), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/middlewareUtils/rateLimit.ts", 73, 38), (__ARIANA_parentId: string) => { return options }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/middlewareUtils/rateLimit.ts", 73, 44)).maxRequests }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/middlewareUtils/rateLimit.ts", 73, 56)) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/middlewareUtils/rateLimit.ts", 73, 56))) {
        // Calculate when the rate limit resets
        const resetTimeSeconds = __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/middlewareUtils/rateLimit.ts", 75, 33), (__ARIANA_parentId: string) => { return Math.ceil(__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/middlewareUtils/rateLimit.ts", 75, 43), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/middlewareUtils/rateLimit.ts", 75, 43), (__ARIANA_parentId: string) => { return (__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/middlewareUtils/rateLimit.ts", 75, 44), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/middlewareUtils/rateLimit.ts", 75, 44), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/middlewareUtils/rateLimit.ts", 75, 44), (__ARIANA_parentId: string) => { return rateLimitStore[__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/middlewareUtils/rateLimit.ts", 75, 59), (__ARIANA_parentId: string) => { return key }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/middlewareUtils/rateLimit.ts", 75, 61))] }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/middlewareUtils/rateLimit.ts", 75, 62)).resetTime }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/middlewareUtils/rateLimit.ts", 75, 72)) - __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/middlewareUtils/rateLimit.ts", 75, 76), (__ARIANA_parentId: string) => { return now }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/middlewareUtils/rateLimit.ts", 75, 78)) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/middlewareUtils/rateLimit.ts", 75, 78))) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/middlewareUtils/rateLimit.ts", 75, 79)) / 1000 }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/middlewareUtils/rateLimit.ts", 75, 86))) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/middlewareUtils/rateLimit.ts", 75, 87));
        
        // Set rate limit headers
        const headers = __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/middlewareUtils/rateLimit.ts", 78, 24), (__ARIANA_parentId: string) => { return new Headers() }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/middlewareUtils/rateLimit.ts", 78, 36));
        __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/middlewareUtils/rateLimit.ts", 79, 8), (__ARIANA_parentId: string) => { return headers.set('X-RateLimit-Limit', __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/middlewareUtils/rateLimit.ts", 79, 41), (__ARIANA_parentId: string) => { return options.maxRequests.toString() }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/middlewareUtils/rateLimit.ts", 79, 70))) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/middlewareUtils/rateLimit.ts", 79, 71));
        __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/middlewareUtils/rateLimit.ts", 80, 8), (__ARIANA_parentId: string) => { return headers.set('X-RateLimit-Remaining', '0') }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/middlewareUtils/rateLimit.ts", 80, 48));
        __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/middlewareUtils/rateLimit.ts", 81, 8), (__ARIANA_parentId: string) => { return headers.set('X-RateLimit-Reset', __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/middlewareUtils/rateLimit.ts", 81, 41), (__ARIANA_parentId: string) => { return resetTimeSeconds.toString() }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/middlewareUtils/rateLimit.ts", 81, 67))) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/middlewareUtils/rateLimit.ts", 81, 68));
        __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/middlewareUtils/rateLimit.ts", 82, 8), (__ARIANA_parentId: string) => { return headers.set('Retry-After', __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/middlewareUtils/rateLimit.ts", 82, 35), (__ARIANA_parentId: string) => { return resetTimeSeconds.toString() }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/middlewareUtils/rateLimit.ts", 82, 61))) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/middlewareUtils/rateLimit.ts", 82, 62));
        
        // Return rate limit exceeded response
        return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/middlewareUtils/rateLimit.ts", 85, 15), (__ARIANA_parentId: string) => { return NextResponse.json(
          { message: __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/middlewareUtils/rateLimit.ts", 86, 21), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/middlewareUtils/rateLimit.ts", 86, 21), (__ARIANA_parentId: string) => { return options }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/middlewareUtils/rateLimit.ts", 86, 27)).message }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/middlewareUtils/rateLimit.ts", 86, 35)) },
          { 
            status: __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/middlewareUtils/rateLimit.ts", 88, 20), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/middlewareUtils/rateLimit.ts", 88, 20), (__ARIANA_parentId: string) => { return options }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/middlewareUtils/rateLimit.ts", 88, 26)).statusCode }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/middlewareUtils/rateLimit.ts", 88, 37)),
            headers
          }
        ) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/middlewareUtils/rateLimit.ts", 91, 8));
      }
      
      // Set rate limit headers on success response
      const remainingRequests = __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/middlewareUtils/rateLimit.ts", 95, 32), (__ARIANA_parentId: string) => { return Math.max(0, __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/middlewareUtils/rateLimit.ts", 95, 44), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/middlewareUtils/rateLimit.ts", 95, 44), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/middlewareUtils/rateLimit.ts", 95, 44), (__ARIANA_parentId: string) => { return options }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/middlewareUtils/rateLimit.ts", 95, 50)).maxRequests }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/middlewareUtils/rateLimit.ts", 95, 62)) - __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/middlewareUtils/rateLimit.ts", 95, 66), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/middlewareUtils/rateLimit.ts", 95, 66), (__ARIANA_parentId: string) => { return rateLimitStore[__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/middlewareUtils/rateLimit.ts", 95, 81), (__ARIANA_parentId: string) => { return key }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/middlewareUtils/rateLimit.ts", 95, 83))] }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/middlewareUtils/rateLimit.ts", 95, 84)).count }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/middlewareUtils/rateLimit.ts", 95, 90)) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/middlewareUtils/rateLimit.ts", 95, 90))) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/middlewareUtils/rateLimit.ts", 95, 91));
      const resetTimeSeconds = __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/middlewareUtils/rateLimit.ts", 96, 31), (__ARIANA_parentId: string) => { return Math.ceil(__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/middlewareUtils/rateLimit.ts", 96, 41), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/middlewareUtils/rateLimit.ts", 96, 41), (__ARIANA_parentId: string) => { return (__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/middlewareUtils/rateLimit.ts", 96, 42), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/middlewareUtils/rateLimit.ts", 96, 42), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/middlewareUtils/rateLimit.ts", 96, 42), (__ARIANA_parentId: string) => { return rateLimitStore[__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/middlewareUtils/rateLimit.ts", 96, 57), (__ARIANA_parentId: string) => { return key }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/middlewareUtils/rateLimit.ts", 96, 59))] }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/middlewareUtils/rateLimit.ts", 96, 60)).resetTime }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/middlewareUtils/rateLimit.ts", 96, 70)) - __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/middlewareUtils/rateLimit.ts", 96, 74), (__ARIANA_parentId: string) => { return now }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/middlewareUtils/rateLimit.ts", 96, 76)) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/middlewareUtils/rateLimit.ts", 96, 76))) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/middlewareUtils/rateLimit.ts", 96, 77)) / 1000 }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/middlewareUtils/rateLimit.ts", 96, 84))) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/middlewareUtils/rateLimit.ts", 96, 85));
      
      // Continue to the next middleware/handler
      const response = await __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/middlewareUtils/rateLimit.ts", 99, 29), (__ARIANA_parentId: string) => { return next() }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/middlewareUtils/rateLimit.ts", 99, 34));
      
      // Add rate limit headers to the response
      __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/middlewareUtils/rateLimit.ts", 102, 6), (__ARIANA_parentId: string) => { return response.headers.set('X-RateLimit-Limit', __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/middlewareUtils/rateLimit.ts", 102, 48), (__ARIANA_parentId: string) => { return options.maxRequests.toString() }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/middlewareUtils/rateLimit.ts", 102, 77))) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/middlewareUtils/rateLimit.ts", 102, 78));
      __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/middlewareUtils/rateLimit.ts", 103, 6), (__ARIANA_parentId: string) => { return response.headers.set('X-RateLimit-Remaining', __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/middlewareUtils/rateLimit.ts", 103, 52), (__ARIANA_parentId: string) => { return remainingRequests.toString() }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/middlewareUtils/rateLimit.ts", 103, 79))) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/middlewareUtils/rateLimit.ts", 103, 80));
      __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/middlewareUtils/rateLimit.ts", 104, 6), (__ARIANA_parentId: string) => { return response.headers.set('X-RateLimit-Reset', __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/middlewareUtils/rateLimit.ts", 104, 48), (__ARIANA_parentId: string) => { return resetTimeSeconds.toString() }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/middlewareUtils/rateLimit.ts", 104, 74))) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/middlewareUtils/rateLimit.ts", 104, 75));
      
      return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/middlewareUtils/rateLimit.ts", 106, 13), (__ARIANA_parentId: string) => { return response }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/middlewareUtils/rateLimit.ts", 106, 20));
    } catch (error) {
      __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/middlewareUtils/rateLimit.ts", 108, 6), (__ARIANA_parentId: string) => { return console.error('Rate limiting error:', __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/middlewareUtils/rateLimit.ts", 108, 44), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/middlewareUtils/rateLimit.ts", 108, 44), (__ARIANA_parentId: string) => { return (error as Error) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/middlewareUtils/rateLimit.ts", 108, 59)).message }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/middlewareUtils/rateLimit.ts", 108, 67))) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/middlewareUtils/rateLimit.ts", 108, 68));
      
      // In case of an error, allow the request to proceed
      return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/middlewareUtils/rateLimit.ts", 111, 13), (__ARIANA_parentId: string) => { return next() }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/middlewareUtils/rateLimit.ts", 111, 18));
    }
  };
}

/**
 * Factory function to create rate limiters with different configurations
 * @param name Name of the rate limiter for identification
 * @param options Rate limit options
 * @returns Rate limiter middleware
 */
export function createRateLimiter(name: string, options: Partial<RateLimitOptions> = {}) {  const __ARIANA_parentId = __ARIANA_tracer.generateOrphanId(); 
  // Create a namespaced key generator to separate different limiters
  const keyGenerator = __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/middlewareUtils/rateLimit.ts", 124, 23), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/middlewareUtils/rateLimit.ts", 124, 23), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/middlewareUtils/rateLimit.ts", 124, 23), (__ARIANA_parentId: string) => { return options }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/middlewareUtils/rateLimit.ts", 124, 29)).keyGenerator }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/middlewareUtils/rateLimit.ts", 124, 42)) || __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/middlewareUtils/rateLimit.ts", 124, 47), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/middlewareUtils/rateLimit.ts", 124, 47), (__ARIANA_parentId: string) => { return defaultOptions }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/middlewareUtils/rateLimit.ts", 124, 60)).keyGenerator }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/middlewareUtils/rateLimit.ts", 124, 73)) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/middlewareUtils/rateLimit.ts", 124, 73));
  
  const namespacedOptions = {
    ...options,
    keyGenerator: (req: NextRequest) => {      const __ARIANA_parentId = __ARIANA_tracer.generateOrphanId(); 
      const baseKey = __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/middlewareUtils/rateLimit.ts", 129, 22), (__ARIANA_parentId: string) => { return keyGenerator!(__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/middlewareUtils/rateLimit.ts", 129, 36), (__ARIANA_parentId: string) => { return req }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/middlewareUtils/rateLimit.ts", 129, 38))) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/middlewareUtils/rateLimit.ts", 129, 39));
      return `${name}:${baseKey}`;
    }
  };
  
  return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/middlewareUtils/rateLimit.ts", 134, 9), (__ARIANA_parentId: string) => { return rateLimit(__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/middlewareUtils/rateLimit.ts", 134, 19), (__ARIANA_parentId: string) => { return namespacedOptions }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/middlewareUtils/rateLimit.ts", 134, 35))) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/middlewareUtils/rateLimit.ts", 134, 36));
}

/**
 * Higher-order function to add rate limiting to a route handler
 * @param options Rate limit options
 * @returns A handler wrapper that applies rate limiting
 */
export function withRateLimit(options: Partial<RateLimitOptions> = {}) {  const __ARIANA_parentId = __ARIANA_tracer.generateOrphanId(); 
  const rateLimiter = __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/middlewareUtils/rateLimit.ts", 143, 22), (__ARIANA_parentId: string) => { return rateLimit(__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/middlewareUtils/rateLimit.ts", 143, 32), (__ARIANA_parentId: string) => { return options }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/middlewareUtils/rateLimit.ts", 143, 38))) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/middlewareUtils/rateLimit.ts", 143, 39));
  
  return function(handler: (req: NextRequest, ...args: unknown[]) => Promise<NextResponse>) {    const __ARIANA_parentId = __ARIANA_tracer.generateOrphanId(); 
    return async function(req: NextRequest, ...args: unknown[]): Promise<NextResponse> {      const __ARIANA_parentId = __ARIANA_tracer.generateOrphanId(); 
      return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/middlewareUtils/rateLimit.ts", 147, 13), (__ARIANA_parentId: string) => { return rateLimiter(__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/middlewareUtils/rateLimit.ts", 147, 25), (__ARIANA_parentId: string) => { return req }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/middlewareUtils/rateLimit.ts", 147, 27)), async () => {        const __ARIANA_parentId = __ARIANA_tracer.generateOrphanId(); 
        return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/middlewareUtils/rateLimit.ts", 148, 15), (__ARIANA_parentId: string) => { return handler(__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/middlewareUtils/rateLimit.ts", 148, 23), (__ARIANA_parentId: string) => { return req }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/middlewareUtils/rateLimit.ts", 148, 25)), ...args) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/middlewareUtils/rateLimit.ts", 148, 35));
      }) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/middlewareUtils/rateLimit.ts", 149, 7));
    };
  };
}

/**
 * Predefined rate limiters for common scenarios
 */
export const RateLimiters = {
  // Default rate limiter: 60 requests per minute
  default: __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/middlewareUtils/rateLimit.ts", 159, 11), (__ARIANA_parentId: string) => { return rateLimit() }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/middlewareUtils/rateLimit.ts", 159, 21)),
  
  // Strict rate limiter: 30 requests per minute
  strict: __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/middlewareUtils/rateLimit.ts", 162, 10), (__ARIANA_parentId: string) => { return rateLimit({
    maxRequests: 30,
    windowMs: __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/middlewareUtils/rateLimit.ts", 164, 14), (__ARIANA_parentId: string) => { return 60 * 1000 }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/middlewareUtils/rateLimit.ts", 164, 22))
  }) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/middlewareUtils/rateLimit.ts", 165, 3)),
  
  // API rate limiter: 120 requests per minute
  api: __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/middlewareUtils/rateLimit.ts", 168, 7), (__ARIANA_parentId: string) => { return rateLimit({
    maxRequests: 120,
    windowMs: __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/middlewareUtils/rateLimit.ts", 170, 14), (__ARIANA_parentId: string) => { return 60 * 1000 }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/middlewareUtils/rateLimit.ts", 170, 22))
  }) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/middlewareUtils/rateLimit.ts", 171, 3)),
  
  // Auth rate limiter: 10 requests per minute (for login/signup)
  auth: __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/middlewareUtils/rateLimit.ts", 174, 8), (__ARIANA_parentId: string) => { return rateLimit({
    maxRequests: 10,
    windowMs: __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/middlewareUtils/rateLimit.ts", 176, 14), (__ARIANA_parentId: string) => { return 60 * 1000 }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/middlewareUtils/rateLimit.ts", 176, 22)),
    message: 'Too many authentication attempts, please try again later'
  }) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/middlewareUtils/rateLimit.ts", 178, 3))
};
