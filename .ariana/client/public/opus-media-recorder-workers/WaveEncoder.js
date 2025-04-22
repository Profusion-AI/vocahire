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
const { writeString } = __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 0, 24), (__ARIANA_parentId) => { return require('./commonFunctions.js') }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 0, 54));

const BYTES_PER_SAMPLE = __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 2, 25), (__ARIANA_parentId) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 2, 25), (__ARIANA_parentId) => { return Int16Array }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 2, 34)).BYTES_PER_ELEMENT }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 2, 52)); // This means 16-bit wav file.

class WaveEncoder {
  /**
   * Contructor
   */
  constructor (inputSampleRate, channelCount, bitsPerSecond) {
    this.config = {
      inputSampleRate,
      channelCount
    };
    this.encodedBuffers = [];
  }

  /**
   * Encode buffers and then store.
   * @param {Float32Array[]} channelBuffers - original array of Float32Array.buffer
   *                                         from inputBuffer.getChannelData().
   */
  encode (channelBuffers) {
    const length = __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 22, 19), (__ARIANA_parentId) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 22, 19), (__ARIANA_parentId) => { return channelBuffers[0] }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 22, 35)).length }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 22, 42)); // Number of frames, in other words, the length of each channelBuffers.
    const encodedBuffer = __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 23, 26), (__ARIANA_parentId) => { return new ArrayBuffer(__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 23, 42), (__ARIANA_parentId) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 23, 42), (__ARIANA_parentId) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 23, 42), (__ARIANA_parentId) => { return length }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 23, 47)) * __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 23, 51), (__ARIANA_parentId) => { return BYTES_PER_SAMPLE }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 23, 66)) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 23, 66)) * __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 23, 70), (__ARIANA_parentId) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 23, 70), (__ARIANA_parentId) => { return this.config }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 23, 80)).channelCount }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 23, 93)) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 23, 93))) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 23, 94));
    const encodedView = __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 24, 24), (__ARIANA_parentId) => { return new DataView(__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 24, 37), (__ARIANA_parentId) => { return encodedBuffer }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 24, 49))) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 24, 50));

    // Convert Float32 to Int16
    for (let ch = 0; __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 27, 21), (__ARIANA_parentId) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 27, 21), (__ARIANA_parentId) => { return ch }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 27, 22)) < __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 27, 26), (__ARIANA_parentId) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 27, 26), (__ARIANA_parentId) => { return this.config }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 27, 36)).channelCount }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 27, 49)) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 27, 49)); __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 27, 52), (__ARIANA_parentId) => { return ch++ }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 27, 55))) {
      let channelSamples = __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 28, 27), (__ARIANA_parentId) => { return channelBuffers[__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 28, 42), (__ARIANA_parentId) => { return ch }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 28, 43))] }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 28, 44));

      for (let i = 0; __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 30, 22), (__ARIANA_parentId) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 30, 22), (__ARIANA_parentId) => { return i }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 30, 22)) < __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 30, 26), (__ARIANA_parentId) => { return length }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 30, 31)) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 30, 31)); __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 30, 34), (__ARIANA_parentId) => { return i++ }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 30, 36))) {
        // Clamp value
        let sample = __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 32, 21), (__ARIANA_parentId) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 32, 21), (__ARIANA_parentId) => { return (__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 32, 22), (__ARIANA_parentId) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 32, 22), (__ARIANA_parentId) => { return channelSamples[__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 32, 37), (__ARIANA_parentId) => { return i }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 32, 37))] }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 32, 38)) * 0x7FFF }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 32, 47))) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 32, 48)) | 0 }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 32, 52));
        if (__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 33, 12), (__ARIANA_parentId) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 33, 12), (__ARIANA_parentId) => { return sample }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 33, 17)) > 0x7FFF }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 33, 26))) {
          sample = __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 34, 19), (__ARIANA_parentId) => { return 0x7FFF | 0 }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 34, 28));
        } else if (__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 35, 19), (__ARIANA_parentId) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 35, 19), (__ARIANA_parentId) => { return sample }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 35, 24)) < __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 35, 28), (__ARIANA_parentId) => { return -0x8000 }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 35, 34)) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 35, 34))) {
          sample = __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 36, 19), (__ARIANA_parentId) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 36, 19), (__ARIANA_parentId) => { return -0x8000 }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 36, 25)) | 0 }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 36, 29));
        }
        // Then store
        const offset = __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 39, 23), (__ARIANA_parentId) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 39, 23), (__ARIANA_parentId) => { return (__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 39, 24), (__ARIANA_parentId) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 39, 24), (__ARIANA_parentId) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 39, 24), (__ARIANA_parentId) => { return i }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 39, 24)) * __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 39, 28), (__ARIANA_parentId) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 39, 28), (__ARIANA_parentId) => { return this.config }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 39, 38)).channelCount }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 39, 51)) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 39, 51)) + __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 39, 55), (__ARIANA_parentId) => { return ch }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 39, 56)) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 39, 56))) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 39, 57)) * __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 39, 61), (__ARIANA_parentId) => { return BYTES_PER_SAMPLE }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 39, 76)) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 39, 76));
        __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 40, 8), (__ARIANA_parentId) => { return encodedView.setInt16(__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 40, 29), (__ARIANA_parentId) => { return offset }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 40, 34)), __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 40, 37), (__ARIANA_parentId) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 40, 37), (__ARIANA_parentId) => { return sample }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 40, 42)) | 0 }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 40, 46)), true) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 40, 53));
      }
    }
    __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 43, 4), (__ARIANA_parentId) => { return this.encodedBuffers.push(__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 43, 29), (__ARIANA_parentId) => { return encodedBuffer }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 43, 41))) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 43, 42));
  }

  /**
   * Create and return a header buffer.
   */
  getHeader () {
    /**
     * Get stored encoding result with Wave file format header
     * Reference: http://www-mmsp.ece.mcgill.ca/Documents/AudioFormats/WAVE/WAVE.html
     */
    // Create header data
    let dataLength = __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 55, 21), (__ARIANA_parentId) => { return this.encodedBuffers.reduce((acc, cur) => {     const __ARIANA_parentId = __ARIANA_tracer.generateOrphanId(); return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 55, 62), (__ARIANA_parentId) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 55, 62), (__ARIANA_parentId) => { return acc }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 55, 64)) + __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 55, 68), (__ARIANA_parentId) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 55, 68), (__ARIANA_parentId) => { return cur }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 55, 70)).byteLength }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 55, 81)) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 55, 81)) }, 0) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 55, 85));
    let header = __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 56, 17), (__ARIANA_parentId) => { return new ArrayBuffer(44) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 56, 35));
    let view = __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 57, 15), (__ARIANA_parentId) => { return new DataView(__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 57, 28), (__ARIANA_parentId) => { return header }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 57, 33))) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 57, 34));
    // RIFF identifier 'RIFF'
    __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 59, 4), (__ARIANA_parentId) => { return writeString(__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 59, 16), (__ARIANA_parentId) => { return view }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 59, 19)), 0, 'RIFF') }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 59, 31));
    // file length minus RIFF identifier length and file description length
    __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 61, 4), (__ARIANA_parentId) => { return view.setUint32(4, __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 61, 22), (__ARIANA_parentId) => { return 36 + __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 61, 27), (__ARIANA_parentId) => { return dataLength }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 61, 36)) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 61, 36)), true) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 61, 43));
    // RIFF type 'WAVE'
    __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 63, 4), (__ARIANA_parentId) => { return writeString(__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 63, 16), (__ARIANA_parentId) => { return view }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 63, 19)), 8, 'WAVE') }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 63, 31));
    // format chunk identifier 'fmt '
    __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 65, 4), (__ARIANA_parentId) => { return writeString(__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 65, 16), (__ARIANA_parentId) => { return view }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 65, 19)), 12, 'fmt ') }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 65, 32));
    // format chunk length
    __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 67, 4), (__ARIANA_parentId) => { return view.setUint32(16, 16, true) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 67, 31));
    // sample format (raw)
    __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 69, 4), (__ARIANA_parentId) => { return view.setUint16(20, 1, true) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 69, 30));
    // channel count
    __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 71, 4), (__ARIANA_parentId) => { return view.setUint16(22, __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 71, 23), (__ARIANA_parentId) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 71, 23), (__ARIANA_parentId) => { return this.config }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 71, 33)).channelCount }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 71, 46)), true) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 71, 53));
    // sample rate
    __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 73, 4), (__ARIANA_parentId) => { return view.setUint32(24, __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 73, 23), (__ARIANA_parentId) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 73, 23), (__ARIANA_parentId) => { return this.config }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 73, 33)).inputSampleRate }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 73, 49)), true) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 73, 56));
    // byte rate (sample rate * block align)
    __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 75, 4), (__ARIANA_parentId) => { return view.setUint32(28, __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 75, 23), (__ARIANA_parentId) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 75, 23), (__ARIANA_parentId) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 75, 23), (__ARIANA_parentId) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 75, 23), (__ARIANA_parentId) => { return this.config }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 75, 33)).inputSampleRate }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 75, 49)) * __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 75, 53), (__ARIANA_parentId) => { return BYTES_PER_SAMPLE }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 75, 68)) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 75, 68)) * __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 75, 72), (__ARIANA_parentId) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 75, 72), (__ARIANA_parentId) => { return this.config }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 75, 82)).channelCount }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 75, 95)) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 75, 95)), true) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 75, 102));
    // block align (channel count * bytes per sample)
    __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 77, 4), (__ARIANA_parentId) => { return view.setUint16(32, __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 77, 23), (__ARIANA_parentId) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 77, 23), (__ARIANA_parentId) => { return BYTES_PER_SAMPLE }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 77, 38)) * __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 77, 42), (__ARIANA_parentId) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 77, 42), (__ARIANA_parentId) => { return this.config }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 77, 52)).channelCount }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 77, 65)) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 77, 65)), true) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 77, 72));
    // bits per sample
    __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 79, 4), (__ARIANA_parentId) => { return view.setUint16(34, __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 79, 23), (__ARIANA_parentId) => { return 8 * __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 79, 27), (__ARIANA_parentId) => { return BYTES_PER_SAMPLE }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 79, 42)) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 79, 42)), true) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 79, 49));
    // data chunk identifier 'data'
    __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 81, 4), (__ARIANA_parentId) => { return writeString(__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 81, 16), (__ARIANA_parentId) => { return view }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 81, 19)), 36, 'data') }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 81, 32));
    // data chunk length
    __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 83, 4), (__ARIANA_parentId) => { return view.setUint32(40, __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 83, 23), (__ARIANA_parentId) => { return dataLength }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 83, 32)), true) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 83, 39));

    return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 85, 11), (__ARIANA_parentId) => { return header }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 85, 16));
  }
}

