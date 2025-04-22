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
"use client";

import { WebSocketMessage, TranscriptChunk } from "@/types/session";

/**
 * WebSocket connection states
 */
enum ConnectionState {
  DISCONNECTED = "disconnected",
  CONNECTING = "connecting",
  CONNECTED = "connected",
  AUTHENTICATING = "authenticating",
  AUTHENTICATED = "authenticated",
  JOINING_SESSION = "joining_session",
  JOINED_SESSION = "joined_session",
  STREAMING = "streaming",
  ERROR = "error",
}

/**
 * Configuration options for the WebSocket audio service
 */
interface WebSocketAudioOptions {
  serverUrl: string;
  token: string;
  sessionId: string;
  userRole?: string;
  onConnectionStateChange?: (state: ConnectionState) => void;
  onTranscriptReceived?: (transcript: TranscriptChunk) => void;
  onError?: (error: Error) => void;
  reconnectAttempts?: number;
  reconnectInterval?: number;
}

/**
 * Service class for handling WebSocket audio streaming
 */
export class WebSocketAudioService {
  private ws: WebSocket | null = null;
  private options: WebSocketAudioOptions;
  private connectionState: ConnectionState = __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 40, 45), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 40, 45), (__ARIANA_parentId: string) => { return ConnectionState }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 40, 59)).DISCONNECTED }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 40, 72));
  private reconnectCount = 0;
  private reconnectTimer: NodeJS.Timeout | null = null;
  private mediaRecorder: MediaRecorder | null = null;
  private stream: MediaStream | null = null;
  private isRecording = false;

  constructor(options: WebSocketAudioOptions) {
    this.options = {
      reconnectAttempts: 5,
      reconnectInterval: 3000,
      userRole: 'interviewee',
      ...options,
    };
  }

  /**
   * Initialize the WebSocket connection
   */
  public async connect(): Promise<void> {
    if (__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 60, 8), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 60, 8), (__ARIANA_parentId: string) => { return this.ws }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 60, 14)) && __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 60, 19), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 60, 19), (__ARIANA_parentId: string) => { return this.connectionState }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 60, 38)) !== __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 60, 44), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 60, 44), (__ARIANA_parentId: string) => { return ConnectionState }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 60, 58)).DISCONNECTED }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 60, 71)) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 60, 71)) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 60, 71))) {
      __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 61, 6), (__ARIANA_parentId: string) => { return console.warn('WebSocket is already connected or connecting') }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 61, 65));
      return;
    }

    __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 65, 4), (__ARIANA_parentId: string) => { return this.updateConnectionState(__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 65, 31), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 65, 31), (__ARIANA_parentId: string) => { return ConnectionState }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 65, 45)).CONNECTING }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 65, 56))) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 65, 57));
    
    try {
      // Create WebSocket connection
      this.ws = __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 69, 16), (__ARIANA_parentId: string) => { return new WebSocket(__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 69, 30), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 69, 30), (__ARIANA_parentId: string) => { return this.options }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 69, 41)).serverUrl }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 69, 51))) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 69, 52));
      
      // Set event handlers
      this.ws.onopen = __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 72, 23), (__ARIANA_parentId: string) => { return this.handleOpen.bind(this) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 72, 48));
      this.ws.onmessage = __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 73, 26), (__ARIANA_parentId: string) => { return this.handleMessage.bind(this) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 73, 54));
      this.ws.onclose = __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 74, 24), (__ARIANA_parentId: string) => { return this.handleClose.bind(this) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 74, 50));
      this.ws.onerror = __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 75, 24), (__ARIANA_parentId: string) => { return this.handleError.bind(this) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 75, 50));
    } catch (error) {
      __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 77, 6), (__ARIANA_parentId: string) => { return this.handleConnectionError(error as Error) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 77, 47));
    }
  }

  /**
   * Disconnects from the WebSocket server and stops recording
   */
  public disconnect(): void {
    __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 85, 4), (__ARIANA_parentId: string) => { return this.stopRecording() }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 85, 23));
    
    if (__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 87, 8), (__ARIANA_parentId: string) => { return this.ws }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 87, 14))) {
      // Send leave session message if connected
      if (__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 89, 10), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 89, 10), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 89, 10), (__ARIANA_parentId: string) => { return this.connectionState }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 89, 29)) === __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 89, 35), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 89, 35), (__ARIANA_parentId: string) => { return ConnectionState }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 89, 49)).JOINED_SESSION }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 89, 64)) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 89, 64)) || 
          __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 90, 10), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 90, 10), (__ARIANA_parentId: string) => { return this.connectionState }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 90, 29)) === __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 90, 35), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 90, 35), (__ARIANA_parentId: string) => { return ConnectionState }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 90, 49)).STREAMING }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 90, 59)) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 90, 59)) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 90, 59))) {
        try {
          __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 92, 10), (__ARIANA_parentId: string) => { return this.sendMessage({
            type: 'leave-session'
          }) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 94, 11));
        } catch (e) {
          __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 96, 10), (__ARIANA_parentId: string) => { return console.warn('Error sending leave session message:', __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 96, 63), (__ARIANA_parentId: string) => { return e }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 96, 63))) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 96, 64));
        }
      }
      
      // Close the connection
      __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 101, 6), (__ARIANA_parentId: string) => { return this.ws.close() }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 101, 20));
      this.ws = null;
      __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 103, 6), (__ARIANA_parentId: string) => { return this.updateConnectionState(__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 103, 33), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 103, 33), (__ARIANA_parentId: string) => { return ConnectionState }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 103, 47)).DISCONNECTED }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 103, 60))) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 103, 61));
    }
    
    // Clear any reconnect timers
    if (__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 107, 8), (__ARIANA_parentId: string) => { return this.reconnectTimer }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 107, 26))) {
      __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 108, 6), (__ARIANA_parentId: string) => { return clearTimeout(__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 108, 19), (__ARIANA_parentId: string) => { return this.reconnectTimer }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 108, 37))) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 108, 38));
      this.reconnectTimer = null;
    }
  }

  /**
   * Start recording and streaming audio data
   */
  public async startRecording(): Promise<boolean> {
    if (__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 117, 8), (__ARIANA_parentId: string) => { return this.isRecording }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 117, 23))) {
      __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 118, 6), (__ARIANA_parentId: string) => { return console.warn('Already recording') }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 118, 38));
      return false;
    }
    
    if (__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 122, 8), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 122, 8), (__ARIANA_parentId: string) => { return this.connectionState }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 122, 27)) !== __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 122, 33), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 122, 33), (__ARIANA_parentId: string) => { return ConnectionState }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 122, 47)).JOINED_SESSION }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 122, 62)) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 122, 62))) {
      __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 123, 6), (__ARIANA_parentId: string) => { return console.error('Cannot start recording: not joined to session') }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 123, 67));
      return false;
    }
    
    try {
      // Request microphone access
      this.stream = await __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 129, 26), (__ARIANA_parentId: string) => { return navigator.mediaDevices.getUserMedia({ audio: true }) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 129, 77));
      
      // Configure media recorder
      const options = {
        mimeType: 'audio/webm;codecs=opus'
      };
      
      // Create the MediaRecorder
      this.mediaRecorder = __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 137, 27), (__ARIANA_parentId: string) => { return new MediaRecorder(__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 137, 45), (__ARIANA_parentId: string) => { return this.stream }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 137, 55)), __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 137, 58), (__ARIANA_parentId: string) => { return options }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 137, 64))) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 137, 65));
      
      // Set up event handlers
      this.mediaRecorder.ondataavailable = __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 140, 43), (__ARIANA_parentId: string) => { return this.handleAudioData.bind(this) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 140, 73));
      this.mediaRecorder.onerror = (event) => {        const __ARIANA_parentId = __ARIANA_tracer.generateOrphanId(); 
        __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 142, 8), (__ARIANA_parentId: string) => { return console.error('MediaRecorder error:', __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 142, 46), (__ARIANA_parentId: string) => { return event }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 142, 50))) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 142, 51));
        __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 143, 8), (__ARIANA_parentId: string) => { return this.stopRecording() }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 143, 27));
        if (__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 144, 12), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 144, 12), (__ARIANA_parentId: string) => { return this.options }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 144, 23)).onError }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 144, 31))) {
          __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 145, 10), (__ARIANA_parentId: string) => { return this.options.onError(__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 145, 31), (__ARIANA_parentId: string) => { return new Error('MediaRecorder error') }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 145, 62))) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 145, 63));
        }
      };
      
      // Send a stream start message
      __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 150, 6), (__ARIANA_parentId: string) => { return this.sendMessage({
        type: 'start-stream'
      }) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 152, 7));
      
      // Start recording with 100ms chunks
      __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 155, 6), (__ARIANA_parentId: string) => { return this.mediaRecorder.start(100) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 155, 34));
      this.isRecording = true;
      __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 157, 6), (__ARIANA_parentId: string) => { return this.updateConnectionState(__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 157, 33), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 157, 33), (__ARIANA_parentId: string) => { return ConnectionState }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 157, 47)).STREAMING }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 157, 57))) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 157, 58));
      
      return true;
    } catch (error) {
      __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 161, 6), (__ARIANA_parentId: string) => { return console.error('Error starting recording:', __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 161, 49), (__ARIANA_parentId: string) => { return error }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 161, 53))) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 161, 54));
      if (__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 162, 10), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 162, 10), (__ARIANA_parentId: string) => { return this.options }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 162, 21)).onError }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 162, 29))) {
        __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 163, 8), (__ARIANA_parentId: string) => { return this.options.onError(error as Error) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 163, 43));
      }
      return false;
    }
  }

  /**
   * Stop recording and streaming audio data
   */
  public stopRecording(): void {
    if (__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 173, 8), (__ARIANA_parentId: string) => { return !__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 173, 9), (__ARIANA_parentId: string) => { return this.isRecording }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 173, 24)) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 173, 24))) {
      return;
    }
    
    // Stop media recorder if running
    if (__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 178, 8), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 178, 8), (__ARIANA_parentId: string) => { return this.mediaRecorder }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 178, 25)) && __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 178, 30), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 178, 30), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 178, 30), (__ARIANA_parentId: string) => { return this.mediaRecorder }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 178, 47)).state }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 178, 53)) !== 'inactive' }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 178, 68)) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 178, 68))) {
      __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 179, 6), (__ARIANA_parentId: string) => { return this.mediaRecorder.stop() }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 179, 30));
    }
    
    // Stop all tracks in the stream
    if (__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 183, 8), (__ARIANA_parentId: string) => { return this.stream }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 183, 18))) {
      __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 184, 6), (__ARIANA_parentId: string) => { return this.stream.getTracks().forEach(track => {       const __ARIANA_parentId = __ARIANA_tracer.generateOrphanId(); return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 184, 47), (__ARIANA_parentId: string) => { return track.stop() }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 184, 58)) }) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 184, 59));
      this.stream = null;
    }
    
    // Send end stream message if connected
    if (__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 189, 8), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 189, 8), (__ARIANA_parentId: string) => { return this.ws }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 189, 14)) && 
        __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 190, 8), (__ARIANA_parentId: string) => { return (__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 190, 9), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 190, 9), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 190, 9), (__ARIANA_parentId: string) => { return this.connectionState }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 190, 28)) === __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 190, 34), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 190, 34), (__ARIANA_parentId: string) => { return ConnectionState }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 190, 48)).STREAMING }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 190, 58)) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 190, 58)) ||
         __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 191, 9), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 191, 9), (__ARIANA_parentId: string) => { return this.connectionState }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 191, 28)) === __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 191, 34), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 191, 34), (__ARIANA_parentId: string) => { return ConnectionState }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 191, 48)).JOINED_SESSION }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 191, 63)) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 191, 63)) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 191, 63))) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 191, 64)) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 191, 64))) {
      __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 192, 6), (__ARIANA_parentId: string) => { return this.sendMessage({
        type: 'end-stream'
      }) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 194, 7));
    }
    
    this.isRecording = false;
    this.mediaRecorder = null;
    
    // Update connection state if still connected
    if (__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 201, 8), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 201, 8), (__ARIANA_parentId: string) => { return this.connectionState }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 201, 27)) === __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 201, 33), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 201, 33), (__ARIANA_parentId: string) => { return ConnectionState }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 201, 47)).STREAMING }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 201, 57)) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 201, 57))) {
      __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 202, 6), (__ARIANA_parentId: string) => { return this.updateConnectionState(__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 202, 33), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 202, 33), (__ARIANA_parentId: string) => { return ConnectionState }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 202, 47)).JOINED_SESSION }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 202, 62))) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 202, 63));
    }
  }

  /**
   * Checks if recording is currently active
   */
  public isCurrentlyRecording(): boolean {
    return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 210, 11), (__ARIANA_parentId: string) => { return this.isRecording }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 210, 26));
  }

  /**
   * Gets the current connection state
   */
  public getConnectionState(): ConnectionState {
    return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 217, 11), (__ARIANA_parentId: string) => { return this.connectionState }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 217, 30));
  }

  /**
   * Handle WebSocket open event
   */
  private handleOpen(): void {
    __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 224, 4), (__ARIANA_parentId: string) => { return console.log('WebSocket connection established') }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 224, 50));
    this.reconnectCount = 0;
    __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 226, 4), (__ARIANA_parentId: string) => { return this.updateConnectionState(__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 226, 31), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 226, 31), (__ARIANA_parentId: string) => { return ConnectionState }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 226, 45)).CONNECTED }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 226, 55))) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 226, 56));
    
    // Authenticate immediately after connection
    __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 229, 4), (__ARIANA_parentId: string) => { return this.authenticate() }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 229, 22));
  }

  /**
   * Handle WebSocket messages
   */
  private handleMessage(event: MessageEvent): void {
    try {
      // Handle binary data (for received audio)
      if (__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 238, 10), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 238, 10), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 238, 10), (__ARIANA_parentId: string) => { return event }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 238, 14)).data }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 238, 19)) instanceof __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 238, 32), (__ARIANA_parentId: string) => { return Blob }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 238, 35)) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 238, 35))) {
        // Audio processing logic if needed
        return;
      }
      
      // Parse JSON messages
      const message = __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 244, 22), (__ARIANA_parentId: string) => { return JSON.parse(__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 244, 33), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 244, 33), (__ARIANA_parentId: string) => { return event }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 244, 37)).data }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 244, 42))) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 244, 43)) as WebSocketMessage;
      
      // Handle different message types
      switch (__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 247, 14), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 247, 14), (__ARIANA_parentId: string) => { return message }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 247, 20)).type }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 247, 25))) {
        case 'auth':
          if (__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 249, 14), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 249, 14), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 249, 14), (__ARIANA_parentId: string) => { return message }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 249, 20)).status }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 249, 27)) === 'success' }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 249, 41))) {
            __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 250, 12), (__ARIANA_parentId: string) => { return this.updateConnectionState(__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 250, 39), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 250, 39), (__ARIANA_parentId: string) => { return ConnectionState }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 250, 53)).AUTHENTICATED }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 250, 67))) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 250, 68));
            __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 251, 12), (__ARIANA_parentId: string) => { return this.joinSession() }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 251, 29));
          } else {
            __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 253, 12), (__ARIANA_parentId: string) => { return this.handleConnectionError(__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 253, 39), (__ARIANA_parentId: string) => { return new Error('Authentication failed') }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 253, 72))) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 253, 73));
          }
          break;
          
        case 'join-session':
          if (__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 258, 14), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 258, 14), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 258, 14), (__ARIANA_parentId: string) => { return message }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 258, 20)).status }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 258, 27)) === 'success' }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 258, 41))) {
            __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 259, 12), (__ARIANA_parentId: string) => { return this.updateConnectionState(__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 259, 39), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 259, 39), (__ARIANA_parentId: string) => { return ConnectionState }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 259, 53)).JOINED_SESSION }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 259, 68))) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 259, 69));
          } else {
            __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 261, 12), (__ARIANA_parentId: string) => { return this.handleConnectionError(__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 261, 39), (__ARIANA_parentId: string) => { return new Error('Failed to join session') }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 261, 73))) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 261, 74));
          }
          break;
          
        case 'transcript':
          if (__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 266, 14), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 266, 14), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 266, 14), (__ARIANA_parentId: string) => { return this.options }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 266, 25)).onTranscriptReceived }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 266, 46)) && __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 266, 51), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 266, 51), (__ARIANA_parentId: string) => { return message }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 266, 57)).text }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 266, 62)) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 266, 62))) {
            const transcript: TranscriptChunk = {
              text: __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 268, 20), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 268, 20), (__ARIANA_parentId: string) => { return message }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 268, 26)).text }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 268, 31)),
              isFinal: __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 269, 23), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 269, 23), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 269, 23), (__ARIANA_parentId: string) => { return message }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 269, 29)).isFinal }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 269, 37)) || false }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 269, 46)),
              timestamp: __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 270, 25), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 270, 25), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 270, 25), (__ARIANA_parentId: string) => { return message }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 270, 31)).timestamp }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 270, 41)) || __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 270, 46), (__ARIANA_parentId: string) => { return Date.now() }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 270, 55)) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 270, 55))
            };
            __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 272, 12), (__ARIANA_parentId: string) => { return this.options.onTranscriptReceived(__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 272, 46), (__ARIANA_parentId: string) => { return transcript }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 272, 55))) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 272, 56));
          }
          break;
          
        case 'error':
          __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 277, 10), (__ARIANA_parentId: string) => { return this.handleConnectionError(__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 277, 37), (__ARIANA_parentId: string) => { return new Error(__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 277, 47), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 277, 47), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 277, 47), (__ARIANA_parentId: string) => { return message }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 277, 53)).message }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 277, 61)) || 'Unknown WebSocket error' }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 277, 90))) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 277, 91))) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 277, 92));
          break;
          
        default:
          __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 281, 10), (__ARIANA_parentId: string) => { return console.log('Received WebSocket message:', __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 281, 53), (__ARIANA_parentId: string) => { return message }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 281, 59))) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 281, 60));
      }
    } catch (error) {
      __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 284, 6), (__ARIANA_parentId: string) => { return console.error('Error processing WebSocket message:', __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 284, 59), (__ARIANA_parentId: string) => { return error }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 284, 63))) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 284, 64));
    }
  }

  /**
   * Handle WebSocket close event
   */
  private handleClose(event: CloseEvent): void {
    __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 292, 4), (__ARIANA_parentId: string) => { return console.log(`WebSocket closed with code ${__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 292, 46), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 292, 46), (__ARIANA_parentId: string) => { return event }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 292, 50)).code }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 292, 55))}: ${__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 292, 61), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 292, 61), (__ARIANA_parentId: string) => { return event }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 292, 65)).reason }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 292, 72))}`) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 292, 75));
    this.ws = null;
    __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 294, 4), (__ARIANA_parentId: string) => { return this.stopRecording() }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 294, 23));
    
    // Only attempt to reconnect for abnormal closure or if we were authenticated
    const shouldReconnect = __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 297, 28), (__ARIANA_parentId: string) => { return (
      __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 298, 6), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 298, 6), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 298, 6), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 298, 6), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 298, 6), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 298, 6), (__ARIANA_parentId: string) => { return event }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 298, 10)).code }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 298, 15)) !== 1000 }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 298, 24)) && 
      __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 299, 6), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 299, 6), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 299, 6), (__ARIANA_parentId: string) => { return event }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 299, 10)).code }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 299, 15)) !== 1001 }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 299, 24)) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 299, 24)) &&
      __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 300, 6), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 300, 6), (__ARIANA_parentId: string) => { return this.reconnectCount }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 300, 24)) < __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 300, 28), (__ARIANA_parentId: string) => { return (__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 300, 29), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 300, 29), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 300, 29), (__ARIANA_parentId: string) => { return this.options }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 300, 40)).reconnectAttempts }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 300, 58)) || 5 }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 300, 63))) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 300, 64)) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 300, 64)) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 300, 64)) &&
      __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 301, 6), (__ARIANA_parentId: string) => { return (__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 301, 7), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 301, 7), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 301, 7), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 301, 7), (__ARIANA_parentId: string) => { return this.connectionState }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 301, 26)) === __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 301, 32), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 301, 32), (__ARIANA_parentId: string) => { return ConnectionState }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 301, 46)).AUTHENTICATED }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 301, 60)) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 301, 60)) ||
       __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 302, 7), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 302, 7), (__ARIANA_parentId: string) => { return this.connectionState }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 302, 26)) === __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 302, 32), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 302, 32), (__ARIANA_parentId: string) => { return ConnectionState }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 302, 46)).JOINED_SESSION }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 302, 61)) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 302, 61)) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 302, 61)) ||
       __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 303, 7), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 303, 7), (__ARIANA_parentId: string) => { return this.connectionState }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 303, 26)) === __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 303, 32), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 303, 32), (__ARIANA_parentId: string) => { return ConnectionState }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 303, 46)).STREAMING }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 303, 56)) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 303, 56)) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 303, 56))) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 303, 57)) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 303, 57))
    ) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 304, 4));
    
    if (shouldReconnect) {
      __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 307, 6), (__ARIANA_parentId: string) => { return this.reconnectCount++ }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 307, 26));
      __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 308, 6), (__ARIANA_parentId: string) => { return this.updateConnectionState(__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 308, 33), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 308, 33), (__ARIANA_parentId: string) => { return ConnectionState }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 308, 47)).CONNECTING }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 308, 58))) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 308, 59));
      
      // Schedule reconnect
      this.reconnectTimer = __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 311, 28), (__ARIANA_parentId: string) => { return setTimeout(() => {        const __ARIANA_parentId = __ARIANA_tracer.generateOrphanId(); 
        __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 312, 8), (__ARIANA_parentId: string) => { return console.log(`Attempting to reconnect (${__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 312, 48), (__ARIANA_parentId: string) => { return this.reconnectCount }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 312, 66))}/${__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 312, 71), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 312, 71), (__ARIANA_parentId: string) => { return this.options }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 312, 82)).reconnectAttempts }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 312, 100))})`) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 312, 104));
        __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 313, 8), (__ARIANA_parentId: string) => { return this.connect() }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 313, 21));
      }, __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 314, 9), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 314, 9), (__ARIANA_parentId: string) => { return this.options }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 314, 20)).reconnectInterval }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 314, 38))) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 314, 39));
    } else {
      __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 316, 6), (__ARIANA_parentId: string) => { return this.updateConnectionState(__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 316, 33), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 316, 33), (__ARIANA_parentId: string) => { return ConnectionState }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 316, 47)).DISCONNECTED }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 316, 60))) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 316, 61));
    }
  }

  /**
   * Handle WebSocket errors
   */
  private handleError(event: Event): void {
    __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 324, 4), (__ARIANA_parentId: string) => { return console.error('WebSocket error:', __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 324, 38), (__ARIANA_parentId: string) => { return event }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 324, 42))) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 324, 43));
    __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 325, 4), (__ARIANA_parentId: string) => { return this.updateConnectionState(__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 325, 31), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 325, 31), (__ARIANA_parentId: string) => { return ConnectionState }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 325, 45)).ERROR }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 325, 51))) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 325, 52));
    
    if (__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 327, 8), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 327, 8), (__ARIANA_parentId: string) => { return this.options }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 327, 19)).onError }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 327, 27))) {
      __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 328, 6), (__ARIANA_parentId: string) => { return this.options.onError(__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 328, 27), (__ARIANA_parentId: string) => { return new Error('WebSocket error') }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 328, 54))) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 328, 55));
    }
  }

  /**
   * Handle connection errors
   */
  private handleConnectionError(error: Error): void {
    __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 336, 4), (__ARIANA_parentId: string) => { return console.error('Connection error:', __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 336, 39), (__ARIANA_parentId: string) => { return error }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 336, 43))) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 336, 44));
    __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 337, 4), (__ARIANA_parentId: string) => { return this.updateConnectionState(__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 337, 31), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 337, 31), (__ARIANA_parentId: string) => { return ConnectionState }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 337, 45)).ERROR }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 337, 51))) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 337, 52));
    
    if (__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 339, 8), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 339, 8), (__ARIANA_parentId: string) => { return this.options }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 339, 19)).onError }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 339, 27))) {
      __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 340, 6), (__ARIANA_parentId: string) => { return this.options.onError(__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 340, 27), (__ARIANA_parentId: string) => { return error }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 340, 31))) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 340, 32));
    }
  }

  /**
   * Update the connection state and notify listeners
   */
  private updateConnectionState(state: ConnectionState): void {
    this.connectionState = state;
    
    if (__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 350, 8), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 350, 8), (__ARIANA_parentId: string) => { return this.options }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 350, 19)).onConnectionStateChange }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 350, 43))) {
      __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 351, 6), (__ARIANA_parentId: string) => { return this.options.onConnectionStateChange(__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 351, 43), (__ARIANA_parentId: string) => { return state }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 351, 47))) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 351, 48));
    }
  }

  /**
   * Send authentication message
   */
  private authenticate(): void {
    if (__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 359, 8), (__ARIANA_parentId: string) => { return !__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 359, 9), (__ARIANA_parentId: string) => { return this.ws }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 359, 15)) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 359, 15))) {
      __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 360, 6), (__ARIANA_parentId: string) => { return this.handleConnectionError(__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 360, 33), (__ARIANA_parentId: string) => { return new Error('Cannot authenticate: WebSocket not connected') }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 360, 89))) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 360, 90));
      return;
    }
    
    __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 364, 4), (__ARIANA_parentId: string) => { return this.updateConnectionState(__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 364, 31), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 364, 31), (__ARIANA_parentId: string) => { return ConnectionState }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 364, 45)).AUTHENTICATING }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 364, 60))) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 364, 61));
    
    __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 366, 4), (__ARIANA_parentId: string) => { return this.sendMessage({
      type: 'auth',
      token: __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 368, 13), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 368, 13), (__ARIANA_parentId: string) => { return this.options }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 368, 24)).token }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 368, 30))
    }) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 369, 5));
  }

  /**
   * Join the specified session
   */
  private joinSession(): void {
    if (__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 376, 8), (__ARIANA_parentId: string) => { return !__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 376, 9), (__ARIANA_parentId: string) => { return this.ws }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 376, 15)) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 376, 15))) {
      __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 377, 6), (__ARIANA_parentId: string) => { return this.handleConnectionError(__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 377, 33), (__ARIANA_parentId: string) => { return new Error('Cannot join session: WebSocket not connected') }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 377, 89))) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 377, 90));
      return;
    }
    
    __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 381, 4), (__ARIANA_parentId: string) => { return this.updateConnectionState(__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 381, 31), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 381, 31), (__ARIANA_parentId: string) => { return ConnectionState }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 381, 45)).JOINING_SESSION }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 381, 61))) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 381, 62));
    
    __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 383, 4), (__ARIANA_parentId: string) => { return this.sendMessage({
      type: 'join-session',
      sessionId: __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 385, 17), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 385, 17), (__ARIANA_parentId: string) => { return this.options }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 385, 28)).sessionId }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 385, 38)),
      userRole: __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 386, 16), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 386, 16), (__ARIANA_parentId: string) => { return this.options }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 386, 27)).userRole }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 386, 36))
    }) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 387, 5));
  }

  /**
   * Handle audio data from the MediaRecorder
   */
  private handleAudioData(event: BlobEvent): void {
    if (__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 394, 8), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 394, 8), (__ARIANA_parentId: string) => { return !__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 394, 9), (__ARIANA_parentId: string) => { return this.ws }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 394, 15)) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 394, 15)) || __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 394, 20), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 394, 20), (__ARIANA_parentId: string) => { return this.connectionState }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 394, 39)) !== __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 394, 45), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 394, 45), (__ARIANA_parentId: string) => { return ConnectionState }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 394, 59)).STREAMING }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 394, 69)) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 394, 69)) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 394, 69))) {
      return;
    }
    
    // Send the audio data through the WebSocket
    __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 399, 4), (__ARIANA_parentId: string) => { return this.ws.send(__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 399, 17), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 399, 17), (__ARIANA_parentId: string) => { return event }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 399, 21)).data }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 399, 26))) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 399, 27));
  }

  /**
   * Send a message to the WebSocket server
   */
  private sendMessage(message: WebSocketMessage): void {
    if (__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 406, 8), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 406, 8), (__ARIANA_parentId: string) => { return !__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 406, 9), (__ARIANA_parentId: string) => { return this.ws }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 406, 15)) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 406, 15)) || __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 406, 20), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 406, 20), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 406, 20), (__ARIANA_parentId: string) => { return this.ws }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 406, 26)).readyState }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 406, 37)) !== __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 406, 43), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 406, 43), (__ARIANA_parentId: string) => { return WebSocket }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 406, 51)).OPEN }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 406, 56)) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 406, 56)) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 406, 56))) {
      __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 407, 6), (__ARIANA_parentId: string) => { return console.error('Cannot send message: WebSocket not open') }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 407, 61));
      return;
    }
    
    __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 411, 4), (__ARIANA_parentId: string) => { return this.ws.send(__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 411, 17), (__ARIANA_parentId: string) => { return JSON.stringify(__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 411, 32), (__ARIANA_parentId: string) => { return message }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 411, 38))) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 411, 39))) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/utils/websocketAudio.ts", 411, 40));
  }
}

// Export the ConnectionState enum for external use
export { ConnectionState };