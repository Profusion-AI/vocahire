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

const __ARIANA_tracer = new __ARIANA_Tracer("https://api.ariana.dev/", "ARIANA_1800247543926066099"); const __ARIANA_parentId = __ARIANA_tracer.generateOrphanId(); 
/**
 * Write a string to a DataView.
 * @param {DataView} dataView - dataView object to write a string.
 * @param {*} offset - offset in bytes
 * @param {*} string - string to write
 */
function writeString (dataView, offset, string) {  const __ARIANA_parentId = __ARIANA_tracer.generateOrphanId(); 
  for (let i = 0; __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 7, 18), (__ARIANA_parentId) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 7, 18), (__ARIANA_parentId) => { return i }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 7, 18)) < __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 7, 22), (__ARIANA_parentId) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 7, 22), (__ARIANA_parentId) => { return string }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 7, 27)).length }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 7, 34)) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 7, 34)); __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 7, 37), (__ARIANA_parentId) => { return i++ }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 7, 39))) {
    __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 8, 4), (__ARIANA_parentId) => { return dataView.setUint8(__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 8, 22), (__ARIANA_parentId) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 8, 22), (__ARIANA_parentId) => { return offset }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 8, 27)) + __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 8, 31), (__ARIANA_parentId) => { return i }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 8, 31)) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 8, 31)), __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 8, 34), (__ARIANA_parentId) => { return string.charCodeAt(__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 8, 52), (__ARIANA_parentId) => { return i }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 8, 52))) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 8, 53))) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 8, 54));
  }
}

/**
 * C molloc class interface
 */
class _AllocatedPointer {
  /**
   * Allocate memory
   * @param {emModule} Module - Emscripten module object
   * @param {number} size - size of allocated memory in bytes.
   * @param {boolean} isSigned
   * @param {boolean} isFloat
   */
  constructor (emModule, size, isSigned, isFloat) {
    this._size = size;
    this._module = emModule;

    switch (__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 27, 12), (__ARIANA_parentId) => { return this._size }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 27, 21))) {
      case 1:
        this._heapArray = isSigned ? __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 29, 37), (__ARIANA_parentId) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 29, 37), (__ARIANA_parentId) => { return this._module }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 29, 48)).HEAP8 }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 29, 54)) : __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 29, 58), (__ARIANA_parentId) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 29, 58), (__ARIANA_parentId) => { return this._module }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 29, 69)).HEAPU8 }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 29, 76));
        break;
      case 2:
        this._heapArray = isSigned ? __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 32, 37), (__ARIANA_parentId) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 32, 37), (__ARIANA_parentId) => { return this._module }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 32, 48)).HEAP16 }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 32, 55)) : __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 32, 59), (__ARIANA_parentId) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 32, 59), (__ARIANA_parentId) => { return this._module }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 32, 70)).HEAPU16 }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 32, 78));
        break;
      case 4:
        this._heapArray = isSigned ? __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 35, 37), (__ARIANA_parentId) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 35, 37), (__ARIANA_parentId) => { return this._module }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 35, 48)).HEAP32 }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 35, 55)) : __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 35, 59), (__ARIANA_parentId) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 35, 59), (__ARIANA_parentId) => { return this._module }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 35, 70)).HEAPU32 }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 35, 78));
        break;
      default:
        // Pointer is treated as buffer
        this._heapArray = __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 39, 26), (__ARIANA_parentId) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 39, 26), (__ARIANA_parentId) => { return this._module }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 39, 37)).HEAPU8 }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 39, 44));
    }

    if (isFloat) {
      // When floating nuber set, override setting.
      this._size = 4;
      this._heapArray = __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 45, 24), (__ARIANA_parentId) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 45, 24), (__ARIANA_parentId) => { return this._module }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 45, 35)).HEAPF32 }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 45, 43));
    }

    // Note that is uses the original size parameter.
    this._pointer = __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 49, 20), (__ARIANA_parentId) => { return this._module._malloc(__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 49, 41), (__ARIANA_parentId) => { return size }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 49, 44))) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 49, 45));
  }

  /**
   * Free memory
   */
  free () {
    __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 56, 4), (__ARIANA_parentId) => { return this._module._free(__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 56, 23), (__ARIANA_parentId) => { return this.pointer }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 56, 34))) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 56, 35));
  }

  /**
   * Get pointer (reference). The pointer is meaningless in the JS context
   * so it is only useful when calling WASM functions.
   */
  get pointer () {
    return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 64, 11), (__ARIANA_parentId) => { return this._pointer }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 64, 23));
  }

  /**
   * Dereference the pointer to get a value.
   */
  get value () {
    let bitsToShift = 0;
    switch (__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 72, 12), (__ARIANA_parentId) => { return this._size }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 72, 21))) {
      case 2:
        bitsToShift = 1;
        break;
      case 4:
        bitsToShift = 2;
        break;
      default:
        throw __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 80, 14), (__ARIANA_parentId) => { return new Error('Pointer can be only deferenced as integer-sized') }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 80, 73));
    }
    return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 82, 11), (__ARIANA_parentId) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 82, 11), (__ARIANA_parentId) => { return this._heapArray }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 82, 25))[__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 82, 27), (__ARIANA_parentId) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 82, 27), (__ARIANA_parentId) => { return this.pointer }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 82, 38)) >> __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 82, 43), (__ARIANA_parentId) => { return bitsToShift }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 82, 53)) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 82, 53))] }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 82, 54));
  }

  /**
   * Dereference the pointer to set a value.
   */
  set value (valueToSet) {
    let bitsToShift = 0;
    switch (__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 90, 12), (__ARIANA_parentId) => { return this._size }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 90, 21))) {
      case 2:
        bitsToShift = 1;
        break;
      case 4:
        bitsToShift = 2;
        break;
      default:
        throw __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 98, 14), (__ARIANA_parentId) => { return new Error('Pointer can be only deferenced as integer-sized') }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 98, 73));
    }
    this._heapArray[__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 100, 20), (__ARIANA_parentId) => { return this.pointer }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 100, 31)) >> __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 100, 36), (__ARIANA_parentId) => { return bitsToShift }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 100, 46))] = valueToSet;
  }
}

