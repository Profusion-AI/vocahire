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
import axios from 'axios';

const API_URL = 'http://localhost:3000/api'; // Adjust based on your local setup

__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/test/api.test.js", 4, 0), (__ARIANA_parentId) => { return describe('API Endpoints', () => {  const __ARIANA_parentId = __ARIANA_tracer.generateOrphanId(); 
  let userSession;

  __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/test/api.test.js", 7, 2), (__ARIANA_parentId) => { return beforeAll(async () => {    const __ARIANA_parentId = __ARIANA_tracer.generateOrphanId(); 
    // Simulate user login to get session
    const response = await __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/test/api.test.js", 9, 27), (__ARIANA_parentId) => { return axios.post(`${API_URL}/auth/signin`, {
      email: 'test@example.com',
      password: 'yourStrongPassword',
    }) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/test/api.test.js", 12, 5));
    userSession = __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/test/api.test.js", 13, 18), (__ARIANA_parentId) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/test/api.test.js", 13, 18), (__ARIANA_parentId) => { return response }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/test/api.test.js", 13, 25)).data }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/test/api.test.js", 13, 30)); // Store session for further requests
  }) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/test/api.test.js", 14, 3));

  __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/test/api.test.js", 16, 2), (__ARIANA_parentId) => { return test('GET /user/profile - should return user profile', async () => {    const __ARIANA_parentId = __ARIANA_tracer.generateOrphanId(); 
    const response = await __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/test/api.test.js", 17, 27), (__ARIANA_parentId) => { return axios.get(`${API_URL}/user/profile`, {
      headers: {
        Authorization: `Bearer ${__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/test/api.test.js", 19, 33), (__ARIANA_parentId) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/test/api.test.js", 19, 33), (__ARIANA_parentId) => { return userSession }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/test/api.test.js", 19, 43)).token }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/test/api.test.js", 19, 49))}`, // Use the token from the session
      },
    }) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/test/api.test.js", 21, 5));
    __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/test/api.test.js", 22, 4), (__ARIANA_parentId) => { return expect(__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/test/api.test.js", 22, 11), (__ARIANA_parentId) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/test/api.test.js", 22, 11), (__ARIANA_parentId) => { return response }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/test/api.test.js", 22, 18)).status }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/test/api.test.js", 22, 25))).toBe(200) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/test/api.test.js", 22, 36));
    __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/test/api.test.js", 23, 4), (__ARIANA_parentId) => { return expect(__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/test/api.test.js", 23, 11), (__ARIANA_parentId) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/test/api.test.js", 23, 11), (__ARIANA_parentId) => { return response }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/test/api.test.js", 23, 18)).data }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/test/api.test.js", 23, 23))).toHaveProperty('email') }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/test/api.test.js", 23, 48));
  }) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/test/api.test.js", 24, 3));

  __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/test/api.test.js", 26, 2), (__ARIANA_parentId) => { return test('GET /subscriptions - should return user subscription details', async () => {    const __ARIANA_parentId = __ARIANA_tracer.generateOrphanId(); 
    const response = await __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/test/api.test.js", 27, 27), (__ARIANA_parentId) => { return axios.get(`${API_URL}/subscriptions`, {
      headers: {
        Authorization: `Bearer ${__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/test/api.test.js", 29, 33), (__ARIANA_parentId) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/test/api.test.js", 29, 33), (__ARIANA_parentId) => { return userSession }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/test/api.test.js", 29, 43)).token }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/test/api.test.js", 29, 49))}`, // Use the token from the session
      },
    }) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/test/api.test.js", 31, 5));
    __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/test/api.test.js", 32, 4), (__ARIANA_parentId) => { return expect(__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/test/api.test.js", 32, 11), (__ARIANA_parentId) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/test/api.test.js", 32, 11), (__ARIANA_parentId) => { return response }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/test/api.test.js", 32, 18)).status }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/test/api.test.js", 32, 25))).toBe(200) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/test/api.test.js", 32, 36));
    __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/test/api.test.js", 33, 4), (__ARIANA_parentId) => { return expect(__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/test/api.test.js", 33, 11), (__ARIANA_parentId) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/test/api.test.js", 33, 11), (__ARIANA_parentId) => { return response }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/test/api.test.js", 33, 18)).data }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/test/api.test.js", 33, 23))).toHaveProperty('plan') }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/test/api.test.js", 33, 47));
  }) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/test/api.test.js", 34, 3));
}) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/test/api.test.js", 35, 1));