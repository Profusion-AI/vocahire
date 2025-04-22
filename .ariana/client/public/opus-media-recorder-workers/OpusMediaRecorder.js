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
const { EventTarget, defineEventAttribute } = __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 0, 46), (__ARIANA_parentId) => { return require('event-target-shim') }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 0, 73));
const { detect } = __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 1, 19), (__ARIANA_parentId) => { return require('detect-browser') }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 1, 43));
const browser = __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 2, 16), (__ARIANA_parentId) => { return detect() }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 2, 23));

const AudioContext = __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 4, 21), (__ARIANA_parentId) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 4, 21), (__ARIANA_parentId) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 4, 21), (__ARIANA_parentId) => { return global }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 4, 26)).AudioContext }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 4, 39)) || __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 4, 44), (__ARIANA_parentId) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 4, 44), (__ARIANA_parentId) => { return global }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 4, 49)).webkitAudioContext }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 4, 68)) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 4, 68));
const BUFFER_SIZE = 4096;

/**
 * Reference: https://w3c.github.io/mediacapture-record/#mediarecorder-api
 * @extends EventTarget
 */
class OpusMediaRecorder extends EventTarget {
  /**
   * A function that returns the encoder web worker
   * @name workerFactory
   * @function
   * @returns {worker} An instance of ./encoderWorker.js web worker.
   */

