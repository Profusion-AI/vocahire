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
import { getServerSession } from 'next-auth/next';
import { authOptions } from '@/app/api/auth/auth-options';
import { z } from 'zod';
import { InterviewSession } from '@/types/session';

// Access the shared in-memory sessions array
// In a real application, this would be replaced with database calls
const sessions: InterviewSession[] = [];

// Schema for session updates
const sessionUpdateSchema = __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 11, 28), (__ARIANA_parentId: string) => { return z.object({
  status: __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 12, 10), (__ARIANA_parentId: string) => { return z.enum(['scheduled', 'in_progress', 'completed', 'canceled']).optional() }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 12, 81)),
  transcriptAvailable: __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 13, 23), (__ARIANA_parentId: string) => { return z.boolean().optional() }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 13, 44)),
  transcriptUrl: __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 14, 17), (__ARIANA_parentId: string) => { return z.string().optional() }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 14, 37)),
  feedbackId: __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 15, 14), (__ARIANA_parentId: string) => { return z.string().optional() }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 15, 34)),
  duration: __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 16, 12), (__ARIANA_parentId: string) => { return z.number().optional() }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 16, 32)),
}) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 17, 1));

/**
 * GET /api/sessions/[id]
 * Get a specific session by ID
 */
export async function GET(req: NextRequest, props: { params: Promise<{ id: string }> }) {  const __ARIANA_parentId = __ARIANA_tracer.generateOrphanId(); 
  const params = await __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 24, 23), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 24, 23), (__ARIANA_parentId: string) => { return props }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 24, 27)).params }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 24, 34));
  try {
    // Get the user session
    const session = await __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 27, 26), (__ARIANA_parentId: string) => { return getServerSession(__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 27, 43), (__ARIANA_parentId: string) => { return authOptions }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 27, 53))) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 27, 54));
    
    if (__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 29, 8), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 29, 8), (__ARIANA_parentId: string) => { return !__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 29, 9), (__ARIANA_parentId: string) => { return session }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 29, 15)) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 29, 15)) || __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 29, 20), (__ARIANA_parentId: string) => { return !__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 29, 21), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 29, 21), (__ARIANA_parentId: string) => { return session }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 29, 27)).user }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 29, 32)) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 29, 32)) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 29, 32))) {
      return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 30, 13), (__ARIANA_parentId: string) => { return NextResponse.json(
        { success: false, error: 'Unauthorized' },
        { status: 401 }
      ) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 33, 6));
    }
    
    // Find the requested session
    const sessionId = __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 37, 22), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 37, 22), (__ARIANA_parentId: string) => { return params }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 37, 27)).id }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 37, 30));
    const interviewSession = __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 38, 29), (__ARIANA_parentId: string) => { return sessions.find(s => {     const __ARIANA_parentId = __ARIANA_tracer.generateOrphanId(); return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 38, 48), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 38, 48), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 38, 48), (__ARIANA_parentId: string) => { return s }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 38, 48)).id }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 38, 51)) === __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 38, 57), (__ARIANA_parentId: string) => { return sessionId }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 38, 65)) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 38, 65)) }) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 38, 66));
    
    if (__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 40, 8), (__ARIANA_parentId: string) => { return !__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 40, 9), (__ARIANA_parentId: string) => { return interviewSession }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 40, 24)) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 40, 24))) {
      return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 41, 13), (__ARIANA_parentId: string) => { return NextResponse.json(
        { success: false, error: 'Session not found' },
        { status: 404 }
      ) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 44, 6));
    }
    
    // Check if the user has access to this session
    if (__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 48, 8), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 48, 8), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 48, 8), (__ARIANA_parentId: string) => { return interviewSession }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 48, 23)).userId }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 48, 30)) !== __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 48, 36), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 48, 36), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 48, 36), (__ARIANA_parentId: string) => { return session }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 48, 42)).user }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 48, 47)).id }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 48, 50)) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 48, 50))) {
      return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 49, 13), (__ARIANA_parentId: string) => { return NextResponse.json(
        { success: false, error: 'Forbidden' },
        { status: 403 }
      ) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 52, 6));
    }
    
    return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 55, 11), (__ARIANA_parentId: string) => { return NextResponse.json({
      success: true,
      data: __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 57, 12), (__ARIANA_parentId: string) => { return interviewSession }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 57, 27))
    }) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 58, 5));
  } catch (error) {
    __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 60, 4), (__ARIANA_parentId: string) => { return console.error('Error getting session:', __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 60, 44), (__ARIANA_parentId: string) => { return error }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 60, 48))) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 60, 49));
    return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 61, 11), (__ARIANA_parentId: string) => { return NextResponse.json(
      { success: false, error: 'Internal server error' },
      { status: 500 }
    ) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 64, 4));
  }
}

