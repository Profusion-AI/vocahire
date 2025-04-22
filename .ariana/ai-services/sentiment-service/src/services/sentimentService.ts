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
import axios from 'axios';
import { JobStatus } from '../../../shared/types/common';
import { 
  SentimentJobRequest, 
  SentimentResult,
  SentimentType,
  Emotion 
} from '../../../shared/types/sentiment';

// In-memory storage for job data (would be a database in production)
interface JobStorage {
  [jobId: string]: {
    data: SentimentResult;
    request: SentimentJobRequest;
  };
}

export class SentimentService {
  private jobs: JobStorage = {};

  /**
   * Create a new sentiment analysis job and initialize it in storage
   */
  public async createJob(jobId: string, jobRequest: SentimentJobRequest): Promise<void> {
    // Initialize the job with empty results and queued status
    this.jobs[jobId] = {
      data: {
        job_id: __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/ai-services/sentiment-service/src/services/sentimentService.ts", 27, 16), (__ARIANA_parentId: string) => { return jobId }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/ai-services/sentiment-service/src/services/sentimentService.ts", 27, 20)),
        status: 'queued',
        sentiment: 'neutral', // Default sentiment
        confidence: 0,
        emotions: []
      },
      request: __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/ai-services/sentiment-service/src/services/sentimentService.ts", 33, 15), (__ARIANA_parentId: string) => { return jobRequest }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/ai-services/sentiment-service/src/services/sentimentService.ts", 33, 24))
    };
  }

  /**
   * Process a sentiment analysis job asynchronously
   * This is a mock implementation that would connect to an AI provider in production
   */
  public async processJob(jobId: string, jobRequest: SentimentJobRequest): Promise<void> {
    try {
      // Update status to processing
      if (__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/ai-services/sentiment-service/src/services/sentimentService.ts", 44, 10), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/ai-services/sentiment-service/src/services/sentimentService.ts", 44, 10), (__ARIANA_parentId: string) => { return this.jobs }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/ai-services/sentiment-service/src/services/sentimentService.ts", 44, 18))[__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/ai-services/sentiment-service/src/services/sentimentService.ts", 44, 20), (__ARIANA_parentId: string) => { return jobId }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/ai-services/sentiment-service/src/services/sentimentService.ts", 44, 24))] }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/ai-services/sentiment-service/src/services/sentimentService.ts", 44, 25))) {
        this.jobs[jobId].data.status = 'processing';
      } else {
        throw __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/ai-services/sentiment-service/src/services/sentimentService.ts", 47, 14), (__ARIANA_parentId: string) => { return new Error(`Job ${jobId} not found`) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/ai-services/sentiment-service/src/services/sentimentService.ts", 47, 48));
      }

      // Simulate processing time
      await __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/ai-services/sentiment-service/src/services/sentimentService.ts", 51, 12), (__ARIANA_parentId: string) => { return new Promise(resolve => {       const __ARIANA_parentId = __ARIANA_tracer.generateOrphanId(); return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/ai-services/sentiment-service/src/services/sentimentService.ts", 51, 35), (__ARIANA_parentId: string) => { return setTimeout(__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/ai-services/sentiment-service/src/services/sentimentService.ts", 51, 46), (__ARIANA_parentId: string) => { return resolve }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/ai-services/sentiment-service/src/services/sentimentService.ts", 51, 52)), 2000) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/ai-services/sentiment-service/src/services/sentimentService.ts", 51, 59)) }) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/ai-services/sentiment-service/src/services/sentimentService.ts", 51, 60));

      // Mock sentiment analysis results based on transcript content
      const transcript = __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/ai-services/sentiment-service/src/services/sentimentService.ts", 54, 25), (__ARIANA_parentId: string) => { return jobRequest.transcript.toLowerCase() }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/ai-services/sentiment-service/src/services/sentimentService.ts", 54, 59));
      
      // Simple keyword-based sentiment analysis (mock)
      let sentiment: SentimentType = 'neutral';
      let confidence = 0.7;
      
      if (__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/ai-services/sentiment-service/src/services/sentimentService.ts", 60, 10), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/ai-services/sentiment-service/src/services/sentimentService.ts", 60, 10), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/ai-services/sentiment-service/src/services/sentimentService.ts", 60, 10), (__ARIANA_parentId: string) => { return transcript.includes('happy') }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/ai-services/sentiment-service/src/services/sentimentService.ts", 60, 37)) || 
          __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/ai-services/sentiment-service/src/services/sentimentService.ts", 61, 10), (__ARIANA_parentId: string) => { return transcript.includes('excited') }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/ai-services/sentiment-service/src/services/sentimentService.ts", 61, 39)) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/ai-services/sentiment-service/src/services/sentimentService.ts", 61, 39)) || 
          __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/ai-services/sentiment-service/src/services/sentimentService.ts", 62, 10), (__ARIANA_parentId: string) => { return transcript.includes('great') }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/ai-services/sentiment-service/src/services/sentimentService.ts", 62, 37)) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/ai-services/sentiment-service/src/services/sentimentService.ts", 62, 37))) {
        sentiment = 'positive';
        confidence = 0.85;
      } else if (__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/ai-services/sentiment-service/src/services/sentimentService.ts", 65, 17), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/ai-services/sentiment-service/src/services/sentimentService.ts", 65, 17), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/ai-services/sentiment-service/src/services/sentimentService.ts", 65, 17), (__ARIANA_parentId: string) => { return transcript.includes('sad') }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/ai-services/sentiment-service/src/services/sentimentService.ts", 65, 42)) || 
                __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/ai-services/sentiment-service/src/services/sentimentService.ts", 66, 16), (__ARIANA_parentId: string) => { return transcript.includes('disappointed') }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/ai-services/sentiment-service/src/services/sentimentService.ts", 66, 50)) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/ai-services/sentiment-service/src/services/sentimentService.ts", 66, 50)) || 
                __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/ai-services/sentiment-service/src/services/sentimentService.ts", 67, 16), (__ARIANA_parentId: string) => { return transcript.includes('problem') }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/ai-services/sentiment-service/src/services/sentimentService.ts", 67, 45)) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/ai-services/sentiment-service/src/services/sentimentService.ts", 67, 45))) {
        sentiment = 'negative';
        confidence = 0.75;
      } else if (__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/ai-services/sentiment-service/src/services/sentimentService.ts", 70, 17), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/ai-services/sentiment-service/src/services/sentimentService.ts", 70, 17), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/ai-services/sentiment-service/src/services/sentimentService.ts", 70, 17), (__ARIANA_parentId: string) => { return transcript.includes('however') }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/ai-services/sentiment-service/src/services/sentimentService.ts", 70, 46)) || 
                __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/ai-services/sentiment-service/src/services/sentimentService.ts", 71, 16), (__ARIANA_parentId: string) => { return transcript.includes('but') }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/ai-services/sentiment-service/src/services/sentimentService.ts", 71, 41)) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/ai-services/sentiment-service/src/services/sentimentService.ts", 71, 41)) || 
                __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/ai-services/sentiment-service/src/services/sentimentService.ts", 72, 16), (__ARIANA_parentId: string) => { return transcript.includes('although') }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/ai-services/sentiment-service/src/services/sentimentService.ts", 72, 46)) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/ai-services/sentiment-service/src/services/sentimentService.ts", 72, 46))) {
        sentiment = 'mixed';
        confidence = 0.65;
      }
      
      // Mock emotions analysis
      const emotions: Emotion[] = [];
      
      if (__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/ai-services/sentiment-service/src/services/sentimentService.ts", 80, 10), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/ai-services/sentiment-service/src/services/sentimentService.ts", 80, 10), (__ARIANA_parentId: string) => { return transcript.includes('excited') }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/ai-services/sentiment-service/src/services/sentimentService.ts", 80, 39)) || __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/ai-services/sentiment-service/src/services/sentimentService.ts", 80, 44), (__ARIANA_parentId: string) => { return transcript.includes('happy') }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/ai-services/sentiment-service/src/services/sentimentService.ts", 80, 71)) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/ai-services/sentiment-service/src/services/sentimentService.ts", 80, 71))) {
        __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/ai-services/sentiment-service/src/services/sentimentService.ts", 81, 8), (__ARIANA_parentId: string) => { return emotions.push({ label: 'happy', score: 0.8 }) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/ai-services/sentiment-service/src/services/sentimentService.ts", 81, 52));
      }
      
      if (__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/ai-services/sentiment-service/src/services/sentimentService.ts", 84, 10), (__ARIANA_parentId: string) => { return transcript.includes('nervous') }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/ai-services/sentiment-service/src/services/sentimentService.ts", 84, 39))) {
        __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/ai-services/sentiment-service/src/services/sentimentService.ts", 85, 8), (__ARIANA_parentId: string) => { return emotions.push({ label: 'nervous', score: 0.7 }) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/ai-services/sentiment-service/src/services/sentimentService.ts", 85, 54));
      }
      
      if (__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/ai-services/sentiment-service/src/services/sentimentService.ts", 88, 10), (__ARIANA_parentId: string) => { return transcript.includes('confident') }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/ai-services/sentiment-service/src/services/sentimentService.ts", 88, 41))) {
        __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/ai-services/sentiment-service/src/services/sentimentService.ts", 89, 8), (__ARIANA_parentId: string) => { return emotions.push({ label: 'confident', score: 0.9 }) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/ai-services/sentiment-service/src/services/sentimentService.ts", 89, 56));
      }
      
      if (__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/ai-services/sentiment-service/src/services/sentimentService.ts", 92, 10), (__ARIANA_parentId: string) => { return transcript.includes('confused') }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/ai-services/sentiment-service/src/services/sentimentService.ts", 92, 40))) {
        __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/ai-services/sentiment-service/src/services/sentimentService.ts", 93, 8), (__ARIANA_parentId: string) => { return emotions.push({ label: 'confused', score: 0.6 }) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/ai-services/sentiment-service/src/services/sentimentService.ts", 93, 55));
      }
      
      // If no emotions were detected, add some defaults based on sentiment
      if (__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/ai-services/sentiment-service/src/services/sentimentService.ts", 97, 10), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/ai-services/sentiment-service/src/services/sentimentService.ts", 97, 10), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/ai-services/sentiment-service/src/services/sentimentService.ts", 97, 10), (__ARIANA_parentId: string) => { return emotions }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/ai-services/sentiment-service/src/services/sentimentService.ts", 97, 17)).length }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/ai-services/sentiment-service/src/services/sentimentService.ts", 97, 24)) === 0 }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/ai-services/sentiment-service/src/services/sentimentService.ts", 97, 30))) {
        if (__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/ai-services/sentiment-service/src/services/sentimentService.ts", 98, 12), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/ai-services/sentiment-service/src/services/sentimentService.ts", 98, 12), (__ARIANA_parentId: string) => { return sentiment }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/ai-services/sentiment-service/src/services/sentimentService.ts", 98, 20)) === 'positive' }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/ai-services/sentiment-service/src/services/sentimentService.ts", 98, 35))) {
          __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/ai-services/sentiment-service/src/services/sentimentService.ts", 99, 10), (__ARIANA_parentId: string) => { return emotions.push({ label: 'satisfied', score: 0.6 }) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/ai-services/sentiment-service/src/services/sentimentService.ts", 99, 58));
        } else if (__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/ai-services/sentiment-service/src/services/sentimentService.ts", 100, 19), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/ai-services/sentiment-service/src/services/sentimentService.ts", 100, 19), (__ARIANA_parentId: string) => { return sentiment }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/ai-services/sentiment-service/src/services/sentimentService.ts", 100, 27)) === 'negative' }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/ai-services/sentiment-service/src/services/sentimentService.ts", 100, 42))) {
          __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/ai-services/sentiment-service/src/services/sentimentService.ts", 101, 10), (__ARIANA_parentId: string) => { return emotions.push({ label: 'disappointed', score: 0.6 }) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/ai-services/sentiment-service/src/services/sentimentService.ts", 101, 61));
        } else {
          __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/ai-services/sentiment-service/src/services/sentimentService.ts", 103, 10), (__ARIANA_parentId: string) => { return emotions.push({ label: 'neutral', score: 0.8 }) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/ai-services/sentiment-service/src/services/sentimentService.ts", 103, 56));
        }
      }

      // Update job with mock results
      this.jobs[jobId].data = {
        job_id: __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/ai-services/sentiment-service/src/services/sentimentService.ts", 109, 16), (__ARIANA_parentId: string) => { return jobId }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/ai-services/sentiment-service/src/services/sentimentService.ts", 109, 20)),
        status: 'completed',
        sentiment,
        confidence,
        emotions
      };

      // If a callback URL was provided, send the results
      if (__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/ai-services/sentiment-service/src/services/sentimentService.ts", 117, 10), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/ai-services/sentiment-service/src/services/sentimentService.ts", 117, 10), (__ARIANA_parentId: string) => { return jobRequest }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/ai-services/sentiment-service/src/services/sentimentService.ts", 117, 19)).callback_url }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/ai-services/sentiment-service/src/services/sentimentService.ts", 117, 32))) {
        try {
          await __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/ai-services/sentiment-service/src/services/sentimentService.ts", 119, 16), (__ARIANA_parentId: string) => { return this.sendCallback(__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/ai-services/sentiment-service/src/services/sentimentService.ts", 119, 34), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/ai-services/sentiment-service/src/services/sentimentService.ts", 119, 34), (__ARIANA_parentId: string) => { return jobRequest }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/ai-services/sentiment-service/src/services/sentimentService.ts", 119, 43)).callback_url }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/ai-services/sentiment-service/src/services/sentimentService.ts", 119, 56)), __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/ai-services/sentiment-service/src/services/sentimentService.ts", 119, 59), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/ai-services/sentiment-service/src/services/sentimentService.ts", 119, 59), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/ai-services/sentiment-service/src/services/sentimentService.ts", 119, 59), (__ARIANA_parentId: string) => { return this.jobs }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/ai-services/sentiment-service/src/services/sentimentService.ts", 119, 67))[__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/ai-services/sentiment-service/src/services/sentimentService.ts", 119, 69), (__ARIANA_parentId: string) => { return jobId }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/ai-services/sentiment-service/src/services/sentimentService.ts", 119, 73))] }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/ai-services/sentiment-service/src/services/sentimentService.ts", 119, 74)).data }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/ai-services/sentiment-service/src/services/sentimentService.ts", 119, 79))) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/ai-services/sentiment-service/src/services/sentimentService.ts", 119, 80));
        } catch (callbackError) {
          __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/ai-services/sentiment-service/src/services/sentimentService.ts", 121, 10), (__ARIANA_parentId: string) => { return console.error(`Error sending callback for job ${jobId}:`, __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/ai-services/sentiment-service/src/services/sentimentService.ts", 121, 68), (__ARIANA_parentId: string) => { return callbackError }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/ai-services/sentiment-service/src/services/sentimentService.ts", 121, 80))) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/ai-services/sentiment-service/src/services/sentimentService.ts", 121, 81));
          // Note: We don't fail the job if the callback fails
        }
      }
    } catch (error) {
      // Update job status to failed
      if (__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/ai-services/sentiment-service/src/services/sentimentService.ts", 127, 10), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/ai-services/sentiment-service/src/services/sentimentService.ts", 127, 10), (__ARIANA_parentId: string) => { return this.jobs }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/ai-services/sentiment-service/src/services/sentimentService.ts", 127, 18))[__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/ai-services/sentiment-service/src/services/sentimentService.ts", 127, 20), (__ARIANA_parentId: string) => { return jobId }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/ai-services/sentiment-service/src/services/sentimentService.ts", 127, 24))] }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/ai-services/sentiment-service/src/services/sentimentService.ts", 127, 25))) {
        this.jobs[jobId].data.status = 'failed';
      }
      throw __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/ai-services/sentiment-service/src/services/sentimentService.ts", 130, 12), (__ARIANA_parentId: string) => { return error }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/ai-services/sentiment-service/src/services/sentimentService.ts", 130, 16));
    }
  }

  /**
   * Get a sentiment analysis job's status and results
   */
  public async getJob(jobId: string): Promise<SentimentResult | null> {
    return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/ai-services/sentiment-service/src/services/sentimentService.ts", 138, 11), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/ai-services/sentiment-service/src/services/sentimentService.ts", 138, 11), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/ai-services/sentiment-service/src/services/sentimentService.ts", 138, 11), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/ai-services/sentiment-service/src/services/sentimentService.ts", 138, 11), (__ARIANA_parentId: string) => { return this.jobs }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/ai-services/sentiment-service/src/services/sentimentService.ts", 138, 19))[__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/ai-services/sentiment-service/src/services/sentimentService.ts", 138, 21), (__ARIANA_parentId: string) => { return jobId }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/ai-services/sentiment-service/src/services/sentimentService.ts", 138, 25))] }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/ai-services/sentiment-service/src/services/sentimentService.ts", 138, 26))?.data }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/ai-services/sentiment-service/src/services/sentimentService.ts", 138, 32)) || null }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/ai-services/sentiment-service/src/services/sentimentService.ts", 138, 40));
  }

  /**
   * Cancel a sentiment analysis job if it's still in queue or processing
   */
  public async cancelJob(jobId: string): Promise<boolean> {
    const job = __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/ai-services/sentiment-service/src/services/sentimentService.ts", 145, 16), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/ai-services/sentiment-service/src/services/sentimentService.ts", 145, 16), (__ARIANA_parentId: string) => { return this.jobs }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/ai-services/sentiment-service/src/services/sentimentService.ts", 145, 24))[__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/ai-services/sentiment-service/src/services/sentimentService.ts", 145, 26), (__ARIANA_parentId: string) => { return jobId }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/ai-services/sentiment-service/src/services/sentimentService.ts", 145, 30))] }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/ai-services/sentiment-service/src/services/sentimentService.ts", 145, 31));
    
    if (__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/ai-services/sentiment-service/src/services/sentimentService.ts", 147, 8), (__ARIANA_parentId: string) => { return !__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/ai-services/sentiment-service/src/services/sentimentService.ts", 147, 9), (__ARIANA_parentId: string) => { return job }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/ai-services/sentiment-service/src/services/sentimentService.ts", 147, 11)) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/ai-services/sentiment-service/src/services/sentimentService.ts", 147, 11))) {
      return false;
    }

    // Can only cancel if job is queued or processing
    if (__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/ai-services/sentiment-service/src/services/sentimentService.ts", 152, 8), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/ai-services/sentiment-service/src/services/sentimentService.ts", 152, 8), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/ai-services/sentiment-service/src/services/sentimentService.ts", 152, 8), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/ai-services/sentiment-service/src/services/sentimentService.ts", 152, 8), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/ai-services/sentiment-service/src/services/sentimentService.ts", 152, 8), (__ARIANA_parentId: string) => { return job }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/ai-services/sentiment-service/src/services/sentimentService.ts", 152, 10)).data }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/ai-services/sentiment-service/src/services/sentimentService.ts", 152, 15)).status }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/ai-services/sentiment-service/src/services/sentimentService.ts", 152, 22)) === 'queued' }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/ai-services/sentiment-service/src/services/sentimentService.ts", 152, 35)) || __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/ai-services/sentiment-service/src/services/sentimentService.ts", 152, 40), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/ai-services/sentiment-service/src/services/sentimentService.ts", 152, 40), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/ai-services/sentiment-service/src/services/sentimentService.ts", 152, 40), (__ARIANA_parentId: string) => { return __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/ai-services/sentiment-service/src/services/sentimentService.ts", 152, 40), (__ARIANA_parentId: string) => { return job }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/ai-services/sentiment-service/src/services/sentimentService.ts", 152, 42)).data }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/ai-services/sentiment-service/src/services/sentimentService.ts", 152, 47)).status }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/ai-services/sentiment-service/src/services/sentimentService.ts", 152, 54)) === 'processing' }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/ai-services/sentiment-service/src/services/sentimentService.ts", 152, 71)) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/ai-services/sentiment-service/src/services/sentimentService.ts", 152, 71))) {
      job.data.status = 'cancelled';
      return true;
    }

    return false;
  }

  /**
   * Send results to the callback URL provided in the job request
   */
  private async sendCallback(url: string, data: SentimentResult): Promise<void> {
    await __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/ai-services/sentiment-service/src/services/sentimentService.ts", 164, 10), (__ARIANA_parentId: string) => { return axios.post(__ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/ai-services/sentiment-service/src/services/sentimentService.ts", 164, 21), (__ARIANA_parentId: string) => { return url }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/ai-services/sentiment-service/src/services/sentimentService.ts", 164, 23)), __ARIANA_tracer.withTracing(__ARIANA_parentId, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/ai-services/sentiment-service/src/services/sentimentService.ts", 164, 26), (__ARIANA_parentId: string) => { return data }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/ai-services/sentiment-service/src/services/sentimentService.ts", 164, 29)), {
      headers: {
        'Content-Type': 'application/json'
      }
    }) }, __ARIANA_pos("/Users/kylegreenwell/Documents/DevMaster/macOS/VocaHire/vocahire-coach/ai-services/sentiment-service/src/services/sentimentService.ts", 168, 5));
  }
}