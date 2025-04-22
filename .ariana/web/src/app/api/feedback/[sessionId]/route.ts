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
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { withAuth, AuthenticatedRequest } from '@/middleware/auth';
import { withRateLimit } from '@/middleware/rateLimit';

// Import types from the shared types
import {
  TranscriptionResult,
  AnalyticsResult,
  SentimentResult,
  SentimentType,
  Emotion
} from '../../../../../../ai-services/shared/types';

/**
 * Feedback Score Interface
 * Represents a numeric score with a label and description
 */
interface FeedbackScore {
  score: number;      // 0-100 score
  label: string;      // Brief label (e.g., "Excellent", "Good", "Needs Improvement")
  description: string; // Longer description explaining the score
}

/**
 * Feedback Point Interface
 * Represents a single strength or improvement point
 */
interface FeedbackPoint {
  title: string;      // Short title of the point
  description: string; // Detailed explanation of the point
}

/**
 * Complete Session Feedback Interface
 * Comprehensive feedback for an interview session
 */
interface SessionFeedback {
  // Overall session assessment
  overall: FeedbackScore;
  
  // Content quality assessment
  content: FeedbackScore;
  
  // Delivery assessment
  delivery: FeedbackScore;
  
  // Confidence assessment
  confidence: FeedbackScore;
  
  // Key strengths (3-5 points)
  strengths: FeedbackPoint[];
  
  // Areas for improvement (3-5 points)
  improvements: FeedbackPoint[];
  
  // Text summary of the feedback
  summary: string;
  
  // Additional analytics data
  analytics?: {
    speaking_time_seconds: number;
    interruptions: number;
    filler_word_count: number;
    pace_wpm: number;
    most_frequent_filler_words?: {
      word: string;
      count: number;
    }[];
  };
  
  // Sentiment and emotional analysis
  sentiment?: {
    overall: SentimentType;
    confidence: number;
    emotions: Emotion[];
  };
}

/**
 * User subscription tiers
 */
enum SubscriptionTier {
  FREE = 'free',
  STANDARD = 'standard',
  PREMIUM = 'premium'
}

/**
 * Function to apply tier-based masking to feedback data
 * Limits what data is available based on user's subscription tier
 */
function applyTierBasedMasking(
  feedback: SessionFeedback,
  tier: SubscriptionTier
): SessionFeedback {  const __ARIANA_parentId = __ARIANA_tracer.generateOrphanId(); 
  const maskedFeedback = { ...feedback };
  
  // Apply different levels of masking based on tier
  switch (tier) {
    case __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 100, 9), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 100, 9), (__ARIANA_parentId: string) => { return SubscriptionTier }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 100, 24)).FREE }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 100, 29)):
      // Free tier gets basic feedback only
      maskedFeedback.analytics = undefined;
      maskedFeedback.sentiment = undefined;
      
      // Limit improvements to just first item
      if (__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 106, 10), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 106, 10), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 106, 10), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 106, 10), (__ARIANA_parentId: string) => { return maskedFeedback }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 106, 23)).improvements }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 106, 36)).length }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 106, 43)) > 1 }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 106, 47))) {
        maskedFeedback.improvements = [__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 107, 39), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 107, 39), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 107, 39), (__ARIANA_parentId: string) => { return maskedFeedback }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 107, 52)).improvements }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 107, 65))[0] }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 107, 68))];
        maskedFeedback.improvements[0].description += " (Subscribe to see more improvement suggestions)";
      }
      
      // Truncate summary
      if (__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 112, 10), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 112, 10), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 112, 10), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 112, 10), (__ARIANA_parentId: string) => { return maskedFeedback }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 112, 23)).summary }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 112, 31)).length }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 112, 38)) > 200 }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 112, 44))) {
        maskedFeedback.summary = __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 113, 33), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 113, 33), (__ARIANA_parentId: string) => { return maskedFeedback.summary.substring(0, 200) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 113, 72)) + 
          "... (Subscribe to see full summary)" }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 114, 46));
      }
      break;
      
    case __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 118, 9), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 118, 9), (__ARIANA_parentId: string) => { return SubscriptionTier }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 118, 24)).STANDARD }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 118, 33)):
      // Standard tier gets everything except detailed sentiment
      if (__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 120, 10), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 120, 10), (__ARIANA_parentId: string) => { return maskedFeedback }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 120, 23)).sentiment }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 120, 33))) {
        // Only include overall sentiment, not detailed emotions
        maskedFeedback.sentiment = {
          overall: __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 123, 19), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 123, 19), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 123, 19), (__ARIANA_parentId: string) => { return maskedFeedback }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 123, 32)).sentiment }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 123, 42)).overall }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 123, 50)),
          confidence: __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 124, 22), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 124, 22), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 124, 22), (__ARIANA_parentId: string) => { return maskedFeedback }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 124, 35)).sentiment }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 124, 45)).confidence }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 124, 56)),
          emotions: [] // Empty array instead of undefined to indicate it's intentionally empty
        };
      }
      break;
      
    case __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 130, 9), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 130, 9), (__ARIANA_parentId: string) => { return SubscriptionTier }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 130, 24)).PREMIUM }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 130, 32)):
      // Premium gets everything, no masking needed
      break;
  }
  
  return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 135, 9), (__ARIANA_parentId: string) => { return maskedFeedback }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 135, 22));
}

