import { NextResponse } from 'next/server';
import { getUserProfile, updateUserProfile, type UserProfile } from '@/utils/db';
import {
  withAuth,
  withAuthValidation,
  withRateLimit,
  AuthenticatedRequest,
  ValidationSchemas
} from '@/middleware';

// GET handler - Fetches the authenticated user's profile
export const GET = withAuth(
  withRateLimit({ maxRequests: 30, windowMs: 60 * 1000 })(
    async (req: AuthenticatedRequest) => {
      try {
        // Get the user email from the authenticated request
        const userEmail = req.user!.email;

        // Fetch the user's profile from the database
        const profile = await getUserProfile(userEmail);
        
        if (!profile) {
          return NextResponse.json(
            { message: 'Profile not found' },
            { status: 404 }
          );
        }

        // Return the profile with a 200 OK status
        return NextResponse.json(profile, { status: 200 });
      } catch (error: any) {
        // Log the error (in a production environment, use proper logging)
        console.error('Error retrieving user profile:', error.message);
        
        // Return a friendly error message to the client
        return NextResponse.json(
          { message: 'Failed to retrieve user profile. Please try again later.' },
          { status: 500 }
        );
      }
    }
  )
);

// PUT handler - Updates the authenticated user's profile
export const PUT = withAuth(
  withRateLimit({ maxRequests: 10, windowMs: 60 * 1000 })(
    withAuthValidation(ValidationSchemas.userProfile)(
      async (req: AuthenticatedRequest, data: Partial<UserProfile>) => {
        try {
          // Get the user email from the authenticated request
          const userEmail = req.user!.email;
          
          // Prevent updating of critical fields (redundant with schema validation)
          // but kept as an extra security measure
          const safeData = { ...data };
          delete (safeData as any).id;
          delete (safeData as any).email;
          delete (safeData as any).created_at;
          
          // Update the user's profile in the database
          const updatedProfile = await updateUserProfile(userEmail, safeData);

          // Return the updated profile with a 200 OK status
          return NextResponse.json(updatedProfile, { status: 200 });
        } catch (error: any) {
          // Log the error (in a production environment, use proper logging)
          console.error('Error updating user profile:', error.message);
          
          // Return a friendly error message to the client
          return NextResponse.json(
            { message: 'Failed to update user profile. Please try again later.' },
            { status: 500 }
          );
        }
      }
    )
  )
);

// PATCH handler - Also updates the authenticated user's profile (same as PUT)
export const PATCH = PUT;