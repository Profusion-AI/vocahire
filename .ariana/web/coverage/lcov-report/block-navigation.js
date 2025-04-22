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
/* eslint-disable */
var jumpToCode = __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/coverage/lcov-report/block-navigation.js", 1, 17), (__ARIANA_parentId) => { return (function init() {    const __ARIANA_parentId = __ARIANA_tracer.generateOrphanId(); 
    // Classes of code we would like to highlight in the file view
    var missingCoverageClasses = ['.cbranch-no', '.cstat-no', '.fstat-no'];

    // Elements to highlight in the file listing view
    var fileListingElements = ['td.pct.low'];

    // We don't want to select elements that are direct descendants of another match
    var notSelector = __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/coverage/lcov-report/block-navigation.js", 9, 22), (__ARIANA_parentId) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/coverage/lcov-report/block-navigation.js", 9, 22), (__ARIANA_parentId) => { return ':not(' + __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/coverage/lcov-report/block-navigation.js", 9, 32), (__ARIANA_parentId) => { return missingCoverageClasses.join('):not(') }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/coverage/lcov-report/block-navigation.js", 9, 68)) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/coverage/lcov-report/block-navigation.js", 9, 68)) + ') > ' }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/coverage/lcov-report/block-navigation.js", 9, 77)); // becomes `:not(a):not(b) > `

    // Selecter that finds elements on the page to which we can jump
    var selector =
        __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/coverage/lcov-report/block-navigation.js", 13, 8), (__ARIANA_parentId) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/coverage/lcov-report/block-navigation.js", 13, 8), (__ARIANA_parentId) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/coverage/lcov-report/block-navigation.js", 13, 8), (__ARIANA_parentId) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/coverage/lcov-report/block-navigation.js", 13, 8), (__ARIANA_parentId) => { return fileListingElements.join(', ') }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/coverage/lcov-report/block-navigation.js", 13, 37)) +
        ', ' }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/coverage/lcov-report/block-navigation.js", 14, 11)) +
        __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/coverage/lcov-report/block-navigation.js", 15, 8), (__ARIANA_parentId) => { return notSelector }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/coverage/lcov-report/block-navigation.js", 15, 18)) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/coverage/lcov-report/block-navigation.js", 15, 18)) +
        __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/coverage/lcov-report/block-navigation.js", 16, 8), (__ARIANA_parentId) => { return missingCoverageClasses.join(__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/coverage/lcov-report/block-navigation.js", 16, 36), (__ARIANA_parentId) => { return ', ' + __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/coverage/lcov-report/block-navigation.js", 16, 43), (__ARIANA_parentId) => { return notSelector }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/coverage/lcov-report/block-navigation.js", 16, 53)) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/coverage/lcov-report/block-navigation.js", 16, 53))) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/coverage/lcov-report/block-navigation.js", 16, 54)) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/coverage/lcov-report/block-navigation.js", 16, 54)); // becomes `:not(a):not(b) > a, :not(a):not(b) > b`

    // The NodeList of matching elements
    var missingCoverageElements = __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/coverage/lcov-report/block-navigation.js", 19, 34), (__ARIANA_parentId) => { return document.querySelectorAll(__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/coverage/lcov-report/block-navigation.js", 19, 60), (__ARIANA_parentId) => { return selector }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/coverage/lcov-report/block-navigation.js", 19, 67))) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/coverage/lcov-report/block-navigation.js", 19, 68));

    var currentIndex;

    function toggleClass(index) {        const __ARIANA_parentId = __ARIANA_tracer.generateOrphanId(); 
        __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/coverage/lcov-report/block-navigation.js", 24, 8), (__ARIANA_parentId) => { return missingCoverageElements
            .item(__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/coverage/lcov-report/block-navigation.js", 25, 18), (__ARIANA_parentId) => { return currentIndex }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/coverage/lcov-report/block-navigation.js", 25, 29)))
            .classList.remove('highlighted') }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/coverage/lcov-report/block-navigation.js", 26, 43));
        __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/coverage/lcov-report/block-navigation.js", 27, 8), (__ARIANA_parentId) => { return missingCoverageElements.item(__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/coverage/lcov-report/block-navigation.js", 27, 37), (__ARIANA_parentId) => { return index }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/coverage/lcov-report/block-navigation.js", 27, 41))).classList.add('highlighted') }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/coverage/lcov-report/block-navigation.js", 27, 71));
    }

    function makeCurrent(index) {        const __ARIANA_parentId = __ARIANA_tracer.generateOrphanId(); 
        __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/coverage/lcov-report/block-navigation.js", 31, 8), (__ARIANA_parentId) => { return toggleClass(__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/coverage/lcov-report/block-navigation.js", 31, 20), (__ARIANA_parentId) => { return index }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/coverage/lcov-report/block-navigation.js", 31, 24))) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/coverage/lcov-report/block-navigation.js", 31, 25));
        currentIndex = index;
        __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/coverage/lcov-report/block-navigation.js", 33, 8), (__ARIANA_parentId) => { return missingCoverageElements.item(__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/coverage/lcov-report/block-navigation.js", 33, 37), (__ARIANA_parentId) => { return index }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/coverage/lcov-report/block-navigation.js", 33, 41))).scrollIntoView({
            behavior: 'smooth',
            block: 'center',
            inline: 'center'
        }) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/coverage/lcov-report/block-navigation.js", 37, 9));
    }

    function goToPrevious() {        const __ARIANA_parentId = __ARIANA_tracer.generateOrphanId(); 
        var nextIndex = 0;
        if (__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/coverage/lcov-report/block-navigation.js", 42, 12), (__ARIANA_parentId) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/coverage/lcov-report/block-navigation.js", 42, 12), (__ARIANA_parentId) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/coverage/lcov-report/block-navigation.js", 42, 12), (__ARIANA_parentId) => { return typeof __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/coverage/lcov-report/block-navigation.js", 42, 19), (__ARIANA_parentId) => { return currentIndex }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/coverage/lcov-report/block-navigation.js", 42, 30)) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/coverage/lcov-report/block-navigation.js", 42, 30)) !== 'number' }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/coverage/lcov-report/block-navigation.js", 42, 43)) || __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/coverage/lcov-report/block-navigation.js", 42, 48), (__ARIANA_parentId) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/coverage/lcov-report/block-navigation.js", 42, 48), (__ARIANA_parentId) => { return currentIndex }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/coverage/lcov-report/block-navigation.js", 42, 59)) === 0 }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/coverage/lcov-report/block-navigation.js", 42, 65)) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/coverage/lcov-report/block-navigation.js", 42, 65))) {
            nextIndex = __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/coverage/lcov-report/block-navigation.js", 43, 24), (__ARIANA_parentId) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/coverage/lcov-report/block-navigation.js", 43, 24), (__ARIANA_parentId) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/coverage/lcov-report/block-navigation.js", 43, 24), (__ARIANA_parentId) => { return missingCoverageElements }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/coverage/lcov-report/block-navigation.js", 43, 46)).length }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/coverage/lcov-report/block-navigation.js", 43, 53)) - 1 }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/coverage/lcov-report/block-navigation.js", 43, 57));
        } else if (__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/coverage/lcov-report/block-navigation.js", 44, 19), (__ARIANA_parentId) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/coverage/lcov-report/block-navigation.js", 44, 19), (__ARIANA_parentId) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/coverage/lcov-report/block-navigation.js", 44, 19), (__ARIANA_parentId) => { return missingCoverageElements }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/coverage/lcov-report/block-navigation.js", 44, 41)).length }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/coverage/lcov-report/block-navigation.js", 44, 48)) > 1 }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/coverage/lcov-report/block-navigation.js", 44, 52))) {
            nextIndex = __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/coverage/lcov-report/block-navigation.js", 45, 24), (__ARIANA_parentId) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/coverage/lcov-report/block-navigation.js", 45, 24), (__ARIANA_parentId) => { return currentIndex }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/coverage/lcov-report/block-navigation.js", 45, 35)) - 1 }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/coverage/lcov-report/block-navigation.js", 45, 39));
        }

        __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/coverage/lcov-report/block-navigation.js", 48, 8), (__ARIANA_parentId) => { return makeCurrent(__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/coverage/lcov-report/block-navigation.js", 48, 20), (__ARIANA_parentId) => { return nextIndex }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/coverage/lcov-report/block-navigation.js", 48, 28))) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/coverage/lcov-report/block-navigation.js", 48, 29));
    }

    function goToNext() {        const __ARIANA_parentId = __ARIANA_tracer.generateOrphanId(); 
        var nextIndex = 0;

        if (
            __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/coverage/lcov-report/block-navigation.js", 55, 12), (__ARIANA_parentId) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/coverage/lcov-report/block-navigation.js", 55, 12), (__ARIANA_parentId) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/coverage/lcov-report/block-navigation.js", 55, 12), (__ARIANA_parentId) => { return typeof __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/coverage/lcov-report/block-navigation.js", 55, 19), (__ARIANA_parentId) => { return currentIndex }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/coverage/lcov-report/block-navigation.js", 55, 30)) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/coverage/lcov-report/block-navigation.js", 55, 30)) === 'number' }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/coverage/lcov-report/block-navigation.js", 55, 43)) &&
            __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/coverage/lcov-report/block-navigation.js", 56, 12), (__ARIANA_parentId) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/coverage/lcov-report/block-navigation.js", 56, 12), (__ARIANA_parentId) => { return currentIndex }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/coverage/lcov-report/block-navigation.js", 56, 23)) < __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/coverage/lcov-report/block-navigation.js", 56, 27), (__ARIANA_parentId) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/coverage/lcov-report/block-navigation.js", 56, 27), (__ARIANA_parentId) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/coverage/lcov-report/block-navigation.js", 56, 27), (__ARIANA_parentId) => { return missingCoverageElements }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/coverage/lcov-report/block-navigation.js", 56, 49)).length }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/coverage/lcov-report/block-navigation.js", 56, 56)) - 1 }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/coverage/lcov-report/block-navigation.js", 56, 60)) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/coverage/lcov-report/block-navigation.js", 56, 60)) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/coverage/lcov-report/block-navigation.js", 56, 60))
        ) {
            nextIndex = __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/coverage/lcov-report/block-navigation.js", 58, 24), (__ARIANA_parentId) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/coverage/lcov-report/block-navigation.js", 58, 24), (__ARIANA_parentId) => { return currentIndex }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/coverage/lcov-report/block-navigation.js", 58, 35)) + 1 }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/coverage/lcov-report/block-navigation.js", 58, 39));
        }

        __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/coverage/lcov-report/block-navigation.js", 61, 8), (__ARIANA_parentId) => { return makeCurrent(__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/coverage/lcov-report/block-navigation.js", 61, 20), (__ARIANA_parentId) => { return nextIndex }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/coverage/lcov-report/block-navigation.js", 61, 28))) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/coverage/lcov-report/block-navigation.js", 61, 29));
    }

    return function jump(event) {        const __ARIANA_parentId = __ARIANA_tracer.generateOrphanId(); 
        if (
            __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/coverage/lcov-report/block-navigation.js", 66, 12), (__ARIANA_parentId) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/coverage/lcov-report/block-navigation.js", 66, 12), (__ARIANA_parentId) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/coverage/lcov-report/block-navigation.js", 66, 12), (__ARIANA_parentId) => { return document.getElementById('fileSearch') }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/coverage/lcov-report/block-navigation.js", 66, 48)) === __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/coverage/lcov-report/block-navigation.js", 66, 54), (__ARIANA_parentId) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/coverage/lcov-report/block-navigation.js", 66, 54), (__ARIANA_parentId) => { return document }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/coverage/lcov-report/block-navigation.js", 66, 61)).activeElement }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/coverage/lcov-report/block-navigation.js", 66, 75)) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/coverage/lcov-report/block-navigation.js", 66, 75)) &&
            __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/coverage/lcov-report/block-navigation.js", 67, 12), (__ARIANA_parentId) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/coverage/lcov-report/block-navigation.js", 67, 12), (__ARIANA_parentId) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/coverage/lcov-report/block-navigation.js", 67, 12), (__ARIANA_parentId) => { return document }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/coverage/lcov-report/block-navigation.js", 67, 19)).activeElement }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/coverage/lcov-report/block-navigation.js", 67, 33)) != null }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/coverage/lcov-report/block-navigation.js", 67, 41)) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/coverage/lcov-report/block-navigation.js", 67, 41))
        ) {
            // if we're currently focused on the search input, we don't want to navigate
            return;
        }

        switch (__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/coverage/lcov-report/block-navigation.js", 73, 16), (__ARIANA_parentId) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/coverage/lcov-report/block-navigation.js", 73, 16), (__ARIANA_parentId) => { return event }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/coverage/lcov-report/block-navigation.js", 73, 20)).which }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/coverage/lcov-report/block-navigation.js", 73, 26))) {
            case 78: // n
            case 74: // j
                __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/coverage/lcov-report/block-navigation.js", 76, 16), (__ARIANA_parentId) => { return goToNext() }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/coverage/lcov-report/block-navigation.js", 76, 25));
                break;
            case 66: // b
            case 75: // k
            case 80: // p
                __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/coverage/lcov-report/block-navigation.js", 81, 16), (__ARIANA_parentId) => { return goToPrevious() }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/coverage/lcov-report/block-navigation.js", 81, 29));
                break;
        }
    };
})() }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/coverage/lcov-report/block-navigation.js", 85, 3));
__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/coverage/lcov-report/block-navigation.js", 86, 0), (__ARIANA_parentId) => { return window.addEventListener('keydown', __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/coverage/lcov-report/block-navigation.js", 86, 35), (__ARIANA_parentId) => { return jumpToCode }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/coverage/lcov-report/block-navigation.js", 86, 44))) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/coverage/lcov-report/block-navigation.js", 86, 45));