/**
 * Mock function to get a user's subscription tier
 * In a real implementation, this would fetch from a database
 */
async function getUserSubscriptionTier(userId: string): Promise<SubscriptionTier> {  const __ARIANA_parentId = __ARIANA_tracer.generateOrphanId(); 
  // Mock implementation - in production, this would check a database
  // For now, return based on user ID to simulate different tiers
  if (__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 145, 6), (__ARIANA_parentId: string) => { return userId.includes('premium') }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 145, 31))) {
    return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 146, 11), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 146, 11), (__ARIANA_parentId: string) => { return SubscriptionTier }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 146, 26)).PREMIUM }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 146, 34));
  } else if (__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 147, 13), (__ARIANA_parentId: string) => { return userId.includes('standard') }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 147, 39))) {
    return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 148, 11), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 148, 11), (__ARIANA_parentId: string) => { return SubscriptionTier }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 148, 26)).STANDARD }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 148, 35));
  } else {
    return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 150, 11), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 150, 11), (__ARIANA_parentId: string) => { return SubscriptionTier }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 150, 26)).FREE }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 150, 31));
  }
}

/**
 * Mock function to get transcription data
 * In a real implementation, this would call the transcription microservice
 */
async function getTranscriptionData(sessionId: string): Promise<TranscriptionResult> {  const __ARIANA_parentId = __ARIANA_tracer.generateOrphanId(); 
  // Mock implementation - in production, this would call the actual API
  return {
    job_id: `transcription-${sessionId}`,
    status: 'completed',
    transcript: "I believe I'm a good fit for this role because I have experience with similar projects. In my previous position, I worked on a team that developed a similar application. Um, I think that my skills in JavaScript and React would be valuable here. I've also worked with Node.js backends before.",
    words: [],
    filler_words: ['um', 'uh', 'like'],
    pacing: {
      words_per_minute: 145,
      pauses: []
    }
  };
}

/**
 * Mock function to get analytics data
 * In a real implementation, this would call the analytics microservice
 */
async function getAnalyticsData(sessionId: string): Promise<AnalyticsResult> {  const __ARIANA_parentId = __ARIANA_tracer.generateOrphanId(); 
  // Mock implementation - in production, this would call the actual API
  return {
    job_id: `analytics-${sessionId}`,
    status: 'completed',
    speaking_time_seconds: 75,
    interruptions: 0,
    filler_word_count: 3,
    pace_wpm: 145,
    custom_feedback: "Your speaking pace is good, but you could reduce filler words."
  };
}

/**
 * Mock function to get sentiment data
 * In a real implementation, this would call the sentiment microservice
 */
