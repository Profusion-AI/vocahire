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
"use client";
/* eslint-disable react/no-unescaped-entities, @typescript-eslint/no-explicit-any, @typescript-eslint/no-unused-vars */
declare global {
  interface Window {
    vh_analytics?: {
      track?: (event: string, data?: Record<string, any>) => void;
    };
  }
}


import { useState, useEffect } from 'react';
import type { InterviewType, SessionMetadata, SessionResponse } from '@/types/session';
import { useRouter } from 'next/navigation';
import { useSession } from 'next-auth/react';
import AudioVisualizer from '@/components/AudioVisualizer';
import {
  getCompatibilityIssues,
  getMicrophonePermissionStatus
} from '@/utils/mediaDevicesHelper.js';

// Interview types with descriptions
const interviewTypes = [
  {
    id: 'general',
    title: 'General Interview',
    description: 'A standard interview covering common questions and scenarios.',
    icon: '👤',
  },
  {
    id: 'technical',
    title: 'Technical Interview',
    description: 'Technical questions specific to engineering and software development roles.',
    icon: '💻',
  },
  {
    id: 'behavioral',
    title: 'Behavioral Interview',
    description: 'Questions about handling past situations and demonstrating soft skills.',
    icon: '🤝',
  },
  {
    id: 'leadership',
    title: 'Leadership Interview',
    description: 'Questions about leadership experience and management style.',
    icon: '👑',
  }
];

export default function NewInterviewPage() {
  // Compatibility state
  const [compatibilityIssues, setCompatibilityIssues] = __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 51, 56), (__ARIANA_parentId: string) => { return useState<string[]>([]) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 51, 77));
  const [micPermissionStatus, setMicPermissionStatus] = __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 52, 56), (__ARIANA_parentId: string) => { return useState<'granted'|'denied'|'prompt'|'unknown'>('unknown') }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 52, 113));
  const { data: session, status } = __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 53, 36), (__ARIANA_parentId: string) => { return useSession() }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 53, 47));
  const router = __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 54, 17), (__ARIANA_parentId: string) => { return useRouter() }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 54, 27));
  const [selectedType, setSelectedType] = __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 55, 42), (__ARIANA_parentId: string) => { return useState<string>('') }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 55, 61));
  const [jobTitle, setJobTitle] = __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 56, 34), (__ARIANA_parentId: string) => { return useState('') }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 56, 45));
  const [companyName, setCompanyName] = __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 57, 40), (__ARIANA_parentId: string) => { return useState('') }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 57, 51));
  const [isFormValid, setIsFormValid] = __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 58, 40), (__ARIANA_parentId: string) => { return useState(false) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 58, 54));
  const [formError, setFormError] = __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 59, 36), (__ARIANA_parentId: string) => { return useState('') }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 59, 47));
  const [hasMicAccess, setHasMicAccess] = __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 60, 42), (__ARIANA_parentId: string) => { return useState<boolean | null>(null) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 60, 71));
  const [isVisualizerActive, setIsVisualizerActive] = __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 61, 54), (__ARIANA_parentId: string) => { return useState(false) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 61, 68));
  const [isRequestingMic, setIsRequestingMic] = __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 62, 48), (__ARIANA_parentId: string) => { return useState(false) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 62, 62));
