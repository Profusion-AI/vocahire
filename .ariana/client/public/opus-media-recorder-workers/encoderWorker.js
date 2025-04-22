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
function initWorker (workerGlobalScope) {  const __ARIANA_parentId = __ARIANA_tracer.generateOrphanId(); 
  const WaveEncoder = __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/encoderWorker.js", 1, 22), (__ARIANA_parentId) => { return require('./WaveEncoder.js') }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/encoderWorker.js", 1, 48));
  const WebMOpusEncoder = __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/encoderWorker.js", 2, 26), (__ARIANA_parentId) => { return require('./WebMOpusEncoder.js') }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/encoderWorker.js", 2, 56));
  const OggOpusEncoder = __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/encoderWorker.js", 3, 25), (__ARIANA_parentId) => { return require('./OggOpusEncoder.js') }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/encoderWorker.js", 3, 54));

  let encoder;

  workerGlobalScope.onmessage = function (e) {    const __ARIANA_parentId = __ARIANA_tracer.generateOrphanId(); 
    const { command } = __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/encoderWorker.js", 8, 24), (__ARIANA_parentId) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/encoderWorker.js", 8, 24), (__ARIANA_parentId) => { return e }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/encoderWorker.js", 8, 24)).data }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/encoderWorker.js", 8, 29));
    switch (command) {
      case 'loadEncoder':
        const { mimeType, wasmPath } = __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/encoderWorker.js", 11, 39), (__ARIANA_parentId) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/encoderWorker.js", 11, 39), (__ARIANA_parentId) => { return e }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/encoderWorker.js", 11, 39)).data }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/encoderWorker.js", 11, 44));
        // Setting encoder module
        let encoderModule;
        switch (mimeType) {
          case 'audio/wav':
          case 'audio/wave':
            encoderModule = WaveEncoder;
            break;

          case 'audio/webm':
            encoderModule = WebMOpusEncoder;
            break;

          case 'audio/ogg':
            encoderModule = OggOpusEncoder;
            break;
        }
        // Override Emscripten configuration
        let moduleOverrides = {};
        if (wasmPath) {
          moduleOverrides['locateFile'] = function (path, scriptDirectory) {            const __ARIANA_parentId = __ARIANA_tracer.generateOrphanId(); 
            return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/encoderWorker.js", 32, 19), (__ARIANA_parentId) => { return path.match(/.wasm/) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/encoderWorker.js", 32, 37)) ? wasmPath : __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/encoderWorker.js", 32, 52), (__ARIANA_parentId) => { return (__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/encoderWorker.js", 32, 53), (__ARIANA_parentId) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/encoderWorker.js", 32, 53), (__ARIANA_parentId) => { return scriptDirectory }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/encoderWorker.js", 32, 67)) + __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/encoderWorker.js", 32, 71), (__ARIANA_parentId) => { return path }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/encoderWorker.js", 32, 74)) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/encoderWorker.js", 32, 74))) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/encoderWorker.js", 32, 75));
          };
        }
        // Initialize the module
        __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/encoderWorker.js", 36, 8), (__ARIANA_parentId) => { return encoderModule(__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/encoderWorker.js", 36, 22), (__ARIANA_parentId) => { return moduleOverrides }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/encoderWorker.js", 36, 36))).then(Module => {          const __ARIANA_parentId = __ARIANA_tracer.generateOrphanId(); 
          encoder = Module;
          // Notify the host ready to accept 'init' message.
          __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/encoderWorker.js", 39, 10), (__ARIANA_parentId) => { return self.postMessage({ command: 'readyToInit' }) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/encoderWorker.js", 39, 53));
        }) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/encoderWorker.js", 40, 9));
        break;

      case 'init':
        const { sampleRate, channelCount, bitsPerSecond } = __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/encoderWorker.js", 44, 60), (__ARIANA_parentId) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/encoderWorker.js", 44, 60), (__ARIANA_parentId) => { return e }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/encoderWorker.js", 44, 60)).data }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/encoderWorker.js", 44, 65));
        __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/encoderWorker.js", 45, 8), (__ARIANA_parentId) => { return encoder.init(__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/encoderWorker.js", 45, 21), (__ARIANA_parentId) => { return sampleRate }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/encoderWorker.js", 45, 30)), __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/encoderWorker.js", 45, 33), (__ARIANA_parentId) => { return channelCount }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/encoderWorker.js", 45, 44)), __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/encoderWorker.js", 45, 47), (__ARIANA_parentId) => { return bitsPerSecond }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/encoderWorker.js", 45, 59))) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/encoderWorker.js", 45, 60));
        break;

      case 'pushInputData':
        const { channelBuffers, length, duration } = __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/encoderWorker.js", 49, 53), (__ARIANA_parentId) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/encoderWorker.js", 49, 53), (__ARIANA_parentId) => { return e }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/encoderWorker.js", 49, 53)).data }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/encoderWorker.js", 49, 58)); // eslint-disable-line
        // On Chrome, Float32Array doesn't recognize its buffer after
        // being transferred, making the size of ArrayBuffer 0.
        // This bug is found in Chrome 66.0.3359.181 (2018).
        // It is fixed since 2019.
        // So re-create Float32Array right after a web worker received it.
        for (let i = 0; __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/encoderWorker.js", 55, 24), (__ARIANA_parentId) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/encoderWorker.js", 55, 24), (__ARIANA_parentId) => { return i }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/encoderWorker.js", 55, 24)) < __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/encoderWorker.js", 55, 28), (__ARIANA_parentId) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/encoderWorker.js", 55, 28), (__ARIANA_parentId) => { return channelBuffers }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/encoderWorker.js", 55, 41)).length }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/encoderWorker.js", 55, 48)) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/encoderWorker.js", 55, 48)); __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/encoderWorker.js", 55, 51), (__ARIANA_parentId) => { return i++ }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/encoderWorker.js", 55, 53))) {
          channelBuffers[i] = __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/encoderWorker.js", 56, 30), (__ARIANA_parentId) => { return new Float32Array(__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/encoderWorker.js", 56, 47), (__ARIANA_parentId) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/encoderWorker.js", 56, 47), (__ARIANA_parentId) => { return channelBuffers[__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/encoderWorker.js", 56, 62), (__ARIANA_parentId) => { return i }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/encoderWorker.js", 56, 62))] }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/encoderWorker.js", 56, 63)).buffer }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/encoderWorker.js", 56, 70))) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/encoderWorker.js", 56, 71));
        }

        __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/encoderWorker.js", 59, 8), (__ARIANA_parentId) => { return encoder.encode(__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/encoderWorker.js", 59, 23), (__ARIANA_parentId) => { return channelBuffers }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/encoderWorker.js", 59, 36))) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/encoderWorker.js", 59, 37));
        break;

      case 'getEncodedData':
      case 'done':
        if (__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/encoderWorker.js", 64, 12), (__ARIANA_parentId) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/encoderWorker.js", 64, 12), (__ARIANA_parentId) => { return command }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/encoderWorker.js", 64, 18)) === 'done' }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/encoderWorker.js", 64, 29))) {
          __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/encoderWorker.js", 65, 10), (__ARIANA_parentId) => { return encoder.close() }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/encoderWorker.js", 65, 24));
        }

        const buffers = __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/encoderWorker.js", 68, 24), (__ARIANA_parentId) => { return encoder.flush() }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/encoderWorker.js", 68, 38));
        __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/encoderWorker.js", 69, 8), (__ARIANA_parentId) => { return self.postMessage({
          command: __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/encoderWorker.js", 70, 19), (__ARIANA_parentId) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/encoderWorker.js", 70, 19), (__ARIANA_parentId) => { return command }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/encoderWorker.js", 70, 25)) === 'done' }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/encoderWorker.js", 70, 36)) ? 'lastEncodedData' : 'encodedData',
          buffers
        }, __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/encoderWorker.js", 72, 11), (__ARIANA_parentId) => { return buffers }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/encoderWorker.js", 72, 17))) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/encoderWorker.js", 72, 18));

        if (__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/encoderWorker.js", 74, 12), (__ARIANA_parentId) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/encoderWorker.js", 74, 12), (__ARIANA_parentId) => { return command }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/encoderWorker.js", 74, 18)) === 'done' }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/encoderWorker.js", 74, 29))) {
          __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/encoderWorker.js", 75, 10), (__ARIANA_parentId) => { return self.close() }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/encoderWorker.js", 75, 21));
        }
        break;

      default:
        // Ignore
        break;
    }
  };
}