async function getSentimentData(sessionId: string): Promise<SentimentResult> {  const __ARIANA_parentId = __ARIANA_tracer.generateOrphanId(); 
  // Mock implementation - in production, this would call the actual API
  return {
    job_id: `sentiment-${sessionId}`,
    status: 'completed',
    sentiment: 'positive',
    confidence: 0.85,
    emotions: [
      { label: 'confident', score: 0.7 },
      { label: 'enthusiastic', score: 0.6 },
      { label: 'nervous', score: 0.3 }
    ]
  };
}

/**
 * Function to generate comprehensive feedback from service data
 */
function generateComprehensiveFeedback(
  transcription: TranscriptionResult,
  analytics: AnalyticsResult,
  sentiment: SentimentResult
): SessionFeedback {  const __ARIANA_parentId = __ARIANA_tracer.generateOrphanId(); 
  // In a real implementation, this would use more sophisticated logic
  // possibly calling an AI service to generate detailed feedback
  
  // Calculate scores based on the various metrics
  const overallScore = __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 221, 23), (__ARIANA_parentId: string) => { return Math.round(__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 221, 34), (__ARIANA_parentId: string) => { return (__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 221, 35), (__ARIANA_parentId: string) => { return 70 + __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 221, 40), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 221, 40), (__ARIANA_parentId: string) => { return Math.random() }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 221, 52)) * 20 }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 221, 57)) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 221, 57))) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 221, 58))) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 221, 59)); // Random for demo
  const contentScore = __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 222, 23), (__ARIANA_parentId: string) => { return Math.round(__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 222, 34), (__ARIANA_parentId: string) => { return (__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 222, 35), (__ARIANA_parentId: string) => { return 65 + __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 222, 40), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 222, 40), (__ARIANA_parentId: string) => { return Math.random() }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 222, 52)) * 25 }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 222, 57)) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 222, 57))) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 222, 58))) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 222, 59));
  const deliveryScore = __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 223, 24), (__ARIANA_parentId: string) => { return Math.round(__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 223, 35), (__ARIANA_parentId: string) => { return Math.max(50, __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 223, 48), (__ARIANA_parentId: string) => { return 100 - __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 223, 54), (__ARIANA_parentId: string) => { return (__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 223, 55), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 223, 55), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 223, 55), (__ARIANA_parentId: string) => { return analytics }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 223, 63)).filler_word_count }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 223, 81)) * 5 }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 223, 85))) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 223, 86)) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 223, 86))) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 223, 87))) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 223, 88));
  const confidenceScore = __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 224, 26), (__ARIANA_parentId: string) => { return Math.round(__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 224, 37), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 224, 37), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 224, 37), (__ARIANA_parentId: string) => { return (__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 224, 38), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 224, 38), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 224, 38), (__ARIANA_parentId: string) => { return sentiment }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 224, 46)).confidence }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 224, 57)) * 100 }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 224, 63))) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 224, 64)) * 0.7 }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 224, 70)) + 30 }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 224, 75))) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 224, 76));
  
  return {
    overall: {
      score: __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 228, 13), (__ARIANA_parentId: string) => { return overallScore }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 228, 24)),
      label: __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 229, 13), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 229, 13), (__ARIANA_parentId: string) => { return overallScore }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 229, 24)) > 80 }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 229, 29)) ? "Excellent" : __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 229, 47), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 229, 47), (__ARIANA_parentId: string) => { return overallScore }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 229, 58)) > 65 }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 229, 63)) ? "Good" : "Needs Improvement",
      description: `Your interview performance shows ${__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 230, 55), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 230, 55), (__ARIANA_parentId: string) => { return overallScore }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 230, 66)) > 80 }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 230, 71)) ? 'strength' : 'potential'} across multiple dimensions.`
    },
    content: {
      score: __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 233, 13), (__ARIANA_parentId: string) => { return contentScore }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 233, 24)),
      label: __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 234, 13), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 234, 13), (__ARIANA_parentId: string) => { return contentScore }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 234, 24)) > 80 }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 234, 29)) ? "Excellent" : __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 234, 47), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 234, 47), (__ARIANA_parentId: string) => { return contentScore }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 234, 58)) > 65 }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 234, 63)) ? "Good" : "Needs Improvement",
      description: "Your response included relevant experience and skills for the position."
    },
    delivery: {
      score: __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 238, 13), (__ARIANA_parentId: string) => { return deliveryScore }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 238, 25)),
      label: __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 239, 13), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 239, 13), (__ARIANA_parentId: string) => { return deliveryScore }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 239, 25)) > 80 }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 239, 30)) ? "Excellent" : __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 239, 48), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 239, 48), (__ARIANA_parentId: string) => { return deliveryScore }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 239, 60)) > 65 }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 239, 65)) ? "Good" : "Needs Improvement",
      description: `Your delivery had a good pace at ${__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 240, 55), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 240, 55), (__ARIANA_parentId: string) => { return analytics }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 240, 63)).pace_wpm }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 240, 72))} words per minute, with some filler words that could be reduced.`
    },
    confidence: {
      score: __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 243, 13), (__ARIANA_parentId: string) => { return confidenceScore }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 243, 27)),
      label: __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 244, 13), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 244, 13), (__ARIANA_parentId: string) => { return confidenceScore }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 244, 27)) > 80 }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 244, 32)) ? "Excellent" : __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 244, 50), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 244, 50), (__ARIANA_parentId: string) => { return confidenceScore }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 244, 64)) > 65 }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 244, 69)) ? "Good" : "Needs Improvement",
      description: `You projected ${__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 245, 36), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 245, 36), (__ARIANA_parentId: string) => { return confidenceScore }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 245, 50)) > 80 }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 245, 55)) ? 'strong' : 'moderate'} confidence throughout your response.`
    },
    strengths: [
      {
        title: "Relevant Experience",
        description: "You effectively highlighted your relevant project experience."
      },
      {
        title: "Technical Skills",
        description: "You clearly articulated your technical skills that match the job requirements."
      },
      {
        title: "Speaking Pace",
        description: `Your speaking rate of ${__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 258, 46), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 258, 46), (__ARIANA_parentId: string) => { return analytics }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 258, 54)).pace_wpm }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 258, 63))} words per minute is ideal for interview responses.`
      }
    ],
    improvements: [
      {
        title: "Reduce Filler Words",
        description: `Try to reduce filler words like "${__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 264, 57), (__ARIANA_parentId: string) => { return transcription.filler_words.join(', ') }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 264, 93))}" for more polished responses.`
      },
      {
        title: "More Specific Examples",
        description: "Include more specific examples of your contributions to past projects."
      },
      {
        title: "Structured Response",
        description: "Structure your response with a clearer beginning, middle, and end."
      }
    ],
    summary: "Your interview response demonstrated relevant experience and technical skills that align well with the position. Your speaking pace was good, but you could improve by reducing filler words and providing more specific examples of your past work. With a more structured response format, you could deliver an even stronger interview performance.",
    analytics: {
      speaking_time_seconds: __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 277, 29), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 277, 29), (__ARIANA_parentId: string) => { return analytics }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 277, 37)).speaking_time_seconds }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 277, 59)),
      interruptions: __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 278, 21), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 278, 21), (__ARIANA_parentId: string) => { return analytics }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 278, 29)).interruptions }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 278, 43)),
      filler_word_count: __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 279, 25), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 279, 25), (__ARIANA_parentId: string) => { return analytics }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 279, 33)).filler_word_count }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 279, 51)),
      pace_wpm: __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 280, 16), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 280, 16), (__ARIANA_parentId: string) => { return analytics }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 280, 24)).pace_wpm }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 280, 33))
    },
    sentiment: {
      overall: __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 283, 15), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 283, 15), (__ARIANA_parentId: string) => { return sentiment }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 283, 23)).sentiment }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 283, 33)),
      confidence: __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 284, 18), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 284, 18), (__ARIANA_parentId: string) => { return sentiment }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 284, 26)).confidence }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 284, 37)),
      emotions: __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 285, 16), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 285, 16), (__ARIANA_parentId: string) => { return sentiment }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 285, 24)).emotions }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 285, 33))
    }
  };
}