/**
 * PATCH /api/sessions/[id]
 * Update a session status
 */
export async function PATCH(req: NextRequest, props: { params: Promise<{ id: string }> }) {  const __ARIANA_parentId = __ARIANA_tracer.generateOrphanId(); 
  const params = await __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 73, 23), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 73, 23), (__ARIANA_parentId: string) => { return props }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 73, 27)).params }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 73, 34));
  try {
    // Get the user session
    const session = await __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 76, 26), (__ARIANA_parentId: string) => { return getServerSession(__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 76, 43), (__ARIANA_parentId: string) => { return authOptions }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 76, 53))) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 76, 54));
    
    if (__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 78, 8), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 78, 8), (__ARIANA_parentId: string) => { return !__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 78, 9), (__ARIANA_parentId: string) => { return session }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 78, 15)) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 78, 15)) || __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 78, 20), (__ARIANA_parentId: string) => { return !__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 78, 21), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 78, 21), (__ARIANA_parentId: string) => { return session }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 78, 27)).user }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 78, 32)) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 78, 32)) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 78, 32))) {
      return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 79, 13), (__ARIANA_parentId: string) => { return NextResponse.json(
        { success: false, error: 'Unauthorized' },
        { status: 401 }
      ) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 82, 6));
    }
    
    // Parse request body
    const body = await __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 86, 23), (__ARIANA_parentId: string) => { return req.json() }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 86, 32));
    
    // Validate request data
    const result = __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 89, 19), (__ARIANA_parentId: string) => { return sessionUpdateSchema.safeParse(__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 89, 49), (__ARIANA_parentId: string) => { return body }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 89, 52))) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 89, 53));
    
    if (__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 91, 8), (__ARIANA_parentId: string) => { return !__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 91, 9), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 91, 9), (__ARIANA_parentId: string) => { return result }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 91, 14)).success }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 91, 22)) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 91, 22))) {
      return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 92, 13), (__ARIANA_parentId: string) => { return NextResponse.json(
        { 
          success: false, 
          error: 'Invalid request data',
          details: __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 96, 19), (__ARIANA_parentId: string) => { return result.error.format() }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 96, 39))
        },
        { status: 400 }
      ) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 99, 6));
    }
    
    // Find the requested session
    const sessionId = __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 103, 22), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 103, 22), (__ARIANA_parentId: string) => { return params }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 103, 27)).id }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 103, 30));
    const sessionIndex = __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 104, 25), (__ARIANA_parentId: string) => { return sessions.findIndex(s => {     const __ARIANA_parentId = __ARIANA_tracer.generateOrphanId(); return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 104, 49), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 104, 49), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 104, 49), (__ARIANA_parentId: string) => { return s }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 104, 49)).id }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 104, 52)) === __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 104, 58), (__ARIANA_parentId: string) => { return sessionId }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 104, 66)) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 104, 66)) }) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 104, 67));
    
    if (__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 106, 8), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 106, 8), (__ARIANA_parentId: string) => { return sessionIndex }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 106, 19)) === __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 106, 25), (__ARIANA_parentId: string) => { return -1 }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 106, 26)) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 106, 26))) {
      return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 107, 13), (__ARIANA_parentId: string) => { return NextResponse.json(
        { success: false, error: 'Session not found' },
        { status: 404 }
      ) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 110, 6));
    }
    
    // Check if the user has access to this session
    if (__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 114, 8), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 114, 8), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 114, 8), (__ARIANA_parentId: string) => { return sessions[__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 114, 17), (__ARIANA_parentId: string) => { return sessionIndex }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 114, 28))] }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 114, 29)).userId }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 114, 36)) !== __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 114, 42), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 114, 42), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 114, 42), (__ARIANA_parentId: string) => { return session }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 114, 48)).user }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 114, 53)).id }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 114, 56)) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 114, 56))) {
      return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 115, 13), (__ARIANA_parentId: string) => { return NextResponse.json(
        { success: false, error: 'Forbidden' },
        { status: 403 }
      ) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 118, 6));
    }
    
    // Update the session
    const updatedSession = {
      ...__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 123, 9), (__ARIANA_parentId: string) => { return sessions[__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 123, 18), (__ARIANA_parentId: string) => { return sessionIndex }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 123, 29))] }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 123, 30)),
      ...__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 124, 9), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 124, 9), (__ARIANA_parentId: string) => { return result }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 124, 14)).data }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 124, 19)),
      // Don't allow overriding id, userId or startTime
      id: __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 126, 10), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 126, 10), (__ARIANA_parentId: string) => { return sessions[__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 126, 19), (__ARIANA_parentId: string) => { return sessionIndex }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 126, 30))] }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 126, 31)).id }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 126, 34)),
      userId: __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 127, 14), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 127, 14), (__ARIANA_parentId: string) => { return sessions[__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 127, 23), (__ARIANA_parentId: string) => { return sessionIndex }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 127, 34))] }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 127, 35)).userId }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 127, 42)),
      startTime: __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 128, 17), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 128, 17), (__ARIANA_parentId: string) => { return sessions[__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 128, 26), (__ARIANA_parentId: string) => { return sessionIndex }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 128, 37))] }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 128, 38)).startTime }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 128, 48))
    };
    
    // If status is changing to 'completed', add endTime
    if (__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 132, 8), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 132, 8), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 132, 8), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 132, 8), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 132, 8), (__ARIANA_parentId: string) => { return result }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 132, 13)).data }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 132, 18)).status }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 132, 25)) === 'completed' }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 132, 41)) && __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 132, 46), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 132, 46), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 132, 46), (__ARIANA_parentId: string) => { return sessions[__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 132, 55), (__ARIANA_parentId: string) => { return sessionIndex }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 132, 66))] }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 132, 67)).status }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 132, 74)) !== 'completed' }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 132, 90)) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 132, 90))) {
      updatedSession.endTime = __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 133, 31), (__ARIANA_parentId: string) => { return new Date().toISOString() }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 133, 54));
      
      // Calculate duration in seconds if not provided
      if (__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 136, 10), (__ARIANA_parentId: string) => { return !__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 136, 11), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 136, 11), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 136, 11), (__ARIANA_parentId: string) => { return result }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 136, 16)).data }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 136, 21)).duration }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 136, 30)) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 136, 30))) {
        const startTime = __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 137, 26), (__ARIANA_parentId: string) => { return new Date(__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 137, 35), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 137, 35), (__ARIANA_parentId: string) => { return updatedSession }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 137, 48)).startTime }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 137, 58))).getTime() }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 137, 69));
        const endTime = __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 138, 24), (__ARIANA_parentId: string) => { return new Date(__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 138, 33), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 138, 33), (__ARIANA_parentId: string) => { return updatedSession }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 138, 46)).endTime }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 138, 54))).getTime() }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 138, 65));
        updatedSession.duration = __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 139, 34), (__ARIANA_parentId: string) => { return Math.floor(__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 139, 45), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 139, 45), (__ARIANA_parentId: string) => { return (__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 139, 46), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 139, 46), (__ARIANA_parentId: string) => { return endTime }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 139, 52)) - __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 139, 56), (__ARIANA_parentId: string) => { return startTime }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 139, 64)) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 139, 64))) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 139, 65)) / 1000 }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 139, 72))) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 139, 73));
      }
    }
    
    // Save the updated session
    sessions[sessionIndex] = updatedSession;
    
    return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 146, 11), (__ARIANA_parentId: string) => { return NextResponse.json({
      success: true,
      data: __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 148, 12), (__ARIANA_parentId: string) => { return updatedSession }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 148, 25))
    }) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 149, 5));
  } catch (error) {
    __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 151, 4), (__ARIANA_parentId: string) => { return console.error('Error updating session:', __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 151, 45), (__ARIANA_parentId: string) => { return error }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 151, 49))) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 151, 50));
    return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 152, 11), (__ARIANA_parentId: string) => { return NextResponse.json(
      { success: false, error: 'Internal server error' },
      { status: 500 }
    ) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 155, 4));
  }
}

