import { NextResponse } from 'next/server';
import { getFileById } from '@/utils/db';
import { generateDownloadUrl } from '@/utils/s3';
import { z } from 'zod';
<<<<<<< HEAD
import {
  withAuth,
  withResourceOwnership,
  withAuthValidation,
  withRateLimit,
  AuthenticatedRequest,
  OwnershipLevel,
  createResourceGetter
} from '@/middleware';
=======
import { withAuth, AuthenticatedRequest } from '@/middlewareUtils/auth';
import { withResourceOwnership, OwnershipLevel, createResourceGetter } from '@/middlewareUtils/authorization';
import { withAuthValidation } from '@/middlewareUtils/validation';
import { withRateLimit } from '@/middlewareUtils/rateLimit';
>>>>>>> 89fe35bd9ec62ed9401cb176a2f5c6874488bfcf

// Create a schema for file ID parameter validation
const fileIdSchema = z.object({
  fileId: z.string().min(1, "File ID is required")
});

// Create a resource getter for file resources
const getFileResource = createResourceGetter(getFileById, 'fileId');

// GET handler - Generate a pre-signed URL for downloading a file
// Apply middleware in sequence:
// 1. Authentication check
// 2. Rate limiting (5 requests per minute for download URLs)
// 3. Parameter validation
// 4. Resource ownership verification
export const GET = withAuth(
  withRateLimit({
    maxRequests: 5,
    windowMs: 60 * 1000,
    message: 'Rate limit exceeded for file downloads. Please try again later.'
  })(
    withAuthValidation(fileIdSchema, { source: 'params' })(
      withResourceOwnership(getFileResource, OwnershipLevel.OWN)(
        async (req: AuthenticatedRequest, data: z.infer<typeof fileIdSchema>, { params }: { params: { fileId: string } }) => {
          try {
            // Fetch the file metadata from the database (already verified by ownership middleware)
            const file = await getFileById(params.fileId, req.user!.email);
            
            // This check is technically redundant due to ownership middleware
            // but kept as a fallback safety check
            if (!file) {
              return NextResponse.json(
                { message: 'File not found or you do not have permission to access it' },
                { status: 404 }
              );
            }

            // Generate a pre-signed URL for downloading the file
            const { downloadUrl, expires } = await generateDownloadUrl(
              file.file_path.startsWith('/') ? file.file_path.substring(1) : file.file_path,
              file.original_filename
            );

            // Return the pre-signed URL and additional metadata
            return NextResponse.json({
              downloadUrl,
              filename: file.original_filename,
              fileType: file.file_type,
              fileSize: file.file_size,
              expires,
              expiresAt: new Date(Date.now() + expires * 1000).toISOString(),
            }, { status: 200 });
            
<<<<<<< HEAD
          } catch (error: any) {
            // Log the error (in a production environment, use proper logging)
            console.error('Error generating download URL:', error.message);
=======
          } catch (error: unknown) {
            // Log the error (in a production environment, use proper logging)
            if (error && typeof error === "object" && "message" in error) {
              console.error('Error generating download URL:', (error as { message: string }).message);
            } else {
              console.error('Error generating download URL:', error);
            }
>>>>>>> 89fe35bd9ec62ed9401cb176a2f5c6874488bfcf
            
            // Return a friendly error message to the client
            return NextResponse.json(
              { message: 'Failed to generate download URL. Please try again later.' },
              { status: 500 }
            );
          }
        }
      )
    )
  )
);