// Define the core GET handler logic
const getHandler = async (req: AuthenticatedRequest) => {  const __ARIANA_parentId = __ARIANA_tracer.generateOrphanId(); 
  try {
    // Get session ID from URL params
    const url = __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 294, 16), (__ARIANA_parentId: string) => { return new URL(__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 294, 24), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 294, 24), (__ARIANA_parentId: string) => { return req }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 294, 26)).url }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 294, 30))) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 294, 31));
    const sessionId = __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 295, 22), (__ARIANA_parentId: string) => { return url.pathname.split('/').pop() }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 295, 50));
    
    if (__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 297, 8), (__ARIANA_parentId: string) => { return !__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 297, 9), (__ARIANA_parentId: string) => { return sessionId }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 297, 17)) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 297, 17))) {
      return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 298, 13), (__ARIANA_parentId: string) => { return NextResponse.json(
        { message: 'Session ID is required' },
        { status: 400 }
      ) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 301, 6));
    }
    
    // Get the user ID from the authenticated request
    const userId = __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 305, 19), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 305, 19), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 305, 19), (__ARIANA_parentId: string) => { return req }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 305, 21)).user }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 305, 26))!.email }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 305, 33));
    
    // Fetch data from all required services
    try {
      // In a real implementation, these would be parallel requests to microservices
      const [transcription, analytics, sentiment, userTier] = await __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 310, 68), (__ARIANA_parentId: string) => { return Promise.all([
        __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 311, 8), (__ARIANA_parentId: string) => { return getTranscriptionData(__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 311, 29), (__ARIANA_parentId: string) => { return sessionId }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 311, 37))) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 311, 38)),
        __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 312, 8), (__ARIANA_parentId: string) => { return getAnalyticsData(__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 312, 25), (__ARIANA_parentId: string) => { return sessionId }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 312, 33))) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 312, 34)),
        __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 313, 8), (__ARIANA_parentId: string) => { return getSentimentData(__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 313, 25), (__ARIANA_parentId: string) => { return sessionId }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 313, 33))) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 313, 34)),
        __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 314, 8), (__ARIANA_parentId: string) => { return getUserSubscriptionTier(__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 314, 32), (__ARIANA_parentId: string) => { return userId }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 314, 37))) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 314, 38))
      ]) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 315, 7));
      
      // Generate comprehensive feedback from the service data
      const feedback = __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 318, 23), (__ARIANA_parentId: string) => { return generateComprehensiveFeedback(__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 318, 53), (__ARIANA_parentId: string) => { return transcription }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 318, 65)), __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 318, 68), (__ARIANA_parentId: string) => { return analytics }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 318, 76)), __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 318, 79), (__ARIANA_parentId: string) => { return sentiment }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 318, 87))) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 318, 88));
      
      // Apply tier-based masking
      const maskedFeedback = __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 321, 29), (__ARIANA_parentId: string) => { return applyTierBasedMasking(__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 321, 51), (__ARIANA_parentId: string) => { return feedback }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 321, 58)), __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 321, 61), (__ARIANA_parentId: string) => { return userTier }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 321, 68))) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 321, 69));
      
      // Return the feedback with a 200 OK status
      return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 324, 13), (__ARIANA_parentId: string) => { return NextResponse.json(__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 324, 31), (__ARIANA_parentId: string) => { return maskedFeedback }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 324, 44)), { status: 200 }) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 324, 62));
      
    } catch (serviceError: unknown) {
      if (__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 327, 10), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 327, 10), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 327, 10), (__ARIANA_parentId: string) => { return serviceError }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 327, 21)) && __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 327, 26), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 327, 26), (__ARIANA_parentId: string) => { return typeof __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 327, 33), (__ARIANA_parentId: string) => { return serviceError }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 327, 44)) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 327, 44)) === "object" }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 327, 57)) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 327, 57)) && __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 327, 62), (__ARIANA_parentId: string) => { return "message" in __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 327, 75), (__ARIANA_parentId: string) => { return serviceError }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 327, 86)) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 327, 86)) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 327, 86))) {
        __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 328, 8), (__ARIANA_parentId: string) => { return console.error('Error fetching service data:', __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 328, 54), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 328, 54), (__ARIANA_parentId: string) => { return (serviceError as { message: string }) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 328, 90)).message }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 328, 98))) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 328, 99));
      } else {
        __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 330, 8), (__ARIANA_parentId: string) => { return console.error('Error fetching service data:', __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 330, 54), (__ARIANA_parentId: string) => { return serviceError }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 330, 65))) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 330, 66));
      }
      
      return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 333, 13), (__ARIANA_parentId: string) => { return NextResponse.json(
        { message: 'Failed to retrieve feedback data from services.' },
        { status: 502 }
      ) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 336, 6));
    }
    
  } catch (error: unknown) {
    // Log the error (in a production environment, use proper logging)
    if (__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 341, 8), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 341, 8), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 341, 8), (__ARIANA_parentId: string) => { return error }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 341, 12)) && __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 341, 17), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 341, 17), (__ARIANA_parentId: string) => { return typeof __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 341, 24), (__ARIANA_parentId: string) => { return error }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 341, 28)) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 341, 28)) === "object" }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 341, 41)) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 341, 41)) && __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 341, 46), (__ARIANA_parentId: string) => { return "message" in __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 341, 59), (__ARIANA_parentId: string) => { return error }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 341, 63)) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 341, 63)) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 341, 63))) {
      __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 342, 6), (__ARIANA_parentId: string) => { return console.error('Error retrieving feedback:', __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 342, 50), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 342, 50), (__ARIANA_parentId: string) => { return (error as { message: string }) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 342, 79)).message }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 342, 87))) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 342, 88));
    } else {
      __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 344, 6), (__ARIANA_parentId: string) => { return console.error('Error retrieving feedback:', __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 344, 50), (__ARIANA_parentId: string) => { return error }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 344, 54))) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 344, 55));
    }
    
    // Return a friendly error message to the client
    return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 348, 11), (__ARIANA_parentId: string) => { return NextResponse.json(
      { message: 'Failed to retrieve feedback. Please try again later.' },
      { status: 500 }
    ) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 351, 4));
  }
};

