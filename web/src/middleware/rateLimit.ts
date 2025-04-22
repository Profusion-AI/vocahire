import { NextRequest, NextResponse } from 'next/server';

/**
 * Simple in-memory store for rate limiting
 * In production, use Redis or another distributed cache
 */
interface RateLimitStore {
  [key: string]: {
    count: number;
    resetTime: number;
  };
}

const rateLimitStore: RateLimitStore = {};

/**
 * Rate limit options
 */
export interface RateLimitOptions {
  windowMs: number;  // Time window in milliseconds
  maxRequests: number;  // Maximum requests allowed in the window
  message?: string;  // Custom message when rate limit is exceeded
  statusCode?: number;  // Status code to return when rate limit is exceeded
  keyGenerator?: (req: NextRequest) => string;  // Function to generate a unique key for the request
}

/**
 * Default rate limit options
 */
const defaultOptions: RateLimitOptions = {
  windowMs: 60 * 1000,  // 1 minute
  maxRequests: 60,  // 60 requests per minute
  message: 'Too many requests, please try again later',
  statusCode: 429,
  keyGenerator: (req: NextRequest) => {
    // Default key generator uses IP address
    // In production, use X-Forwarded-For or similar headers
    const forwardedFor = req.headers.get('x-forwarded-for');
    const ip = forwardedFor ? forwardedFor.split(',')[0].trim() : 'unknown';
    return ip;
  }
};

/**
 * Middleware to implement rate limiting
 * @param options Rate limit options
 * @returns Middleware function for rate limiting
 */
export function rateLimit(customOptions: Partial<RateLimitOptions> = {}) {
  const options = { ...defaultOptions, ...customOptions };

  return async function rateLimitMiddleware(
    req: NextRequest,
    next: () => Promise<NextResponse>
  ): Promise<NextResponse> {
    try {
      // Generate a unique key for this request
      const key = options.keyGenerator!(req);
      const now = Date.now();
      
      // Check if we have a record for this key
      if (!rateLimitStore[key] || rateLimitStore[key].resetTime < now) {
        // First request or window expired, create new record
        rateLimitStore[key] = {
          count: 1,
          resetTime: now + options.windowMs
        };
      } else {
        // Increment request count
        rateLimitStore[key].count += 1;
      }
      
      // Check if rate limit is exceeded
      if (rateLimitStore[key].count > options.maxRequests) {
        // Calculate when the rate limit resets
        const resetTimeSeconds = Math.ceil((rateLimitStore[key].resetTime - now) / 1000);
        
        // Set rate limit headers
        const headers = new Headers();
        headers.set('X-RateLimit-Limit', options.maxRequests.toString());
        headers.set('X-RateLimit-Remaining', '0');
        headers.set('X-RateLimit-Reset', resetTimeSeconds.toString());
        headers.set('Retry-After', resetTimeSeconds.toString());
        
        // Return rate limit exceeded response
        return NextResponse.json(
          { message: options.message },
          { 
            status: options.statusCode,
            headers
          }
        );
      }
      
      // Set rate limit headers on success response
      const remainingRequests = Math.max(0, options.maxRequests - rateLimitStore[key].count);
      const resetTimeSeconds = Math.ceil((rateLimitStore[key].resetTime - now) / 1000);
      
      // Continue to the next middleware/handler
      const response = await next();
      
      // Add rate limit headers to the response
      response.headers.set('X-RateLimit-Limit', options.maxRequests.toString());
      response.headers.set('X-RateLimit-Remaining', remainingRequests.toString());
      response.headers.set('X-RateLimit-Reset', resetTimeSeconds.toString());
      
      return response;
<<<<<<< HEAD
    } catch (error: any) {
      console.error('Rate limiting error:', error.message);
=======
    } catch (error) {
      console.error('Rate limiting error:', (error as Error).message);
>>>>>>> 89fe35bd9ec62ed9401cb176a2f5c6874488bfcf
      
      // In case of an error, allow the request to proceed
      return next();
    }
  };
}

/**
 * Factory function to create rate limiters with different configurations
 * @param name Name of the rate limiter for identification
 * @param options Rate limit options
 * @returns Rate limiter middleware
 */
export function createRateLimiter(name: string, options: Partial<RateLimitOptions> = {}) {
  // Create a namespaced key generator to separate different limiters
  const keyGenerator = options.keyGenerator || defaultOptions.keyGenerator;
  
  const namespacedOptions = {
    ...options,
    keyGenerator: (req: NextRequest) => {
      const baseKey = keyGenerator!(req);
      return `${name}:${baseKey}`;
    }
  };
  
  return rateLimit(namespacedOptions);
}

/**
 * Higher-order function to add rate limiting to a route handler
 * @param options Rate limit options
 * @returns A handler wrapper that applies rate limiting
 */
export function withRateLimit(options: Partial<RateLimitOptions> = {}) {
  const rateLimiter = rateLimit(options);
  
<<<<<<< HEAD
  return function(handler: (req: NextRequest, ...args: any[]) => Promise<NextResponse>) {
    return async function(req: NextRequest, ...args: any[]): Promise<NextResponse> {
=======
  return function(handler: (req: NextRequest, ...args: unknown[]) => Promise<NextResponse>) {
    return async function(req: NextRequest, ...args: unknown[]): Promise<NextResponse> {
>>>>>>> 89fe35bd9ec62ed9401cb176a2f5c6874488bfcf
      return rateLimiter(req, async () => {
        return handler(req, ...args);
      });
    };
  };
}

/**
 * Predefined rate limiters for common scenarios
 */
export const RateLimiters = {
  // Default rate limiter: 60 requests per minute
  default: rateLimit(),
  
  // Strict rate limiter: 30 requests per minute
  strict: rateLimit({
    maxRequests: 30,
    windowMs: 60 * 1000
  }),
  
  // API rate limiter: 120 requests per minute
  api: rateLimit({
    maxRequests: 120,
    windowMs: 60 * 1000
  }),
  
  // Auth rate limiter: 10 requests per minute (for login/signup)
  auth: rateLimit({
    maxRequests: 10,
    windowMs: 60 * 1000,
    message: 'Too many authentication attempts, please try again later'
  })
};