/**
 * C malloc allocated signed int32 object
 */
class _Int32Pointer extends _AllocatedPointer {
  /**
   * Allocate and assign number
   * @param {emModule} Module - Emscripten module object
   * @param {number|undefined} value - If undefined the value is not assigned to the memory.
   */
  constructor (emModule, value) {
    __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 114, 4), (__ARIANA_parentId) => { return super(__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 114, 10), (__ARIANA_parentId) => { return emModule }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 114, 17)), 4, true, false) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 114, 34));
    if (__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 115, 8), (__ARIANA_parentId) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 115, 8), (__ARIANA_parentId) => { return typeof __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 115, 15), (__ARIANA_parentId) => { return value }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 115, 19)) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 115, 19)) !== 'undefined' }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 115, 35))) {
      this.value = value;
    }
  }
}

/**
 * C malloc allocated unsigned int32 object
 */
class _Uint32Pointer extends _AllocatedPointer {
  /**
   * Allocate and assign number
   * @param {emModule} Module - Emscripten module object
   * @param {number|undefined} value - If undefined the value is not assigned to the memory.
   */
  constructor (emModule, value) {
    __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 131, 4), (__ARIANA_parentId) => { return super(__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 131, 10), (__ARIANA_parentId) => { return emModule }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 131, 17)), 4, false, false) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 131, 35));
    if (__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 132, 8), (__ARIANA_parentId) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 132, 8), (__ARIANA_parentId) => { return typeof __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 132, 15), (__ARIANA_parentId) => { return value }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 132, 19)) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 132, 19)) !== 'undefined' }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 132, 35))) {
      this.value = value;
    }
  }
}

/**
 * C malloc allocated float buffer object
 */
