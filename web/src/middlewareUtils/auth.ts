import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth/next';
import { authOptions } from '../app/api/auth/auth-options';

/**
 * Interface for authenticated user information
 */
export interface AuthenticatedUser {
  id?: string;
  email: string;
  name?: string;
}

/**
 * Extended NextRequest interface with authenticated user
 */
export interface AuthenticatedRequest extends NextRequest {
  user?: AuthenticatedUser;
}

/**
 * Authentication result type
 */
export type AuthResult = {
  success: boolean;
  response?: NextResponse;
  user?: AuthenticatedUser;
  error?: string;
};

/**
  * Validates authentication by checking for a valid NextAuth session
  * @returns AuthResult containing success status and either user info or error response
  *
  * _req is unused for now but kept for future extensibility (e.g. IP logging, headers).
  */
/* eslint-disable-next-line @typescript-eslint/no-unused-vars */
export async function validateAuthentication(_req: NextRequest): Promise<AuthResult> {
  try {
    // Get the server session using NextAuth
    const session = await getServerSession(authOptions);

    // Check if the user is authenticated
    if (!session || !session.user) {
      return {
        success: false,
        response: NextResponse.json(
          { message: 'Unauthorized - Authentication required' },
          { status: 401 }
        ),
        error: 'No valid session found'
      };
    }

    // Get the user from the session
    const user: AuthenticatedUser = {
      // Use email as ID for now (in production, use actual user ID)
      email: session.user.email || '',
      name: session.user.name || undefined
    };

    // Validate that we have an identifier for the user
    if (!user.email) {
      return {
        success: false,
        response: NextResponse.json(
          { message: 'User identifier not found in session' },
          { status: 400 }
        ),
        error: 'User identifier missing'
      };
    }

    // Authentication successful
    return {
      success: true,
      user
    };
  } catch (error) {
    console.error('Authentication error:', (error as Error).message);
    
    return {
      success: false,
      response: NextResponse.json(
        { message: 'Authentication failed' },
        { status: 500 }
      ),
      error: (error as Error).message
    };
  }
}

/**
 * Higher-order function to require authentication for Next.js route handlers
 * @param handler The route handler function to wrap with authentication
 * @returns A new handler that checks authentication before executing the original handler
 */
export function withAuth(
  handler: (req: AuthenticatedRequest, ...args: unknown[]) => Promise<NextResponse>
) {
  return async function(req: NextRequest, ...args: unknown[]): Promise<NextResponse> {
    // Validate authentication
    const authResult = await validateAuthentication(req);
    
    // If authentication failed, return the error response
    if (!authResult.success) {
      return authResult.response as NextResponse;
    }
    
    // Add the authenticated user to the request
    const authenticatedReq = req as AuthenticatedRequest;
    authenticatedReq.user = authResult.user;
    
    // Execute the original handler with the authenticated request
    return handler(authenticatedReq, ...args);
  };
}
