// Export all middleware utility components
export * from './auth';
export * from './authorization';
export * from './validation';
export * from './rateLimit';

/**
 * API Security Middleware & Utilities Guide
 * 
 * This module provides reusable security middleware and utilities for consistent protection
 * across all API routes in the VocaHire application.
 * 
 * Overview of available components:
 * 
 * 1. Authentication Middleware (auth.ts)
 *    - validateAuthentication: Checks if a request has a valid session
 *    - withAuth: HOF to add authentication checks to route handlers
 * 
 * 2. Authorization Utilities (authorization.ts)
 *    - checkResourceOwnership: Verifies a user can access a specific resource
 *    - authorizeResourceAccess: Middleware for checking resource access permissions
 *    - withResourceOwnership: HOF for adding resource ownership checks
 *    - createResourceGetter: Helper to simplify resource fetching logic
 * 
 * 3. Validation Middleware (validation.ts)
 *    - validateRequest: Validates request data against a Zod schema
 *    - withValidation: HOF to add validation to route handlers
 *    - withAuthValidation: HOF to add validation to authenticated routes
 *    - ValidationSchemas: Common schemas for reuse across API routes
 * 
 * 4. Rate Limiting (rateLimit.ts)
 *    - rateLimit: Creates a rate limiting middleware
 *    - createRateLimiter: Factory function for rate limiters
 *    - withRateLimit: HOF to add rate limiting to route handlers
 *    - RateLimiters: Predefined rate limiters for common scenarios
 * 
 * USAGE EXAMPLES:
 * 
 * Basic authenticated endpoint:
 * ```
 * import { withAuth } from '@/middlewareUtils';
 * 
 * export const GET = withAuth(async (req) => {
 *   // User is guaranteed to be authenticated
 *   // Access user information with req.user
 *   return NextResponse.json({ message: `Hello, ${req.user.email}` });
 * });
 * ```
 * 
 * Endpoint with validation:
 * ```
 * import { withAuth, withAuthValidation, ValidationSchemas } from '@/middlewareUtils';
 * import { z } from 'zod';
 * 
 * const schema = z.object({
 *   name: z.string().min(3).max(50),
 *   age: z.number().int().positive()
 * });
 * 
 * export const POST = withAuth(
 *   withAuthValidation(schema)(async (req, data) => {
 *     // data is guaranteed to match the schema
 *     return NextResponse.json({ success: true, data });
 *   })
 * );
 * ```
 * 
 * Resource ownership check:
 * ```
 * import { 
 *   withAuth, 
 *   withResourceOwnership, 
 *   createResourceGetter, 
 *   OwnershipLevel 
 * } from '@/middlewareUtils';
 * import { getFileById } from '@/utils/db';
 * 
 * // Create a resource getter for files
 * const getFileResource = createResourceGetter(getFileById, 'fileId');
 * 
 * export const GET = withAuth(
 *   withResourceOwnership(getFileResource, OwnershipLevel.OWN)(
 *     async (req, { params }) => {
 *       // User is authenticated and owns the resource
 *       const file = await getFileById(params.fileId, req.user.email);
 *       return NextResponse.json(file);
 *     }
 *   )
 * );
 * ```
 * 
 * Rate limiting:
 * ```
 * import { withAuth, withRateLimit } from '@/middlewareUtils';
 * 
 * export const POST = withAuth(
 *   withRateLimit({ maxRequests: 10, windowMs: 60 * 1000 })(
 *     async (req) => {
 *       // This endpoint is limited to 10 requests per minute per user
 *       return NextResponse.json({ success: true });
 *     }
 *   )
 * );
 * ```
 * 
 * Combining multiple middleware:
 * ```
 * import { 
 *   withAuth, 
 *   withAuthValidation, 
 *   withRateLimit, 
 *   ValidationSchemas 
 * } from '@/middlewareUtils';
 * 
 * // Apply middleware in sequence (inside to outside)
 * export const POST = withAuth(
 *   withRateLimit({ maxRequests: 5, windowMs: 60 * 1000 })(
 *     withAuthValidation(ValidationSchemas.fileMetadata)(
 *       async (req, data) => {
 *         // Request is authenticated, rate limited, and validated
 *         return NextResponse.json({ success: true, data });
 *       }
 *     )
 *   )
 * );
 * ```
 * 
 * For WebSocket connections, use the authorization utilities to validate
 * tokens and check permissions during connection setup.
 */