// Apply rate limiting middleware
const rateLimitedGetHandler = __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 356, 30), (__ARIANA_parentId: string) => { return withRateLimit({ maxRequests: 10, windowMs: __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 356, 73), (__ARIANA_parentId: string) => { return 60 * 1000 }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 356, 81)) })(__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 356, 86), (__ARIANA_parentId: string) => { return getHandler }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 356, 95))) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 356, 96));

// Apply authentication middleware and export
export const GET = __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 359, 19), (__ARIANA_parentId: string) => { return withAuth(__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 359, 28), (__ARIANA_parentId: string) => { return rateLimitedGetHandler }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 359, 48))) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 359, 49));

// Define the core POST handler logic
const postHandler = async (req: AuthenticatedRequest) => {  const __ARIANA_parentId = __ARIANA_tracer.generateOrphanId(); 
  try {
    // Get session ID from URL params
    const url = __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 365, 16), (__ARIANA_parentId: string) => { return new URL(__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 365, 24), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 365, 24), (__ARIANA_parentId: string) => { return req }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 365, 26)).url }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 365, 30))) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 365, 31));
    const sessionId = __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 366, 22), (__ARIANA_parentId: string) => { return url.pathname.split('/').pop() }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 366, 50));
    if (__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 367, 8), (__ARIANA_parentId: string) => { return !__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 367, 9), (__ARIANA_parentId: string) => { return sessionId }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 367, 17)) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 367, 17))) {
      return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 368, 13), (__ARIANA_parentId: string) => { return NextResponse.json(
        { message: 'Session ID is required' },
        { status: 400 }
      ) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 371, 6));
    }
    // Parse and validate request body
    const body = await __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 374, 23), (__ARIANA_parentId: string) => { return req.json() }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 374, 32));
    const FeedbackSchema = __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 375, 27), (__ARIANA_parentId: string) => { return z.object({
      rating: __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 376, 14), (__ARIANA_parentId: string) => { return z.number().min(1).max(5) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 376, 37)),
      text: __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 377, 12), (__ARIANA_parentId: string) => { return z.string().max(1000) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 377, 31)),
    }) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 378, 5));
    const parsed = __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 379, 19), (__ARIANA_parentId: string) => { return FeedbackSchema.safeParse(__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 379, 44), (__ARIANA_parentId: string) => { return body }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 379, 47))) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 379, 48));
    if (__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 380, 8), (__ARIANA_parentId: string) => { return !__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 380, 9), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 380, 9), (__ARIANA_parentId: string) => { return parsed }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 380, 14)).success }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 380, 22)) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 380, 22))) {
      return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 381, 13), (__ARIANA_parentId: string) => { return NextResponse.json(
        { message: 'Invalid feedback data', errors: __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 382, 52), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 382, 52), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 382, 52), (__ARIANA_parentId: string) => { return parsed }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 382, 57)).error }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 382, 63)).errors }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 382, 70)) },
        { status: 400 }
      ) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 384, 6));
    }
    // Store feedback (mock: in production, store in DB or send to analytics service)
    // Only store non-sensitive, necessary data
    // For demo, just log it
    __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 389, 4), (__ARIANA_parentId: string) => { return console.log('[Feedback][POST] User feedback submitted:', {
      sessionId,
      user: __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 391, 12), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 391, 12), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 391, 12), (__ARIANA_parentId: string) => { return req }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 391, 14)).user }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 391, 19))?.email }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 391, 26)),
      rating: __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 392, 14), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 392, 14), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 392, 14), (__ARIANA_parentId: string) => { return parsed }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 392, 19)).data }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 392, 24)).rating }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 392, 31)),
      text: __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 393, 12), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 393, 12), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 393, 12), (__ARIANA_parentId: string) => { return parsed }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 393, 17)).data }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 393, 22)).text }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 393, 27)),
    }) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 394, 5));
    // Respond success
    return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 396, 11), (__ARIANA_parentId: string) => { return NextResponse.json({ success: true }, { status: 200 }) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 396, 63));
  } catch (error: unknown) {
    if (__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 398, 8), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 398, 8), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 398, 8), (__ARIANA_parentId: string) => { return error }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 398, 12)) && __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 398, 17), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 398, 17), (__ARIANA_parentId: string) => { return typeof __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 398, 24), (__ARIANA_parentId: string) => { return error }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 398, 28)) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 398, 28)) === "object" }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 398, 41)) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 398, 41)) && __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 398, 46), (__ARIANA_parentId: string) => { return "message" in __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 398, 59), (__ARIANA_parentId: string) => { return error }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 398, 63)) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 398, 63)) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 398, 63))) {
      __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 399, 6), (__ARIANA_parentId: string) => { return console.error('[Feedback][POST] Error submitting feedback:', __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 399, 67), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 399, 67), (__ARIANA_parentId: string) => { return (error as { message: string }) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 399, 96)).message }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 399, 104))) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 399, 105));
    } else {
      __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 401, 6), (__ARIANA_parentId: string) => { return console.error('[Feedback][POST] Error submitting feedback:', __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 401, 67), (__ARIANA_parentId: string) => { return error }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 401, 71))) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 401, 72));
    }
    return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 403, 11), (__ARIANA_parentId: string) => { return NextResponse.json(
      { message: 'Failed to submit feedback. Please try again later.' },
      { status: 500 }
    ) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 406, 4));
  }
};

// Apply rate limiting middleware
const rateLimitedPostHandler = __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 411, 31), (__ARIANA_parentId: string) => { return withRateLimit({ maxRequests: 5, windowMs: __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 411, 73), (__ARIANA_parentId: string) => { return 60 * 1000 }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 411, 81)) })(__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 411, 86), (__ARIANA_parentId: string) => { return postHandler }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 411, 96))) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 411, 97));

// Apply authentication middleware and export
export const POST = __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 414, 20), (__ARIANA_parentId: string) => { return withAuth(__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 414, 29), (__ARIANA_parentId: string) => { return rateLimitedPostHandler }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 414, 50))) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/web/src/app/api/feedback/[sessionId]/route.ts", 414, 51));