  /**
   *
   * @param {MediaStream} stream - The MediaStream to be recorded. This will
   *          be the value of the stream attribute.
   * @param {MediaRecorderOptions} [options] - A dictionary of options to for
   *          the UA instructing how the recording will take part.
   *          options.mimeType, if present, will become the value of mimeType
   *          attribute.
   * @param {Object} [workerOptions] This is a NON-STANDARD options to
   *          configure how to import the web worker .wasm compiled binaries
   *          used for encoding.
   * @param {workerFactory} [workerOptions.encoderWorkerFactory] A factory
   *          function that create a web worker instance of ./encoderWorker.js
   *          and returns it. function(){return new Worker('./encoderWorker.umd.js')}
   *          is used by default. This is NON-STANDARD.
   * @param {string} [workerOptions.OggOpusEncoderWasmPath]
   *          Path of ./OggOpusEncoder.wasm which is used for OGG Opus encoding
   *          by the encoder worker. This is NON-STANDARD.
   * @param {string} [workerOptions.WebMOpusEncoderWasmPath]
   *          Path of ./WebMOpusEncoder.wasm which is used for WebM Opus encoding
   *          by the encoder worker. This is NON-STANDARD.
   */
  constructor (stream, options = {}, workerOptions = {}) {
    const { mimeType, audioBitsPerSecond, videoBitsPerSecond, bitsPerSecond } = options; // eslint-disable-line
    // NON-STANDARD options
    const { encoderWorkerFactory, OggOpusEncoderWasmPath, WebMOpusEncoderWasmPath } = workerOptions;

    __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 46, 4), (__ARIANA_parentId) => { return super() }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 46, 10));
    // Attributes for the specification conformance. These have their own getters.
    this._stream = stream;
    this._state = 'inactive';
    this._mimeType = __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 50, 21), (__ARIANA_parentId) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 50, 21), (__ARIANA_parentId) => { return mimeType }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 50, 28)) || '' }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 50, 34));
    this._audioBitsPerSecond = __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 51, 31), (__ARIANA_parentId) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 51, 31), (__ARIANA_parentId) => { return audioBitsPerSecond }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 51, 48)) || __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 51, 53), (__ARIANA_parentId) => { return bitsPerSecond }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 51, 65)) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 51, 65));
    /** @type {'inactive'|'readyToInit'|'encoding'|'closed'} */
    this.workerState = 'inactive';

    // Parse MIME Type
    if (__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 56, 8), (__ARIANA_parentId) => { return !__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 56, 9), (__ARIANA_parentId) => { return OpusMediaRecorder.isTypeSupported(__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 56, 43), (__ARIANA_parentId) => { return this._mimeType }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 56, 56))) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 56, 57)) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 56, 57))) {
      throw __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 57, 12), (__ARIANA_parentId) => { return new TypeError('invalid arguments, a MIME Type is not supported') }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 57, 75));
    }
    switch (__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 59, 12), (__ARIANA_parentId) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 59, 12), (__ARIANA_parentId) => { return OpusMediaRecorder._parseType(__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 59, 41), (__ARIANA_parentId) => { return this._mimeType }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 59, 54))) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 59, 55)).subtype }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 59, 63))) {
      case 'wave':
      case 'wav':
        this._mimeType = 'audio/wave';
        break;

      case 'webm':
        this._mimeType = 'audio/webm';
        break;

      case 'ogg':
        this._mimeType = 'audio/ogg';
        break;

      default:
        // Select a type depending on OS.
        switch (__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 75, 16), (__ARIANA_parentId) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 75, 16), (__ARIANA_parentId) => { return browser }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 75, 22)) && __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 75, 27), (__ARIANA_parentId) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 75, 27), (__ARIANA_parentId) => { return browser }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 75, 33)).name }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 75, 38)) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 75, 38))) {
          case 'chrome':
            this._mimeType = 'audio/webm';
            break;

          case 'firefox':
            this._mimeType = 'audio/ogg';
            break;

          case 'edge':
            this._mimeType = 'audio/webm';
            break;

          case 'ios':
          case 'safari':
            this._mimeType = 'audio/wave';
            break;

          default:
            this._mimeType = 'audio/webm';
        }
    }
    switch (__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 97, 12), (__ARIANA_parentId) => { return this._mimeType }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 97, 25))) {
      case 'audio/wave':
        this._wasmPath = ''; // wasm is not used
        break;

      case 'audio/webm':
        this._wasmPath = __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 103, 25), (__ARIANA_parentId) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 103, 25), (__ARIANA_parentId) => { return WebMOpusEncoderWasmPath }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 103, 47)) || '' }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 103, 53));
        break;

      case 'audio/ogg':
        this._wasmPath = __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 107, 25), (__ARIANA_parentId) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 107, 25), (__ARIANA_parentId) => { return OggOpusEncoderWasmPath }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 107, 46)) || '' }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 107, 52));
        break;

      default:
        throw __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 111, 14), (__ARIANA_parentId) => { return new Error(`Internal Error: Unexpected MIME Type: ${__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 111, 65), (__ARIANA_parentId) => { return this._mimeType }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 111, 78))}`) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 111, 81));
    }

    // Get current directory for worker
    let workerDir = '';
    if (__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 116, 8), (__ARIANA_parentId) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 116, 8), (__ARIANA_parentId) => { return document }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 116, 15)).currentScript }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 116, 29))) {
      workerDir = __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 117, 18), (__ARIANA_parentId) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 117, 18), (__ARIANA_parentId) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 117, 18), (__ARIANA_parentId) => { return document }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 117, 25)).currentScript }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 117, 39)).src }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 117, 43));
    } else if (__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 118, 15), (__ARIANA_parentId) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 118, 15), (__ARIANA_parentId) => { return self }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 118, 18)).location }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 118, 27))) {
      workerDir = __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 119, 18), (__ARIANA_parentId) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 119, 18), (__ARIANA_parentId) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 119, 18), (__ARIANA_parentId) => { return self }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 119, 21)).location }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 119, 30)).href }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 119, 35));
    }
    workerDir = __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 121, 16), (__ARIANA_parentId) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 121, 16), (__ARIANA_parentId) => { return workerDir.substr(0, __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 121, 36), (__ARIANA_parentId) => { return workerDir.lastIndexOf('/') }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 121, 61))) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 121, 62)) +
                '/encoderWorker.umd.js' }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 122, 38));
    // If worker function is imported via <script> tag, make it blob to get URL.
    if (__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 124, 8), (__ARIANA_parentId) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 124, 8), (__ARIANA_parentId) => { return typeof __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 124, 15), (__ARIANA_parentId) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 124, 15), (__ARIANA_parentId) => { return OpusMediaRecorder }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 124, 31)).encoderWorker }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 124, 45)) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 124, 45)) === 'function' }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 124, 60))) {
      workerDir = __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 125, 18), (__ARIANA_parentId) => { return URL.createObjectURL(__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 125, 38), (__ARIANA_parentId) => { return new Blob([`(${__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 125, 52), (__ARIANA_parentId) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 125, 52), (__ARIANA_parentId) => { return OpusMediaRecorder }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 125, 68)).encoderWorker }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 125, 82))})()`]) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 125, 89))) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 125, 90));
    }

    // Spawn a encoder worker
    this._workerFactory = __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 129, 26), (__ARIANA_parentId) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 129, 26), (__ARIANA_parentId) => { return typeof __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 129, 33), (__ARIANA_parentId) => { return encoderWorkerFactory }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 129, 52)) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 129, 52)) === 'function' }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 129, 67))
                            ? encoderWorkerFactory
                            : _ => {     const __ARIANA_parentId = __ARIANA_tracer.generateOrphanId(); return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 131, 35), (__ARIANA_parentId) => { return new Worker(__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 131, 46), (__ARIANA_parentId) => { return workerDir }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 131, 54))) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 131, 55)) };
    __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 132, 4), (__ARIANA_parentId) => { return this._spawnWorker() }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 132, 22));
  }

  /**
   * The MediaStream [GETUSERMEDIA] to be recorded.
   * @return {MediaStream}
   */
  get stream () {
    return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 140, 11), (__ARIANA_parentId) => { return this._stream }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 140, 22));
  }

  /**
   * The MIME type [RFC2046] that has been selected as the container for
   * recording. This entry includes all the parameters to the base
   * mimeType. The UA should be able to play back any of the MIME types
   * it supports for recording. For example, it should be able to display
   * a video recording in the HTML <video> tag. The default value for
   * this property is platform-specific.
   * @return {string}
   */
  get mimeType () {
    return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 153, 11), (__ARIANA_parentId) => { return this._mimeType }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 153, 24));
  }

  /**
   * The current state of the OpusMediaRecorder object. When the OpusMediaRecorder
   * is created, the UA MUST set this attribute to inactive.
   * @return {"inactive"|"recording"|"paused"}
   */
  get state () {
    return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 162, 11), (__ARIANA_parentId) => { return this._state }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 162, 21));
  }

  /**
   * The value of the Video encoding. Unsupported.
   * @return {undefined}
   */
  get videoBitsPerSecond () {
    // Video encoding is not supported
    return undefined;
  }

  /**
   * The value of the Audio encoding target bit rate that was passed to
   * the Platform (potentially truncated, rounded, etc), or the calculated one
   * if the user has specified bitsPerSecond.
   * @return {number|undefined}
   */
  get audioBitsPerSecond () {
    return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 181, 11), (__ARIANA_parentId) => { return this._audioBitsPerSecond }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 181, 34));
  }

  /**
   * Initialize worker
   */
  _spawnWorker () {
    this.worker = __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 188, 18), (__ARIANA_parentId) => { return this._workerFactory() }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 188, 38));
    this.worker.onmessage = (e) => {     const __ARIANA_parentId = __ARIANA_tracer.generateOrphanId(); return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 189, 35), (__ARIANA_parentId) => { return this._onmessageFromWorker(__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 189, 61), (__ARIANA_parentId) => { return e }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 189, 61))) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 189, 62)) };
    this.worker.onerror = (e) => {     const __ARIANA_parentId = __ARIANA_tracer.generateOrphanId(); return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 190, 33), (__ARIANA_parentId) => { return this._onerrorFromWorker(__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 190, 57), (__ARIANA_parentId) => { return e }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 190, 57))) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 190, 58)) };

    __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 192, 4), (__ARIANA_parentId) => { return this._postMessageToWorker('loadEncoder',
                              { mimeType: __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 193, 42), (__ARIANA_parentId) => { return this._mimeType }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 193, 55)),
                                wasmPath: __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 194, 42), (__ARIANA_parentId) => { return this._wasmPath }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 194, 55)) }) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 194, 58));
  }

  /**
   * Post message to the encoder web worker.
   * @param {"init"|"pushInputData"|"getEncodedData"|"done"} command - Type of message to send to the worker
   * @param {object} message - Payload to the worker
   */
  _postMessageToWorker (command, message = {}) {
    switch (command) {
      case 'loadEncoder':
        let { mimeType, wasmPath } = message;
        __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 206, 8), (__ARIANA_parentId) => { return this.worker.postMessage({ command, mimeType, wasmPath }) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 206, 63));
        break;

      case 'init':
        // Initialize the worker
        let { sampleRate, channelCount, bitsPerSecond } = message;
        __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 212, 8), (__ARIANA_parentId) => { return this.worker.postMessage({ command, sampleRate, channelCount, bitsPerSecond }) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 212, 84));
        this.workerState = 'encoding';

        // Start streaming
        __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 216, 8), (__ARIANA_parentId) => { return this.source.connect(__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 216, 28), (__ARIANA_parentId) => { return this.processor }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 216, 41))) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 216, 42));
        __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 217, 8), (__ARIANA_parentId) => { return this.processor.connect(__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 217, 31), (__ARIANA_parentId) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 217, 31), (__ARIANA_parentId) => { return this.context }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 217, 42)).destination }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 217, 54))) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 217, 55));
        let eventToPush = __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 218, 26), (__ARIANA_parentId) => { return new global.Event('start') }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 218, 50));
        __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 219, 8), (__ARIANA_parentId) => { return this.dispatchEvent(__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 219, 27), (__ARIANA_parentId) => { return eventToPush }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 219, 37))) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 219, 38));
        break;

      case 'pushInputData':
        // Pass input audio buffer to the encoder to encode.
        // The worker MAY trigger 'encodedData'.
        let { channelBuffers, length, duration } = message;
        __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 226, 8), (__ARIANA_parentId) => { return this.worker.postMessage({
          command, channelBuffers, length, duration
        }) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 228, 9));
        break;

      case 'getEncodedData':
        // Request encoded result.
        // Expected 'encodedData' event from the worker
        __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 234, 8), (__ARIANA_parentId) => { return this.worker.postMessage({ command }) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 234, 43));
        break;

      case 'done':
        // Tell encoder finallize the job and destory itself.
        // Expected 'lastEncodedData' event from the worker.
        __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 240, 8), (__ARIANA_parentId) => { return this.worker.postMessage({ command }) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 240, 43));
        break;

      default:
        // This is an error case
        throw __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 245, 14), (__ARIANA_parentId) => { return new Error('Internal Error: Incorrect postMessage requested.') }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 245, 74));
    }
  }

  /**
   * onmessage() callback from the worker.
   * @param {message} event - message from the worker
   */
  _onmessageFromWorker (event) {
    const { command, buffers } = __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 254, 33), (__ARIANA_parentId) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 254, 33), (__ARIANA_parentId) => { return event }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 254, 37)).data }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 254, 42));
    let eventToPush;
    switch (command) {
      case 'readyToInit':
        const { sampleRate, channelCount } = this;
        this.workerState = 'readyToInit';

        // If start() is already called initialize worker
        if (__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 262, 12), (__ARIANA_parentId) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 262, 12), (__ARIANA_parentId) => { return this.state }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 262, 21)) === 'recording' }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 262, 37))) {
          __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 263, 10), (__ARIANA_parentId) => { return this._postMessageToWorker('init',
                                    { sampleRate,
                                      channelCount,
                                      bitsPerSecond: __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 266, 53), (__ARIANA_parentId) => { return this.audioBitsPerSecond }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 266, 75))}) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 266, 77));
        }
        break;

      case 'encodedData':
      case 'lastEncodedData':
        let data = __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 272, 19), (__ARIANA_parentId) => { return new Blob(__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 272, 28), (__ARIANA_parentId) => { return buffers }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 272, 34)), {'type': __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 272, 46), (__ARIANA_parentId) => { return this._mimeType }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 272, 59))}) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 272, 61));
        eventToPush = __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 273, 22), (__ARIANA_parentId) => { return new global.Event('dataavailable') }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 273, 54));
        eventToPush.data = data;
        __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 275, 8), (__ARIANA_parentId) => { return this.dispatchEvent(__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 275, 27), (__ARIANA_parentId) => { return eventToPush }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 275, 37))) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 275, 38));

        // Detect of stop() called before
        if (__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 278, 12), (__ARIANA_parentId) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 278, 12), (__ARIANA_parentId) => { return command }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 278, 18)) === 'lastEncodedData' }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 278, 40))) {
          eventToPush = __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 279, 24), (__ARIANA_parentId) => { return new global.Event('stop') }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 279, 47));
          __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 280, 10), (__ARIANA_parentId) => { return this.dispatchEvent(__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 280, 29), (__ARIANA_parentId) => { return eventToPush }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 280, 39))) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 280, 40));

          this.workerState = 'closed';
        }
        break;

      default:
        break; // Ignore
    }
  }

  /**
   * onerror() callback from the worker.
   * @param {ErrorEvent} error - error object from the worker
   */
  _onerrorFromWorker (error) {
    // Stop stream first
    __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 297, 4), (__ARIANA_parentId) => { return this.source.disconnect() }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 297, 27));
    __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 298, 4), (__ARIANA_parentId) => { return this.processor.disconnect() }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 298, 30));

    __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 300, 4), (__ARIANA_parentId) => { return this.worker.terminate() }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 300, 26));
    this.workerState = 'closed';

    // Send message to host
    let message = __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 304, 18), (__ARIANA_parentId) => { return [
      __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 305, 6), (__ARIANA_parentId) => { return 'FileName: ' + __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 305, 21), (__ARIANA_parentId) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 305, 21), (__ARIANA_parentId) => { return error }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 305, 25)).filename }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 305, 34)) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 305, 34)),
      __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 306, 6), (__ARIANA_parentId) => { return 'LineNumber: ' + __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 306, 23), (__ARIANA_parentId) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 306, 23), (__ARIANA_parentId) => { return error }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 306, 27)).lineno }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 306, 34)) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 306, 34)),
      __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 307, 6), (__ARIANA_parentId) => { return 'Message: ' + __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 307, 20), (__ARIANA_parentId) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 307, 20), (__ARIANA_parentId) => { return error }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 307, 24)).message }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 307, 32)) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 307, 32))
    ].join(' - ') }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 308, 16));
    let errorToPush = __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 309, 22), (__ARIANA_parentId) => { return new global.Event('error') }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 309, 46));
    errorToPush.name = 'UnknownError';
    errorToPush.message = message;
    __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 312, 4), (__ARIANA_parentId) => { return this.dispatchEvent(__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 312, 23), (__ARIANA_parentId) => { return errorToPush }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 312, 33))) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 312, 34));
  }

  /**
   * Enable onaudioprocess() callback.
   * @param {number} timeslice - In seconds. OpusMediaRecorder should request data
   *                              from the worker every timeslice seconds.
   */
  _enableAudioProcessCallback (timeslice) {
    // pass frame buffers to the worker
    let elapsedTime = 0;
    this.processor.onaudioprocess = (e) => {      const __ARIANA_parentId = __ARIANA_tracer.generateOrphanId(); 
      const { inputBuffer, playbackTime } = e; // eslint-disable-line
      const { sampleRate, length, duration, numberOfChannels } = inputBuffer; // eslint-disable-line

      // Create channel buffers to pass to the worker
      const channelBuffers = __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 328, 29), (__ARIANA_parentId) => { return new Array(__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 328, 39), (__ARIANA_parentId) => { return numberOfChannels }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 328, 54))) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 328, 55));
      for (let i = 0; __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 329, 22), (__ARIANA_parentId) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 329, 22), (__ARIANA_parentId) => { return i }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 329, 22)) < __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 329, 26), (__ARIANA_parentId) => { return numberOfChannels }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 329, 41)) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 329, 41)); __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 329, 44), (__ARIANA_parentId) => { return i++ }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 329, 46))) {
        channelBuffers[i] = __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 330, 28), (__ARIANA_parentId) => { return inputBuffer.getChannelData(__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 330, 55), (__ARIANA_parentId) => { return i }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 330, 55))) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 330, 56));
      }

      // Pass data to the worker
      const message = { channelBuffers, length, duration };
      __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 335, 6), (__ARIANA_parentId) => { return this._postMessageToWorker('pushInputData', __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 335, 49), (__ARIANA_parentId) => { return message }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 335, 55))) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 335, 56));

      // Calculate time
      elapsedTime += duration;
      if (__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 339, 10), (__ARIANA_parentId) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 339, 10), (__ARIANA_parentId) => { return elapsedTime }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 339, 20)) >= __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 339, 25), (__ARIANA_parentId) => { return timeslice }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 339, 33)) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 339, 33))) {
        __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 340, 8), (__ARIANA_parentId) => { return this._postMessageToWorker('getEncodedData') }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 340, 50));
        elapsedTime = 0;
      }
    };
  }

  /**
   * Begins recording media; this method can optionally be passed a timeslice
   * argument with a value in milliseconds.
   * @param {number} timeslice - If this is specified, the media will be captured
   *        in separate chunks of that duration, rather than the default behavior
   *        of recording the media in a single large chunk. In other words, an
   *        undefined value of timeslice will be understood as the largest long value.
   */
  start (timeslice = __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 354, 21), (__ARIANA_parentId) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 354, 21), (__ARIANA_parentId) => { return Number }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 354, 26)).MAX_SAFE_INTEGER }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 354, 43))) {
    if (__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 355, 8), (__ARIANA_parentId) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 355, 8), (__ARIANA_parentId) => { return this.state }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 355, 17)) !== 'inactive' }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 355, 32))) {
      throw __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 356, 12), (__ARIANA_parentId) => { return new Error('DOMException: INVALID_STATE_ERR, state must be inactive.') }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 356, 80));
    }
    if (__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 358, 8), (__ARIANA_parentId) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 358, 8), (__ARIANA_parentId) => { return timeslice }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 358, 16)) < 0 }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 358, 20))) {
      throw __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 359, 12), (__ARIANA_parentId) => { return new TypeError('invalid arguments, timeslice should be 0 or higher.') }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 359, 79));
    }
    timeslice /= 1000; // Convert milliseconds to seconds

    // Check worker is closed (usually by stop()) and init.
    if (__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 364, 8), (__ARIANA_parentId) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 364, 8), (__ARIANA_parentId) => { return this.workerState }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 364, 23)) === 'closed' }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 364, 36))) {
      __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 365, 6), (__ARIANA_parentId) => { return this._spawnWorker() }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 365, 24));
    }

    // Get channel count and sampling rate
    // channelCount: https://www.w3.org/TR/mediacapture-streams/#media-track-settings
    // sampleRate: https://developer.mozilla.org/en-US/docs/Web/API/BaseAudioContext/sampleRate
    this.context = __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 371, 19), (__ARIANA_parentId) => { return new AudioContext() }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 371, 36));
    let tracks = __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 372, 17), (__ARIANA_parentId) => { return this.stream.getAudioTracks() }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 372, 44));
    if (__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 373, 8), (__ARIANA_parentId) => { return !__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 373, 9), (__ARIANA_parentId) => { return tracks[0] }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 373, 17)) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 373, 17))) {
      throw __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 374, 12), (__ARIANA_parentId) => { return new Error('DOMException: UnkownError, media track not found.') }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 374, 73));
    }
    this.channelCount = __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 376, 24), (__ARIANA_parentId) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 376, 24), (__ARIANA_parentId) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 376, 24), (__ARIANA_parentId) => { return tracks[0].getSettings() }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 376, 46)).channelCount }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 376, 59)) || 1 }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 376, 64));
    this.sampleRate = __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 377, 22), (__ARIANA_parentId) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 377, 22), (__ARIANA_parentId) => { return this.context }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 377, 33)).sampleRate }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 377, 44));

    /** @type {MediaStreamAudioSourceNode} */
    this.source = __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 380, 18), (__ARIANA_parentId) => { return this.context.createMediaStreamSource(__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 380, 55), (__ARIANA_parentId) => { return this.stream }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 380, 65))) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 380, 66));
    /** @type {ScriptProcessorNode} */
    this.processor = __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 382, 21), (__ARIANA_parentId) => { return this.context.createScriptProcessor(__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 382, 56), (__ARIANA_parentId) => { return BUFFER_SIZE }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 382, 66)), __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 382, 69), (__ARIANA_parentId) => { return this.channelCount }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 382, 85)), __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 382, 88), (__ARIANA_parentId) => { return this.channelCount }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 382, 104))) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 382, 105));

    // Start recording
    this._state = 'recording';
    __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 386, 4), (__ARIANA_parentId) => { return this._enableAudioProcessCallback(__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 386, 37), (__ARIANA_parentId) => { return timeslice }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 386, 45))) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 386, 46));

    // If the worker is already loaded then start
    if (__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 389, 8), (__ARIANA_parentId) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 389, 8), (__ARIANA_parentId) => { return this.workerState }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 389, 23)) === 'readyToInit' }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 389, 41))) {
      const { sampleRate, channelCount } = this;
      __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 391, 6), (__ARIANA_parentId) => { return this._postMessageToWorker('init',
                                { sampleRate,
                                  channelCount,
                                  bitsPerSecond: __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 394, 49), (__ARIANA_parentId) => { return this.audioBitsPerSecond }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 394, 71)) }) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 394, 74));
    }
  }

  /**
   * Stops recording, at which point a dataavailable event containing
   * the final Blob of saved data is fired. No more recording occurs.
   */
  stop () {
    if (__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 403, 8), (__ARIANA_parentId) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 403, 8), (__ARIANA_parentId) => { return this.state }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 403, 17)) === 'inactive' }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 403, 32))) {
      throw __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 404, 12), (__ARIANA_parentId) => { return new Error('DOMException: INVALID_STATE_ERR, state must NOT be inactive.') }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 404, 84));
    }

    // Stop stream first
    __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 408, 4), (__ARIANA_parentId) => { return this.source.disconnect() }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 408, 27));
    __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 409, 4), (__ARIANA_parentId) => { return this.processor.disconnect() }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 409, 30));
    __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 410, 4), (__ARIANA_parentId) => { return this.context.close() }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 410, 23));

    // Stop event will be triggered at _onmessageFromWorker(),
    __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 413, 4), (__ARIANA_parentId) => { return this._postMessageToWorker('done') }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 413, 36));

    this._state = 'inactive';
  }

  /**
   * Pauses the recording of media.
   */
  pause () {
    if (__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 422, 8), (__ARIANA_parentId) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 422, 8), (__ARIANA_parentId) => { return this.state }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 422, 17)) === 'inactive' }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 422, 32))) {
      throw __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 423, 12), (__ARIANA_parentId) => { return new Error('DOMException: INVALID_STATE_ERR, state must NOT be inactive.') }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 423, 84));
    }

    // Stop stream first
    __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 427, 4), (__ARIANA_parentId) => { return this.source.disconnect() }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 427, 27));
    __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 428, 4), (__ARIANA_parentId) => { return this.processor.disconnect() }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 428, 30));

    let event = __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 430, 16), (__ARIANA_parentId) => { return new global.Event('pause') }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 430, 40));
    __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 431, 4), (__ARIANA_parentId) => { return this.dispatchEvent(__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 431, 23), (__ARIANA_parentId) => { return event }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 431, 27))) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 431, 28));
    this._state = 'paused';
  }

  /**
   * Resumes recording of media after having been paused.
   */
  resume () {
    if (__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 439, 8), (__ARIANA_parentId) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 439, 8), (__ARIANA_parentId) => { return this.state }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 439, 17)) === 'inactive' }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 439, 32))) {
      throw __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 440, 12), (__ARIANA_parentId) => { return new Error('DOMException: INVALID_STATE_ERR, state must NOT be inactive.') }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 440, 84));
    }

    // Restart streaming data
    __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 444, 4), (__ARIANA_parentId) => { return this.source.connect(__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 444, 24), (__ARIANA_parentId) => { return this.processor }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 444, 37))) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 444, 38));
    __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 445, 4), (__ARIANA_parentId) => { return this.processor.connect(__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 445, 27), (__ARIANA_parentId) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 445, 27), (__ARIANA_parentId) => { return this.context }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 445, 38)).destination }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 445, 50))) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 445, 51));

    let event = __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 447, 16), (__ARIANA_parentId) => { return new global.Event('resume') }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 447, 41));
    __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 448, 4), (__ARIANA_parentId) => { return this.dispatchEvent(__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 448, 23), (__ARIANA_parentId) => { return event }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 448, 27))) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 448, 28));
    this._state = 'recording';
  }

  /**
   * Requests a Blob containing the saved data received thus far (or since
   * the last time requestData() was called. After calling this method,
   * recording continues, but in a new Blob.
   */
  requestData () {
    if (__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 458, 8), (__ARIANA_parentId) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 458, 8), (__ARIANA_parentId) => { return this.state }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 458, 17)) === 'inactive' }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 458, 32))) {
      throw __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 459, 12), (__ARIANA_parentId) => { return new Error('DOMException: INVALID_STATE_ERR, state must NOT be inactive.') }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 459, 84));
    }

    // dataavailable event will be triggerd at _onmessageFromWorker()
    __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 463, 4), (__ARIANA_parentId) => { return this._postMessageToWorker('getEncodedData') }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 463, 46));
  }

  /**
   * Returns a Boolean value indicating if the given MIME type is supported
   * by the current user agent .
   * @param {string} typeType - A MIME Type, including parameters when needed,
   *          specifying a container and/or codec formats for recording.
   * @return {boolean}
   */
  static isTypeSupported (mimeType) {
    // See: https://w3c.github.io/mediacapture-record/#dom-mediarecorder-istypesupported

    // 1. If empty string, return true.
    if (__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 477, 8), (__ARIANA_parentId) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 477, 8), (__ARIANA_parentId) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 477, 8), (__ARIANA_parentId) => { return typeof __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 477, 15), (__ARIANA_parentId) => { return mimeType }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 477, 22)) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 477, 22)) === 'string' }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 477, 35)) && __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 477, 40), (__ARIANA_parentId) => { return !__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 477, 41), (__ARIANA_parentId) => { return mimeType }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 477, 48)) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 477, 48)) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 477, 48))) {
      return true;
    }
    try {
      var {type, subtype, codec} = __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 481, 35), (__ARIANA_parentId) => { return OpusMediaRecorder._parseType(__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 481, 64), (__ARIANA_parentId) => { return mimeType }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 481, 71))) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 481, 72));
    } catch (error) {
      // 2. If not a valid string, return false.
      return false;
    }
    if (__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 486, 8), (__ARIANA_parentId) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 486, 8), (__ARIANA_parentId) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 486, 8), (__ARIANA_parentId) => { return type }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 486, 11)) !== 'audio' }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 486, 23)) ||
      __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 487, 6), (__ARIANA_parentId) => { return !__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 487, 7), (__ARIANA_parentId) => { return (__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 487, 8), (__ARIANA_parentId) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 487, 8), (__ARIANA_parentId) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 487, 8), (__ARIANA_parentId) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 487, 8), (__ARIANA_parentId) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 487, 8), (__ARIANA_parentId) => { return subtype }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 487, 14)) === 'ogg' }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 487, 24)) || __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 487, 29), (__ARIANA_parentId) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 487, 29), (__ARIANA_parentId) => { return subtype }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 487, 35)) === 'webm' }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 487, 46)) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 487, 46)) ||
        __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 488, 8), (__ARIANA_parentId) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 488, 8), (__ARIANA_parentId) => { return subtype }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 488, 14)) === 'wave' }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 488, 25)) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 488, 25)) || __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 488, 30), (__ARIANA_parentId) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 488, 30), (__ARIANA_parentId) => { return subtype }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 488, 36)) === 'wav' }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 488, 46)) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 488, 46))) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 488, 47)) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 488, 47)) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 488, 47))) {
      // 3,4. If type and subtype are unsupported the return false.
      return false;
    }
    // 5. If codec is unsupported then return false.
    // 6. If the specified combination of all is not supported than return false.
    switch (subtype) {
      case 'ogg':
        if (__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 496, 12), (__ARIANA_parentId) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 496, 12), (__ARIANA_parentId) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 496, 12), (__ARIANA_parentId) => { return codec }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 496, 16)) !== 'opus' }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 496, 27)) && __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 496, 32), (__ARIANA_parentId) => { return codec }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 496, 36)) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 496, 36))) {
          return false;
        }
        break;
      case 'webm':
        if (__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 501, 12), (__ARIANA_parentId) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 501, 12), (__ARIANA_parentId) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 501, 12), (__ARIANA_parentId) => { return codec }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 501, 16)) !== 'opus' }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 501, 27)) && __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 501, 32), (__ARIANA_parentId) => { return codec }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 501, 36)) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 501, 36))) {
          return false;
        }
        break;
      case 'wave':
      case 'wav':
        if (codec) {
          return false; // Currently only supports signed 16 bits
        }
        break;
    }
    // 7. return true.
    return true;
  }

  /**
   * Parse MIME. A helper function for isTypeSupported() and etc.
   * @param {string} mimeType - typeType - A MIME Type, including parameters when needed,
   *          specifying a container and/or codec formats for recording.
   * @return {?object} - An object with type, subtype, codec attributes
   *          if parsed correctly. null is returned if parsing failed.
   *          If mimeType is an empty string then return an object with attributes
   *          are empty strings
   */
  static _parseType (mimeType) {
    try {
      const regex = /^(\w+)\/(\w+)(;\s*codecs=(\w+))?$/;
      var [, type, subtype, , codec] = __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 528, 39), (__ARIANA_parentId) => { return mimeType.match(__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 528, 54), (__ARIANA_parentId) => { return regex }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 528, 58))) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 528, 59));
    } catch (error) {
      if (__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 530, 10), (__ARIANA_parentId) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 530, 10), (__ARIANA_parentId) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 530, 10), (__ARIANA_parentId) => { return typeof __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 530, 17), (__ARIANA_parentId) => { return mimeType }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 530, 24)) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 530, 24)) === 'string' }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 530, 37)) && __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 530, 42), (__ARIANA_parentId) => { return !__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 530, 43), (__ARIANA_parentId) => { return mimeType }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 530, 50)) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 530, 50)) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 530, 50))) {
        return {type: '', subtype: '', codec: ''};
      }
      return null;
    }
    return {type, subtype, codec};
  }
}