/**
 * As the name states, it emulates Emscripten module behavior.
 * @param {EmscriptenModule} Module
 */
function emscriptenModuleEmulator (Module) {  const __ARIANA_parentId = __ARIANA_tracer.generateOrphanId(); 
  return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 94, 9), (__ARIANA_parentId) => { return new Promise(function (resolve, reject) {    const __ARIANA_parentId = __ARIANA_tracer.generateOrphanId(); 
    Module = __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 95, 13), (__ARIANA_parentId) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 95, 13), (__ARIANA_parentId) => { return typeof __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 95, 20), (__ARIANA_parentId) => { return Module }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 95, 25)) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 95, 25)) !== 'undefined' }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 95, 41)) ? __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 95, 45), (__ARIANA_parentId) => { return (__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 95, 46), (__ARIANA_parentId) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 95, 46), (__ARIANA_parentId) => { return Module }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 95, 51)) || {} }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 95, 57))) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 95, 58))
                                           : {};

    /**
     * Define the encoder module interface. The worker will interact with
     * the encoder via those functions only.
     */
    Module.init = function (inputSampleRate, channelCount, bitsPerSecond) {      const __ARIANA_parentId = __ARIANA_tracer.generateOrphanId(); 
      Module.encoder = __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 103, 23), (__ARIANA_parentId) => { return new WaveEncoder(__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 103, 39), (__ARIANA_parentId) => { return inputSampleRate }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 103, 53)), __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 103, 56), (__ARIANA_parentId) => { return channelCount }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 103, 67)), __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 103, 70), (__ARIANA_parentId) => { return bitsPerSecond }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 103, 82))) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 103, 83));
    };

    Module.encode = function (buffers) {      const __ARIANA_parentId = __ARIANA_tracer.generateOrphanId(); 
      __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 107, 6), (__ARIANA_parentId) => { return Module.encoder.encode(__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 107, 28), (__ARIANA_parentId) => { return buffers }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 107, 34))) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 107, 35));
    };

    Module.flush = function () {      const __ARIANA_parentId = __ARIANA_tracer.generateOrphanId(); 
      let header = __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 111, 19), (__ARIANA_parentId) => { return Module.encoder.getHeader() }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 111, 44));
      let body = __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 112, 17), (__ARIANA_parentId) => { return Module.encoder.encodedBuffers.splice(0, __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 112, 57), (__ARIANA_parentId) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 112, 57), (__ARIANA_parentId) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 112, 57), (__ARIANA_parentId) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 112, 57), (__ARIANA_parentId) => { return Module }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 112, 62)).encoder }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 112, 70)).encodedBuffers }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 112, 85)).length }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 112, 92))) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 112, 93));
      return [__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 113, 14), (__ARIANA_parentId) => { return header }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 113, 19)), ...body];
    };

    Module.close = function () {      const __ARIANA_parentId = __ARIANA_tracer.generateOrphanId(); 
      // Nothing to do.
    };

    __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 120, 4), (__ARIANA_parentId) => { return resolve(__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 120, 12), (__ARIANA_parentId) => { return Module }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 120, 17))) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 120, 18));
  }) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/WaveEncoder.js", 121, 3));
}

module.exports = emscriptenModuleEmulator;
