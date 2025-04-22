# VocaHire API Security Practices Guide

This document outlines the security best practices to follow when developing API routes for the VocaHire application.

## General Security Guidelines

1. **Always authenticate API routes** unless they are explicitly meant to be public
2. **Validate all input** using Zod schemas before processing
3. **Apply rate limiting** to prevent abuse and DoS attacks
4. **Implement resource ownership checks** for data modification endpoints
5. **Use appropriate HTTP status codes** for different types of errors
6. **Handle errors gracefully** without exposing sensitive information

## Security Middleware Implementation

### Authentication

Always use the `withAuth` middleware for routes requiring authentication:

```typescript
import { withAuth, AuthenticatedRequest } from '@/middleware';

export const GET = withAuth(async (req: AuthenticatedRequest) => {
  // Access authenticated user information
  const userId = req.user.email;
  
  // Route implementation
});
```

### Input Validation

Use Zod schemas with the validation middleware:

```typescript
import { withAuth, withAuthValidation } from '@/middleware';
import { z } from 'zod';

// Define a schema for request validation
const schema = z.object({
  title: z.string().min(3).max(100),
  tags: z.array(z.string()).optional(),
  isPublic: z.boolean().default(false)
});

export const POST = withAuth(
  withAuthValidation(schema)(async (req, data) => {
    // data is typed and validated according to the schema
    // No need for additional validation or type checking
  })
);
```

For URL parameters or query strings:

```typescript
const schema = z.object({ fileId: z.string().uuid() });

export const GET = withAuth(
  withAuthValidation(schema, { source: 'params' })(
    async (req, { fileId }) => {
      // fileId is guaranteed to be a valid UUID
    }
  )
);
```

### Rate Limiting

Add rate limiting to prevent abuse:

```typescript
import { withAuth, withRateLimit } from '@/middleware';

// 30 requests per minute per user/IP
export const GET = withAuth(
  withRateLimit({ maxRequests: 30, windowMs: 60 * 1000 })(
    async (req) => {
      // Route implementation
    }
  )
);
```

For sensitive operations like authentication, use stricter limits:

```typescript
// 5 requests per minute for login attempts
export const POST = withRateLimit({ maxRequests: 5, windowMs: 60 * 1000 })(
  async (req) => {
    // Login implementation
  }
);
```

### Resource Authorization

Verify resource ownership:

```typescript
import { 
  withAuth, 
  withResourceOwnership, 
  createResourceGetter, 
  OwnershipLevel 
} from '@/middleware';
import { getFileById } from '@/utils/db';

// Create a resource getter function
const getFileResource = createResourceGetter(getFileById, 'fileId');

export const GET = withAuth(
  withResourceOwnership(getFileResource, OwnershipLevel.OWN)(
    async (req, { params }) => {
      // User is guaranteed to be the owner of the file
      // Safe to proceed with data retrieval or modification
    }
  )
);
```

For shared resources:

```typescript
export const GET = withAuth(
  withResourceOwnership(getFileResource, OwnershipLevel.SHARED)(
    async (req, { params }) => {
      // User either owns the resource or has it shared with them
    }
  )
);
```

## Combining Multiple Security Middleware

Security middleware can be composed, with execution proceeding from the innermost to the outermost function:

```typescript
export const POST = withAuth(
  withRateLimit({ maxRequests: 10, windowMs: 60 * 1000 })(
    withAuthValidation(schema)(
      withResourceOwnership(getFileResource, OwnershipLevel.OWN)(
        async (req, data) => {
          // Request is:
          // 1. Authenticated
          // 2. Rate limited
          // 3. Validated
          // 4. Authorized for resource access
        }
      )
    )
  )
);
```

## Error Handling

Let the middleware handle common security errors:

- Authentication failures (401 Unauthorized)
- Authorization failures (403 Forbidden)
- Validation failures (400 Bad Request)
- Rate limiting (429 Too Many Requests)

For application-specific errors:

```typescript
try {
  // Operation that might fail
} catch (error: any) {
  console.error('Operation failed:', error.message);
  
  // Return a user-friendly error without exposing internals
  return NextResponse.json(
    { message: 'Failed to complete operation. Please try again later.' },
    { status: 500 }
  );
}
```

## File Upload Security

For S3 presigned URLs:

- Always verify the user is authenticated
- Validate file metadata (size, type, name) before generating URLs
- Set appropriate content type restrictions
- Use short expiration times (10-15 minutes max)
- Verify ownership when storing file metadata

```typescript
export const POST = withAuth(
  withRateLimit({ maxRequests: 10, windowMs: 60 * 1000 })(
    withAuthValidation(ValidationSchemas.fileUpload)(
      async (req, data) => {
        // Generate presigned URL with validated parameters
        const presignedUrl = await generatePresignedUrl({
          contentType: data.contentType,
          key: `${req.user.email}/${uuid()}`,
          expiresIn: 900 // 15 minutes
        });
        
        return NextResponse.json({ url: presignedUrl });
      }
    )
  )
);
```

## WebSocket Security

For WebSocket connections:

1. Authenticate connections using JWT tokens
2. Implement rate limiting for connections
3. Validate message formats
4. Verify resource access permissions for operations
5. Implement timeouts and heartbeats

## Security Verification

Run the security checker to verify your API routes follow these guidelines:

```bash
npm run security:check
```

Address any issues identified by the checker before deployment.

## Production Considerations

1. **Use environment-specific settings** for security parameters
2. **Implement logging** for security events
3. **Consider Redis** for distributed rate limiting in production
4. **Set up monitoring** for unusual traffic patterns
5. **Regularly audit** API security and fix vulnerabilities