// EventHandler attributes.
// This code is a non-standard EventTarget but required by event-target-shim.
__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 541, 0), (__ARIANA_parentId) => { return [
  'start', // Called to handle the {@link MediaRecorder#start} event.
  'stop', // Called to handle the stop event.
  'dataavailable', /* Called to handle the dataavailable event. The Blob of
                        recorded data is contained in this event and can be
                        accessed via its data attribute. */
  'pause', // Called to handle the pause event.
  'resume', // Called to handle the resume event.
  'error' // Called to handle a MediaRecorderErrorEvent.
].forEach(name => { const __ARIANA_parentId = __ARIANA_tracer.generateOrphanId(); return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 550, 18), (__ARIANA_parentId) => { return defineEventAttribute(__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 550, 39), (__ARIANA_parentId) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 550, 39), (__ARIANA_parentId) => { return OpusMediaRecorder }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 550, 55)).prototype }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 550, 65)), __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 550, 68), (__ARIANA_parentId) => { return name }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 550, 71))) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 550, 72)) }) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 550, 73));

// MS Edge specific monkey patching:
// onaudioprocess callback cannot be triggered more than twice when postMessage
// uses the seconde transfer argument. So disable the transfer argument only in Edge.
if (__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 555, 4), (__ARIANA_parentId) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 555, 4), (__ARIANA_parentId) => { return browser }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 555, 10)) && __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 555, 15), (__ARIANA_parentId) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 555, 15), (__ARIANA_parentId) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 555, 15), (__ARIANA_parentId) => { return browser }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 555, 21)).name }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 555, 26)) === 'edge' }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 555, 37)) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 555, 37))) {
  __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 556, 2), (__ARIANA_parentId) => { return (function () {    const __ARIANA_parentId = __ARIANA_tracer.generateOrphanId(); 
    var original = __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 557, 19), (__ARIANA_parentId) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 557, 19), (__ARIANA_parentId) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 557, 19), (__ARIANA_parentId) => { return Worker }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 557, 24)).prototype }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 557, 34)).postMessage }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 557, 46));
    Worker.prototype.postMessage = function (message, transfer = null) {      const __ARIANA_parentId = __ARIANA_tracer.generateOrphanId(); 
      __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 559, 6), (__ARIANA_parentId) => { return original.apply(this, [__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 559, 28), (__ARIANA_parentId) => { return message }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 559, 34))]) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 559, 36));
    };
  })() }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/client/public/opus-media-recorder-workers/OpusMediaRecorder.js", 561, 5));
}

module.exports = OpusMediaRecorder;