/**
 * DELETE /api/sessions/[id]
 * Delete a session
 */
export async function DELETE(req: NextRequest, props: { params: Promise<{ id: string }> }) {  const __ARIANA_parentId = __ARIANA_tracer.generateOrphanId(); 
  const params = await __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 164, 23), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 164, 23), (__ARIANA_parentId: string) => { return props }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 164, 27)).params }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 164, 34));
  try {
    // Get the user session
    const session = await __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 167, 26), (__ARIANA_parentId: string) => { return getServerSession(__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 167, 43), (__ARIANA_parentId: string) => { return authOptions }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 167, 53))) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 167, 54));
    
    if (__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 169, 8), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 169, 8), (__ARIANA_parentId: string) => { return !__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 169, 9), (__ARIANA_parentId: string) => { return session }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 169, 15)) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 169, 15)) || __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 169, 20), (__ARIANA_parentId: string) => { return !__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 169, 21), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 169, 21), (__ARIANA_parentId: string) => { return session }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 169, 27)).user }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 169, 32)) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 169, 32)) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 169, 32))) {
      return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 170, 13), (__ARIANA_parentId: string) => { return NextResponse.json(
        { success: false, error: 'Unauthorized' },
        { status: 401 }
      ) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 173, 6));
    }
    
    // Find the requested session
    const sessionId = __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 177, 22), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 177, 22), (__ARIANA_parentId: string) => { return params }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 177, 27)).id }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 177, 30));
    const sessionIndex = __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 178, 25), (__ARIANA_parentId: string) => { return sessions.findIndex(s => {     const __ARIANA_parentId = __ARIANA_tracer.generateOrphanId(); return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 178, 49), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 178, 49), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 178, 49), (__ARIANA_parentId: string) => { return s }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 178, 49)).id }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 178, 52)) === __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 178, 58), (__ARIANA_parentId: string) => { return sessionId }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 178, 66)) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 178, 66)) }) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 178, 67));
    
    if (__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 180, 8), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 180, 8), (__ARIANA_parentId: string) => { return sessionIndex }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 180, 19)) === __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 180, 25), (__ARIANA_parentId: string) => { return -1 }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 180, 26)) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 180, 26))) {
      return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 181, 13), (__ARIANA_parentId: string) => { return NextResponse.json(
        { success: false, error: 'Session not found' },
        { status: 404 }
      ) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 184, 6));
    }
    
    // Check if the user has access to this session
    if (__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 188, 8), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 188, 8), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 188, 8), (__ARIANA_parentId: string) => { return sessions[__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 188, 17), (__ARIANA_parentId: string) => { return sessionIndex }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 188, 28))] }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 188, 29)).userId }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 188, 36)) !== __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 188, 42), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 188, 42), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 188, 42), (__ARIANA_parentId: string) => { return session }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 188, 48)).user }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 188, 53)).id }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 188, 56)) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 188, 56))) {
      return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 189, 13), (__ARIANA_parentId: string) => { return NextResponse.json(
        { success: false, error: 'Forbidden' },
        { status: 403 }
      ) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 192, 6));
    }
    
    // Remove the session
    const deletedSession = __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 196, 27), (__ARIANA_parentId: string) => { return sessions[__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 196, 36), (__ARIANA_parentId: string) => { return sessionIndex }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 196, 47))] }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 196, 48));
    __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 197, 4), (__ARIANA_parentId: string) => { return sessions.splice(__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 197, 20), (__ARIANA_parentId: string) => { return sessionIndex }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 197, 31)), 1) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 197, 35));
    
    return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 199, 11), (__ARIANA_parentId: string) => { return NextResponse.json({
      success: true,
      data: __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 201, 12), (__ARIANA_parentId: string) => { return deletedSession }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 201, 25))
    }) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 202, 5));
  } catch (error) {
    __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 204, 4), (__ARIANA_parentId: string) => { return console.error('Error deleting session:', __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 204, 45), (__ARIANA_parentId: string) => { return error }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 204, 49))) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 204, 50));
    return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 205, 11), (__ARIANA_parentId: string) => { return NextResponse.json(
      { success: false, error: 'Internal server error' },
      { status: 500 }
    ) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/sessions/[sessionID]/route.ts", 208, 4));
  }
}
