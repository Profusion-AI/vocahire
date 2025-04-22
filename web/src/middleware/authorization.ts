import { NextResponse } from 'next/server';
import { AuthenticatedRequest } from './auth';

/**
 * Role types in the system
 */
export enum UserRole {
  USER = 'user',
  ADMIN = 'admin',
  COACH = 'coach'
}

/**
 * Resource ownership types
 */
export enum OwnershipLevel {
  OWN = 'own',         // User can only access their own resources
  SHARED = 'shared',   // User can access shared resources
  ANY = 'any'          // User can access any resources (admin only)
}

/**
 * Interface for resources that have an owner
 */
export interface OwnedResource {
  user_id: string;
  // Optional sharing settings could be added here
}

/**
 * Check if a user is authorized to access a resource based on ownership
 * @param user The authenticated user
 * @param resource The resource to check ownership for
 * @param requiredLevel The level of ownership required
 * @returns Boolean indicating if the user is authorized
 */
export function checkResourceOwnership(
  userEmail: string,
  resource: OwnedResource | null,
  requiredLevel: OwnershipLevel = OwnershipLevel.OWN
): boolean {
  // If no resource provided, allow only if ANY level is required
  if (!resource) {
    return requiredLevel === OwnershipLevel.ANY;
  }

  // Check ownership based on the required level
  switch (requiredLevel) {
    case OwnershipLevel.OWN:
      // User can only access their own resources
      return resource.user_id === userEmail;
    
    case OwnershipLevel.SHARED:
      // User can access their own or shared resources
      // For now, just check ownership. In production, implement sharing logic
      return resource.user_id === userEmail;
    
    case OwnershipLevel.ANY:
      // User can access any resources (typically for admins)
      return true;
    
    default:
      return false;
  }
}

/**
 * Middleware to check if a user has permission to access a resource
 * @param req The authenticated request
 * @param resource The resource to check ownership for
 * @param requiredLevel The level of ownership required
 * @returns NextResponse error if unauthorized, or null if authorized
 */
export function authorizeResourceAccess(
  req: AuthenticatedRequest,
  resource: OwnedResource | null,
  requiredLevel: OwnershipLevel = OwnershipLevel.OWN
): NextResponse | null {
  // Ensure we have an authenticated user
  if (!req.user || !req.user.email) {
    return NextResponse.json(
      { message: 'Unauthorized - Authentication required' },
      { status: 401 }
    );
  }

  // Check if the user is authorized to access the resource
  const isAuthorized = checkResourceOwnership(
    req.user.email,
    resource,
    requiredLevel
  );

  if (!isAuthorized) {
    return NextResponse.json(
      { message: 'Forbidden - You do not have permission to access this resource' },
      { status: 403 }
    );
  }

  // User is authorized
  return null;
}

/**
 * Higher-order function to require resource ownership for a route handler
 * @param resourceGetter Function to get the resource from the request
 * @param requiredLevel The level of ownership required
 * @returns A handler wrapper that checks resource ownership
 */
<<<<<<< HEAD
export function withResourceOwnership<T extends (...args: any[]) => Promise<NextResponse>>(
  resourceGetter: (req: AuthenticatedRequest, ...args: any[]) => Promise<OwnedResource | null>,
  requiredLevel: OwnershipLevel = OwnershipLevel.OWN
) {
  return function(handler: (req: AuthenticatedRequest, ...args: any[]) => Promise<NextResponse>) {
=======
export function withResourceOwnership(
  /* eslint-disable-next-line @typescript-eslint/no-explicit-any */
  resourceGetter: (req: AuthenticatedRequest, ...args: any[]) => Promise<OwnedResource | null>,
  requiredLevel: OwnershipLevel = OwnershipLevel.OWN
) {
  /* eslint-disable-next-line @typescript-eslint/no-explicit-any */
  return function(handler: (req: AuthenticatedRequest, ...args: any[]) => Promise<NextResponse>) {
    /* eslint-disable-next-line @typescript-eslint/no-explicit-any */
>>>>>>> 89fe35bd9ec62ed9401cb176a2f5c6874488bfcf
    return async function(req: AuthenticatedRequest, ...args: any[]): Promise<NextResponse> {
      try {
        // Get the resource
        const resource = await resourceGetter(req, ...args);
        
        // Check authorization
        const authError = authorizeResourceAccess(req, resource, requiredLevel);
        if (authError) {
          return authError;
        }
        
        // Execute the original handler
        return handler(req, ...args);
<<<<<<< HEAD
      } catch (error: any) {
        console.error('Authorization error:', error.message);
=======
      } catch (error) {
        console.error('Authorization error:', (error as Error).message);
>>>>>>> 89fe35bd9ec62ed9401cb176a2f5c6874488bfcf
        
        return NextResponse.json(
          { message: 'Error checking resource authorization' },
          { status: 500 }
        );
      }
    };
  };
}

/**
 * Helper to create a resource getter function for typical ID-based routes
 * @param resourceFetcher Function to fetch a resource by ID
 * @param idParam Name of the URL parameter that contains the resource ID
 * @returns A resource getter function that can be used with withResourceOwnership
 */
export function createResourceGetter<T extends OwnedResource>(
  resourceFetcher: (id: string, userEmail: string) => Promise<T | null>,
  idParam: string = 'id'
): (req: AuthenticatedRequest, params: { params: Record<string, string> }) => Promise<T | null> {
  return async function(
    req: AuthenticatedRequest, 
    { params }: { params: Record<string, string> }
  ): Promise<T | null> {
    const id = params[idParam];
    if (!id || !req.user?.email) {
      return null;
    }
    
    return resourceFetcher(id, req.user.email);
  };
}