// --- Feedback/Analytics State ---
const [showFeedbackModal, setShowFeedbackModal] = __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 64, 50), (__ARIANA_parentId: string) => { return useState(false) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 64, 64));
const [feedbackOptIn, setFeedbackOptIn] = __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 65, 42), (__ARIANA_parentId: string) => { return useState<boolean | null>(null) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 65, 71));
__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 66, 0), (__ARIANA_parentId: string) => { return useEffect(() => {  const __ARIANA_parentId = __ARIANA_tracer.generateOrphanId(); 
  // Check localStorage for opt-in status
  const stored = __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 68, 17), (__ARIANA_parentId: string) => { return localStorage.getItem('vh_feedback_optin') }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 68, 57));
  if (__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 69, 6), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 69, 6), (__ARIANA_parentId: string) => { return stored }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 69, 11)) === 'true' }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 69, 22))) __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 69, 25), (__ARIANA_parentId: string) => { return setFeedbackOptIn(true) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 69, 46));
  else if (__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 70, 11), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 70, 11), (__ARIANA_parentId: string) => { return stored }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 70, 16)) === 'false' }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 70, 28))) __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 70, 31), (__ARIANA_parentId: string) => { return setFeedbackOptIn(false) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 70, 53));
}, []) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 71, 5));
const handleOptIn = (optIn: boolean) => {  const __ARIANA_parentId = __ARIANA_tracer.generateOrphanId(); 
  __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 73, 2), (__ARIANA_parentId: string) => { return setFeedbackOptIn(__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 73, 19), (__ARIANA_parentId: string) => { return optIn }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 73, 23))) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 73, 24));
  __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 74, 2), (__ARIANA_parentId: string) => { return localStorage.setItem('vh_feedback_optin', __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 74, 44), (__ARIANA_parentId: string) => { return String(__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 74, 51), (__ARIANA_parentId: string) => { return optIn }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 74, 55))) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 74, 56))) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 74, 57));
  // Analytics event: consent
  if (optIn) __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 76, 13), (__ARIANA_parentId: string) => { return window?.vh_analytics?.track?.('feedback_opt_in', { page: 'interview_new' }) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 76, 87));
  else __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 77, 7), (__ARIANA_parentId: string) => { return window?.vh_analytics?.track?.('feedback_opt_out', { page: 'interview_new' }) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 77, 82));
};
  
  // Check if the user is authenticated
  __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 81, 2), (__ARIANA_parentId: string) => { return useEffect(() => {    const __ARIANA_parentId = __ARIANA_tracer.generateOrphanId(); 
    if (__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 82, 8), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 82, 8), (__ARIANA_parentId: string) => { return status }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 82, 13)) === 'unauthenticated' }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 82, 35))) {
      __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 83, 6), (__ARIANA_parentId: string) => { return router.push('/auth/signin?callbackUrl=/interview/new') }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 83, 59));
    }
  }, [__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 85, 6), (__ARIANA_parentId: string) => { return status }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 85, 11)), __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 85, 14), (__ARIANA_parentId: string) => { return router }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 85, 19))]) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 85, 21));
  // Check browser/device compatibility on mount
  __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 87, 2), (__ARIANA_parentId: string) => { return useEffect(() => {    const __ARIANA_parentId = __ARIANA_tracer.generateOrphanId(); 
    __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 88, 4), (__ARIANA_parentId: string) => { return setCompatibilityIssues(__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 88, 27), (__ARIANA_parentId: string) => { return getCompatibilityIssues() }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 88, 50))) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 88, 51));
    __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 89, 4), (__ARIANA_parentId: string) => { return getMicrophonePermissionStatus().then(__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 89, 41), (__ARIANA_parentId: string) => { return setMicPermissionStatus }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 89, 62))) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 89, 63));
  }, []) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 90, 7));
  
  // Check microphone access
  __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 93, 2), (__ARIANA_parentId: string) => { return useEffect(() => {    const __ARIANA_parentId = __ARIANA_tracer.generateOrphanId(); 
    const checkMicrophoneAccess = async () => {      const __ARIANA_parentId = __ARIANA_tracer.generateOrphanId(); 
      try {
        const stream = await __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 96, 29), (__ARIANA_parentId: string) => { return navigator.mediaDevices.getUserMedia({ audio: true }) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 96, 80));
        __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 97, 8), (__ARIANA_parentId: string) => { return setHasMicAccess(true) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 97, 28));
        __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 98, 8), (__ARIANA_parentId: string) => { return setIsVisualizerActive(true) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 98, 34));
        
        // Stop all tracks to release the microphone
        __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 101, 8), (__ARIANA_parentId: string) => { return stream.getTracks().forEach(track => {       const __ARIANA_parentId = __ARIANA_tracer.generateOrphanId(); return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 101, 44), (__ARIANA_parentId: string) => { return track.stop() }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 101, 55)) }) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 101, 56));
      } catch (err) {
        __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 103, 8), (__ARIANA_parentId: string) => { return console.error('Microphone access error:', __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 103, 50), (__ARIANA_parentId: string) => { return err }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 103, 52))) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 103, 53));
        __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 104, 8), (__ARIANA_parentId: string) => { return setHasMicAccess(false) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 104, 29));
      }
    };
    
    __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 108, 4), (__ARIANA_parentId: string) => { return checkMicrophoneAccess() }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 108, 26));
  }, []) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 109, 7));
  
  // Validate form whenever inputs change
  __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 112, 2), (__ARIANA_parentId: string) => { return useEffect(() => {    const __ARIANA_parentId = __ARIANA_tracer.generateOrphanId(); 
    __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 113, 4), (__ARIANA_parentId: string) => { return setIsFormValid(__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 113, 19), (__ARIANA_parentId: string) => { return !__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 113, 20), (__ARIANA_parentId: string) => { return !__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 113, 21), (__ARIANA_parentId: string) => { return selectedType }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 113, 32)) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 113, 32)) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 113, 32))) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 113, 33));
    __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 114, 4), (__ARIANA_parentId: string) => { return setFormError('') }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 114, 19));
  }, [__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 115, 6), (__ARIANA_parentId: string) => { return selectedType }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 115, 17)), __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 115, 20), (__ARIANA_parentId: string) => { return jobTitle }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 115, 27)), __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 115, 30), (__ARIANA_parentId: string) => { return companyName }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 115, 40))]) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 115, 42));
  
  // Request microphone access
  const requestMicrophoneAccess = async () => {    const __ARIANA_parentId = __ARIANA_tracer.generateOrphanId(); 
    __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 119, 4), (__ARIANA_parentId: string) => { return setIsRequestingMic(true) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 119, 27));
    try {
      const stream = await __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 121, 27), (__ARIANA_parentId: string) => { return navigator.mediaDevices.getUserMedia({ audio: true }) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 121, 78));
      __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 122, 6), (__ARIANA_parentId: string) => { return setHasMicAccess(true) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 122, 26));
      __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 123, 6), (__ARIANA_parentId: string) => { return setIsVisualizerActive(true) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 123, 32));
      
      // Stop all tracks to release the microphone
      __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 126, 6), (__ARIANA_parentId: string) => { return stream.getTracks().forEach(track => {     const __ARIANA_parentId = __ARIANA_tracer.generateOrphanId(); return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 126, 42), (__ARIANA_parentId: string) => { return track.stop() }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 126, 53)) }) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 126, 54));
    } catch (err) {
      __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 128, 6), (__ARIANA_parentId: string) => { return console.error('Microphone access denied:', __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 128, 49), (__ARIANA_parentId: string) => { return err }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 128, 51))) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 128, 52));
      __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 129, 6), (__ARIANA_parentId: string) => { return setHasMicAccess(false) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 129, 27));
      __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 130, 6), (__ARIANA_parentId: string) => { return setFormError('Microphone access is required for the interview. Please enable it in your browser settings.') }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 130, 112));
    } finally {
      __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 132, 6), (__ARIANA_parentId: string) => { return setIsRequestingMic(false) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 132, 30));
    }
  };
  
  // Handle form submission
  const handleStartInterview = async (e: React.FormEvent) => {    const __ARIANA_parentId = __ARIANA_tracer.generateOrphanId(); 
    __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 138, 4), (__ARIANA_parentId: string) => { return e.preventDefault() }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 138, 21));

    if (__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 140, 8), (__ARIANA_parentId: string) => { return !__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 140, 9), (__ARIANA_parentId: string) => { return isFormValid }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 140, 19)) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 140, 19))) {
      __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 141, 6), (__ARIANA_parentId: string) => { return setFormError('Please select an interview type.') }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 141, 53));
      return;
    }

    if (__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 145, 8), (__ARIANA_parentId: string) => { return !__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 145, 9), (__ARIANA_parentId: string) => { return hasMicAccess }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 145, 20)) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 145, 20))) {
      __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 146, 6), (__ARIANA_parentId: string) => { return requestMicrophoneAccess() }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 146, 30));
      return;
    }

    try {
      __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 151, 6), (__ARIANA_parentId: string) => { return setFormError('') }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 151, 21));
      // Prepare payload for session creation
      const payload: SessionMetadata = {
        type: selectedType as InterviewType,
        jobTitle: __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 155, 18), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 155, 18), (__ARIANA_parentId: string) => { return jobTitle.trim() }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 155, 32)) || undefined }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 155, 45)),
        company: __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 156, 17), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 156, 17), (__ARIANA_parentId: string) => { return companyName.trim() }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 156, 34)) || undefined }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 156, 47)),
      };

      const response = await __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 159, 29), (__ARIANA_parentId: string) => { return fetch('/api/sessions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 162, 14), (__ARIANA_parentId: string) => { return JSON.stringify(__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 162, 29), (__ARIANA_parentId: string) => { return payload }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 162, 35))) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 162, 36)),
      }) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 163, 7));

      if (__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 165, 10), (__ARIANA_parentId: string) => { return !__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 165, 11), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 165, 11), (__ARIANA_parentId: string) => { return response }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 165, 18)).ok }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 165, 21)) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 165, 21))) {
        const errorData = await __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 166, 32), (__ARIANA_parentId: string) => { return response.json() }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 166, 46));
        throw __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 167, 14), (__ARIANA_parentId: string) => { return new Error(__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 167, 24), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 167, 24), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 167, 24), (__ARIANA_parentId: string) => { return errorData }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 167, 32))?.error }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 167, 39)) || 'Failed to create interview session' }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 167, 79))) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 167, 80));
      }

      const data: SessionResponse = await __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 170, 42), (__ARIANA_parentId: string) => { return response.json() }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 170, 56));
      if (__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 171, 10), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 171, 10), (__ARIANA_parentId: string) => { return !__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 171, 11), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 171, 11), (__ARIANA_parentId: string) => { return data }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 171, 14)).success }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 171, 22)) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 171, 22)) || __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 171, 27), (__ARIANA_parentId: string) => { return !__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 171, 28), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 171, 28), (__ARIANA_parentId: string) => { return data }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 171, 31)).data }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 171, 36)) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 171, 36)) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 171, 36))) {
        throw __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 172, 14), (__ARIANA_parentId: string) => { return new Error(__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 172, 24), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 172, 24), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 172, 24), (__ARIANA_parentId: string) => { return data }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 172, 27)).error }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 172, 33)) || 'Failed to create interview session' }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 172, 73))) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 172, 74));
      }

      // Redirect to the real interview session page
      __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 176, 6), (__ARIANA_parentId: string) => { return router.push(`/interview/session/${__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 176, 40), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 176, 40), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 176, 40), (__ARIANA_parentId: string) => { return data }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 176, 43)).data }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 176, 48)).id }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 176, 51))}`) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 176, 54));
    } catch (error: any) {
      __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 178, 6), (__ARIANA_parentId: string) => { return console.error('Error starting interview:', __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 178, 49), (__ARIANA_parentId: string) => { return error }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 178, 53))) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 178, 54));
      __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 179, 6), (__ARIANA_parentId: string) => { return setFormError(__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 179, 19), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 179, 19), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 179, 19), (__ARIANA_parentId: string) => { return error }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 179, 23))?.message }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 179, 32)) || 'Failed to start the interview. Please try again.' }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 179, 86))) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 179, 87));
    }
  };
  
  if (__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 183, 6), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 183, 6), (__ARIANA_parentId: string) => { return status }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 183, 11)) === 'loading' }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 183, 25))) {
    return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 184, 11), (__ARIANA_parentId: string) => { return (
      <div className="flex min-h-screen justify-center items-center">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-blue-500"></div>
      </div>
    ) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 188, 4));
  }
  
  return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 191, 9), (__ARIANA_parentId: string) => { const __ARIANA_parentId = __ARIANA_tracer.generateOrphanId(); return (
__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 192, 0), (__ARIANA_parentId: string) => { return <>
  {/* Compatibility Issues */}
  {__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 194, 3), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 194, 3), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 194, 3), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 194, 3), (__ARIANA_parentId: string) => { return compatibilityIssues }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 194, 21)).length }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 194, 28)) > 0 }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 194, 32)) && __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 194, 37), (__ARIANA_parentId: string) => { return (
    <div className="bg-yellow-50 border-l-4 border-yellow-500 p-4 mb-6" role="alert">
      <p className="text-yellow-800 font-semibold mb-1">Compatibility Notice:</p>
      <ul className="list-disc list-inside text-yellow-700 text-sm">
        {__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 198, 9), (__ARIANA_parentId: string) => { return compatibilityIssues.map((issue, idx) => {           const __ARIANA_parentId = __ARIANA_tracer.generateOrphanId(); return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 198, 49), (__ARIANA_parentId: string) => { return (
          <li key={idx}>{issue}</li>
        ) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 200, 8)) }) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 200, 9))}
      </ul>
      <p className="text-xs text-yellow-600 mt-2">For best results, use the latest version of Chrome or Firefox on desktop. If you are on mobile or Safari, some features may not work as expected.</p>
    </div>
  ) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 204, 2)) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 204, 2))}

  {/* Microphone permission denied fallback */}
  {__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 207, 3), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 207, 3), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 207, 3), (__ARIANA_parentId: string) => { return micPermissionStatus }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 207, 21)) === 'denied' }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 207, 34)) && __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 207, 39), (__ARIANA_parentId: string) => { return (
    <div className="bg-red-50 border-l-4 border-red-500 p-4 mb-6" role="alert">
      <p className="text-red-700 font-semibold">Microphone access is denied in your browser settings.</p>
      <p className="text-red-700 text-sm">Please enable microphone permissions for this site in your browser settings and reload the page.</p>
    </div>
  ) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 212, 2)) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 212, 2))}
      
      {__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 214, 7), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 214, 7), (__ARIANA_parentId: string) => { return formError }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 214, 15)) && __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 214, 20), (__ARIANA_parentId: string) => { return (
        <div className="bg-red-50 border-l-4 border-red-500 p-4 mb-6" role="alert">
          <p className="text-red-700">{formError}</p>
        </div>
      ) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 218, 6)) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 218, 6))}
      
      <form onSubmit={handleStartInterview} className="space-y-8">
        {/* Interview Type Selection */}
        <div>
          <h2 className="text-xl font-semibold mb-4">Select Interview Type</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 225, 13), (__ARIANA_parentId: string) => { return interviewTypes.map((type) => {               const __ARIANA_parentId = __ARIANA_tracer.generateOrphanId(); return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 225, 42), (__ARIANA_parentId: string) => { return (
              <div 
                key={__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 227, 21), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 227, 21), (__ARIANA_parentId: string) => { return type }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 227, 24)).id }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 227, 27))}
                onClick={() => {                 const __ARIANA_parentId = __ARIANA_tracer.generateOrphanId(); return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 228, 31), (__ARIANA_parentId: string) => { return setSelectedType(__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 228, 47), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 228, 47), (__ARIANA_parentId: string) => { return type }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 228, 50)).id }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 228, 53))) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 228, 54)) }}
                className={`border rounded-lg p-4 cursor-pointer transition-colors ${
                  __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 230, 18), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 230, 18), (__ARIANA_parentId: string) => { return selectedType }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 230, 29)) === __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 230, 35), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 230, 35), (__ARIANA_parentId: string) => { return type }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 230, 38)).id }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 230, 41)) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 230, 41)) 
                    ? 'border-blue-500 bg-blue-50' 
                    : 'border-gray-200 hover:border-blue-300 hover:bg-blue-50/50'
                }`}
              >
                <div className="flex items-start space-x-3">
                  <div className="text-3xl">{__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 236, 45), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 236, 45), (__ARIANA_parentId: string) => { return type }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 236, 48)).icon }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 236, 53))}</div>
                  <div>
                    <h3 className="font-medium">{__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 238, 49), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 238, 49), (__ARIANA_parentId: string) => { return type }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 238, 52)).title }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 238, 58))}</h3>
                    <p className="text-sm text-gray-600 mt-1">{__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 239, 63), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 239, 63), (__ARIANA_parentId: string) => { return type }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 239, 66)).description }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 239, 78))}</p>
                  </div>
                </div>
              </div>
            ) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 243, 12)) }) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 243, 13))}
          </div>
        </div>
        
        {/* Optional Job Details */}
        <div>
          <h2 className="text-xl font-semibold mb-4">Job Details (Optional)</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label htmlFor="jobTitle" className="block text-sm font-medium text-gray-700 mb-1">
                Job Title
              </label>
              <input
                id="jobTitle"
                type="text"
                value={jobTitle}
                onChange={(e) => {                 const __ARIANA_parentId = __ARIANA_tracer.generateOrphanId(); return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 259, 33), (__ARIANA_parentId: string) => { return setJobTitle(__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 259, 45), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 259, 45), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 259, 45), (__ARIANA_parentId: string) => { return e }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 259, 45)).target }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 259, 52)).value }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 259, 58))) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 259, 59)) }}
                placeholder="e.g. Software Engineer"
                className="w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div>
              <label htmlFor="companyName" className="block text-sm font-medium text-gray-700 mb-1">
                Company Name
              </label>
              <input
                id="companyName"
                type="text"
                value={companyName}
                onChange={(e) => {                 const __ARIANA_parentId = __ARIANA_tracer.generateOrphanId(); return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 272, 33), (__ARIANA_parentId: string) => { return setCompanyName(__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 272, 48), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 272, 48), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 272, 48), (__ARIANA_parentId: string) => { return e }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 272, 48)).target }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 272, 55)).value }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 272, 61))) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 272, 62)) }}
                placeholder="e.g. Tech Company Inc."
                className="w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>
        </div>
        
        {/* Microphone Status */}
        <div className="bg-gray-50 border border-gray-200 rounded-lg p-4">
          <div className="flex items-start space-x-3">
            <div className="flex-shrink-0 mt-1">
              <div className={`w-4 h-4 rounded-full ${
                __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 285, 16), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 285, 16), (__ARIANA_parentId: string) => { return hasMicAccess }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 285, 27)) === true }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 285, 36)) ? 'bg-green-500' : 
                __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 286, 16), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 286, 16), (__ARIANA_parentId: string) => { return hasMicAccess }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 286, 27)) === false }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 286, 37)) ? 'bg-red-500' : 
                'bg-yellow-500'
              }`}></div>
            </div>
            <div className="flex-grow">
              <div className="flex flex-col">
                <span className="font-medium">
                  {__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 293, 19), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 293, 19), (__ARIANA_parentId: string) => { return hasMicAccess }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 293, 30)) === true }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 293, 39)) ? 'Microphone Access: Granted' : 
                  __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 294, 18), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 294, 18), (__ARIANA_parentId: string) => { return hasMicAccess }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 294, 29)) === false }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 294, 39)) ? 'Microphone Access: Denied' : 
                  'Checking microphone access...'}
                </span>
                
                {/* Audio visualizer */}
                {__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 299, 17), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 299, 17), (__ARIANA_parentId: string) => { return isVisualizerActive }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 299, 34)) && __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 299, 39), (__ARIANA_parentId: string) => { return (
                  <div className="mt-3">
                    <AudioVisualizer
                      isActive={isVisualizerActive}
                      width={300}
                      height={50}
                      className="mt-1"
                      isRecording={false}
                      onAudioData={undefined}
                      backgroundColor="#f3f4f6"
                      barColor="#3b82f6"
                      showRecordingIndicator={false}
                    />
                    <p className="text-sm text-gray-600 mt-1">
                      Your microphone is working. Speak to see the visualization.
                    </p>
                  </div>
                ) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 316, 16)) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 316, 16))}
                {__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 317, 17), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 317, 17), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 317, 17), (__ARIANA_parentId: string) => { return hasMicAccess }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 317, 28)) === false }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 317, 38)) && __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 317, 43), (__ARIANA_parentId: string) => { return (
                  <div className="mt-2">
                    <button
                      type="button"
                      onClick={requestMicrophoneAccess}
                      disabled={isRequestingMic}
                      className="text-blue-600 hover:text-blue-800 text-sm font-medium"
                    >
                      {isRequestingMic ? 'Requesting access...' : 'Request microphone access'}
                    </button>
                    <p className="text-sm text-gray-600 mt-1">
                      You'll need to grant microphone permissions to proceed with the interview.
                    </p>
                  </div>
                ) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 331, 16)) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 331, 16))}
              </div>
            </div>
          </div>
          {/* Start Interview Button */}
        </div>
          <div className="flex justify-center">
            <button
              type="submit"
              disabled={__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 340, 24), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 340, 24), (__ARIANA_parentId: string) => { return !__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 340, 25), (__ARIANA_parentId: string) => { return isFormValid }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 340, 35)) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 340, 35)) || __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 340, 40), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 340, 40), (__ARIANA_parentId: string) => { return hasMicAccess }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 340, 51)) === false }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 340, 61)) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 340, 61))}
              className="bg-blue-600 hover:bg-blue-700 text-white font-bold py-3 px-8 rounded-lg text-lg shadow-lg transition-colors disabled:bg-gray-400 disabled:cursor-not-allowed"
            >
              Start Interview
            </button>
          </div>
        </form>
      </div>
</> }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 348, 2))
) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/interview/new/page.tsx", 349, 0));
}