class _AllocatedBuffer extends _AllocatedPointer {
  /**
   * Allocate buffer
   * @param {emModule} Module - Emscripten module object
   * @param {number} length - Size of buffer in the number of units, NOT in bytes
   * @param {number} unitSize - Size of a unit in bytes
   * @param {bool} isSigned
   * @param {bool} isFloat
   */
  constructor (emModule, length, unitSize, isSigned, isFloat) {
    __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 151, 4), (__ARIANA_parentId) => { return super(__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 151, 10), (__ARIANA_parentId) => { return emModule }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 151, 17)), __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 151, 20), (__ARIANA_parentId) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 151, 20), (__ARIANA_parentId) => { return length }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 151, 25)) * __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 151, 29), (__ARIANA_parentId) => { return unitSize }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 151, 36)) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 151, 36)), __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 151, 39), (__ARIANA_parentId) => { return isSigned }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 151, 46)), __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 151, 49), (__ARIANA_parentId) => { return isFloat }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 151, 55))) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 151, 56));
    let bitsToShift = 0;
    switch (unitSize) {
      case 1:
        this._heapArray = isSigned ? __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 155, 37), (__ARIANA_parentId) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 155, 37), (__ARIANA_parentId) => { return this._module }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 155, 48)).HEAP8 }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 155, 54)) : __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 155, 58), (__ARIANA_parentId) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 155, 58), (__ARIANA_parentId) => { return this._module }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 155, 69)).HEAPU8 }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 155, 76));
        bitsToShift = 0;
        break;
      case 2:
        this._heapArray = isSigned ? __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 159, 37), (__ARIANA_parentId) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 159, 37), (__ARIANA_parentId) => { return this._module }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 159, 48)).HEAP16 }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 159, 55)) : __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 159, 59), (__ARIANA_parentId) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 159, 59), (__ARIANA_parentId) => { return this._module }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 159, 70)).HEAPU16 }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 159, 78));
        bitsToShift = 1;
        break;
      case 4:
        this._heapArray = isSigned ? __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 163, 37), (__ARIANA_parentId) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 163, 37), (__ARIANA_parentId) => { return this._module }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 163, 48)).HEAP32 }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 163, 55)) : __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 163, 59), (__ARIANA_parentId) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 163, 59), (__ARIANA_parentId) => { return this._module }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 163, 70)).HEAPU32 }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 163, 78));
        bitsToShift = 2;
        break;
      default:
        throw __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 167, 14), (__ARIANA_parentId) => { return new Error('Unit size must be an integer-size') }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 167, 59));
    }
    if (isFloat) {
      this._heapArray = __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 170, 24), (__ARIANA_parentId) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 170, 24), (__ARIANA_parentId) => { return this._module }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 170, 35)).HEAPF32 }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 170, 43));
      bitsToShift = 2;
    }
    let offset = __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 173, 17), (__ARIANA_parentId) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 173, 17), (__ARIANA_parentId) => { return this._pointer }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 173, 29)) >> __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 173, 34), (__ARIANA_parentId) => { return bitsToShift }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 173, 44)) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 173, 44));
    this._buffer = __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 174, 19), (__ARIANA_parentId) => { return this._heapArray.subarray(__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 174, 44), (__ARIANA_parentId) => { return offset }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 174, 49)), __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 174, 52), (__ARIANA_parentId) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 174, 52), (__ARIANA_parentId) => { return offset }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 174, 57)) + __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 174, 61), (__ARIANA_parentId) => { return length }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 174, 66)) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 174, 66))) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 174, 67));
    this._length = length;
  }

  set (array, offset) {
    __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 179, 4), (__ARIANA_parentId) => { return this._buffer.set(__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 179, 21), (__ARIANA_parentId) => { return array }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 179, 25)), __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 179, 28), (__ARIANA_parentId) => { return offset }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 179, 33))) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 179, 34));
  }

  subarray (begin, end) {
    return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 183, 11), (__ARIANA_parentId) => { return this._buffer.subarray(__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 183, 33), (__ARIANA_parentId) => { return begin }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 183, 37)), __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 183, 40), (__ARIANA_parentId) => { return end }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 183, 42))) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 183, 43));
  }

  get length () {
    return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 187, 11), (__ARIANA_parentId) => { return this._length }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 187, 22));
  }
}

/**
 * C malloc allocated float buffer object
 */
class _Float32Buffer extends _AllocatedBuffer {
  constructor (emModule, length) {
    __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 196, 4), (__ARIANA_parentId) => { return super(__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 196, 10), (__ARIANA_parentId) => { return emModule }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 196, 17)), __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 196, 20), (__ARIANA_parentId) => { return length }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 196, 25)), 4, true, true) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 196, 41));
  }
}

/**
 * C malloc allocated unsigned uint8 buffer object
 */
class _Uint8Buffer extends _AllocatedBuffer {
  /**
   * Allocate and assign number
   * @param {number|undefined} value - If undefined the value is not assigned to the memory.
   */
  constructor (emModule, length) {
    __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 209, 4), (__ARIANA_parentId) => { return super(__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 209, 10), (__ARIANA_parentId) => { return emModule }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 209, 17)), __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 209, 20), (__ARIANA_parentId) => { return length }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 209, 25)), 1, false, false) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 209, 43));
  }
}

/**
 * Abstracts C pointers and malloc for Emscripten modules.
 */
class EmscriptenMemoryAllocator {
  constructor (emModule) {
    this._module = emModule;
  }

  mallocInt32 (value) {
    return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 222, 11), (__ARIANA_parentId) => { return new _Int32Pointer(__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 222, 29), (__ARIANA_parentId) => { return this._module }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 222, 40)), __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 222, 43), (__ARIANA_parentId) => { return value }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 222, 47))) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 222, 48));
  }

  mallocUint32 (value) {
    return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 226, 11), (__ARIANA_parentId) => { return new _Uint32Pointer(__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 226, 30), (__ARIANA_parentId) => { return this._module }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 226, 41)), __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 226, 44), (__ARIANA_parentId) => { return value }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 226, 48))) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 226, 49));
  }

  mallocUint8Buffer (length) {
    return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 230, 11), (__ARIANA_parentId) => { return new _Uint8Buffer(__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 230, 28), (__ARIANA_parentId) => { return this._module }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 230, 39)), __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 230, 42), (__ARIANA_parentId) => { return length }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 230, 47))) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 230, 48));
  }

  mallocFloat32Buffer (length) {
    return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 234, 11), (__ARIANA_parentId) => { return new _Float32Buffer(__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 234, 30), (__ARIANA_parentId) => { return this._module }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 234, 41)), __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 234, 44), (__ARIANA_parentId) => { return length }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 234, 49))) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/commonFunctions.js", 234, 50));
  }
}

module.exports = { writeString, EmscriptenMemoryAllocator };
