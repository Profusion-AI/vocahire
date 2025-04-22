# VocaHire API Security Implementation

This document provides an overview of the security measures implemented for the VocaHire application's API endpoints.

## Security Components

The VocaHire API security framework consists of the following components:

### 1. Authentication (`middleware/auth.ts`)

NextAuth.js is used for session-based authentication across all API routes. Every authenticated route is wrapped with the `withAuth` higher-order function, which:

- Verifies the existence and validity of the user's session
- Extracts user information and adds it to the request object
- Returns appropriate error responses for unauthenticated requests

### 2. Authorization (`middleware/authorization.ts`)

Resource-based authorization ensures users can only access resources they own or have permission to access:

- Different ownership levels (OWN, SHARED, ANY) for flexible access control
- Resource ownership verification through the `withResourceOwnership` higher-order function
- Utility functions for creating resource getters to simplify implementation

### 3. Input Validation (`middleware/validation.ts`)

All user input is validated using Zod schemas:

- Strict schema validation for request bodies, query parameters, and URL parameters
- Standardized error responses for validation failures
- Pre-defined schemas for common data structures (file metadata, user profiles, etc.)
- Higher-order functions for adding validation to route handlers

### 4. Rate Limiting (`middleware/rateLimit.ts`)

Protection against abuse through configurable rate limiting:

- Per-IP rate limiting with customizable windows and request limits
- Standard rate limit headers in responses
- Predefined rate limiter configurations for different endpoint types
- In-memory store (with recommendations for Redis in production)

### 5. Security Headers (`middleware.ts`)

Global Next.js middleware applies security headers to all responses:

- Content Security Policy
- Strict Transport Security
- X-Content-Type-Options
- Referrer-Policy
- X-Frame-Options
- Permissions Policy

### 6. CORS Configuration (`middleware.ts`)

CORS headers are applied to API responses:

- Configurable allowed origins
- Appropriate methods and headers
- Preflight request handling

## Implementation Approach

The security implementation follows a higher-order function pattern, allowing for:

1. **Composable middleware chains** - Multiple security measures can be combined in a readable way
2. **Consistent error handling** - Standardized error responses for different security issues
3. **Type safety** - TypeScript integration throughout the security middleware
4. **Separation of concerns** - Each security aspect is handled by dedicated components

Example of a fully secured route:

```typescript
export const POST = withAuth(
  withRateLimit({ maxRequests: 10, windowMs: 60 * 1000 })(
    withAuthValidation(ValidationSchemas.fileMetadata)(
      withResourceOwnership(getResourceFunction, OwnershipLevel.OWN)(
        async (req: AuthenticatedRequest, data) => {
          // Route handler implementation
        }
      )
    )
  )
);
```

## Security Verification

A security checker utility is provided to ensure consistent application of security measures:

```bash
npm run security:check
```

This tool analyzes all API routes and identifies any missing security components.

## WebSocket Security

The streaming server implements:

- JWT-based authentication
- Message validation 
- Rate limiting for connections and operations
- Session-based authorization

## Future Enhancements

Planned security improvements:

1. Redis-based distributed rate limiting
2. Enhanced CSRF protection
3. Role-based access control
4. Audit logging
5. Automated security scanning integration

## References

- [Next.js Middleware Documentation](https://nextjs.org/docs/advanced-features/middleware)
- [NextAuth.js Documentation](https://next-auth.js.org/)
- [Zod Documentation](https://zod.dev/)
- [OWASP API Security Top 10](https://owasp.org/www-project-api-security/)