/* global WorkerGlobalScope */
// Run only if it is in web worker environment
if (__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/encoderWorker.js", 88, 4), (__ARIANA_parentId) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/encoderWorker.js", 88, 4), (__ARIANA_parentId) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/encoderWorker.js", 88, 4), (__ARIANA_parentId) => { return typeof __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/encoderWorker.js", 88, 11), (__ARIANA_parentId) => { return WorkerGlobalScope }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/encoderWorker.js", 88, 27)) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/encoderWorker.js", 88, 27)) !== 'undefined' }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/encoderWorker.js", 88, 43)) &&
    __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/encoderWorker.js", 89, 4), (__ARIANA_parentId) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/encoderWorker.js", 89, 4), (__ARIANA_parentId) => { return self }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/encoderWorker.js", 89, 7)) instanceof __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/encoderWorker.js", 89, 20), (__ARIANA_parentId) => { return WorkerGlobalScope }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/encoderWorker.js", 89, 36)) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/encoderWorker.js", 89, 36)) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/encoderWorker.js", 89, 36))) {
  __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/encoderWorker.js", 90, 2), (__ARIANA_parentId) => { return initWorker(__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/encoderWorker.js", 90, 13), (__ARIANA_parentId) => { return self }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/encoderWorker.js", 90, 16))) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/encoderWorker.js", 90, 17));
}

/**
 * TODO: This line causes undefined symbol: __webpack_require__
 * So comment out until figuring out the solution
 */
module.exports = initWorker;
