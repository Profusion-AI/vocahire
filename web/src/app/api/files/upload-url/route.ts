import { NextResponse } from 'next/server';
import { generateUploadUrl, validateFile } from '@/utils/s3';
import { z } from 'zod';
<<<<<<< HEAD
import {
  withAuth,
  withAuthValidation,
  withRateLimit,
  AuthenticatedRequest,
  ValidationSchemas
} from '@/middleware';
=======
import { withAuth, AuthenticatedRequest } from '@/middlewareUtils/auth';
import { withAuthValidation } from '@/middlewareUtils/validation';
import { withRateLimit } from '@/middlewareUtils/rateLimit';
>>>>>>> 89fe35bd9ec62ed9401cb176a2f5c6874488bfcf

// Schema for upload URL request validation
const uploadUrlSchema = z.object({
  fileType: z.string().min(1, "File type is required"),
  fileSize: z.number().positive("File size must be positive"),
  fileName: z.string().min(1, "File name is required")
}).strict();

// POST handler - Generate a pre-signed URL for uploading a file
// Apply middleware in sequence:
// 1. Authentication check
// 2. Rate limiting (10 requests per minute for upload URLs)
// 3. Request validation
export const POST = withAuth(
  withRateLimit({
    maxRequests: 10,
    windowMs: 60 * 1000,
    message: 'Rate limit exceeded for file uploads. Please try again later.'
  })(
    withAuthValidation(uploadUrlSchema)(
      async (req: AuthenticatedRequest, data: z.infer<typeof uploadUrlSchema>) => {
        try {
          const { fileType, fileSize, fileName } = data;

          // Validate file type and size
          const validation = validateFile(fileType, fileSize);
          if (!validation.valid) {
            return NextResponse.json(
              { message: validation.message },
              { status: 400 }
            );
          }

          // Generate pre-signed URL for upload
          const { uploadUrl, fileKey, expires } = await generateUploadUrl(
            req.user!.email,
            fileType,
            fileSize,
            fileName
          );

          // Return the pre-signed URL and additional file metadata
          return NextResponse.json({
            uploadUrl,
            fileKey,
            expires,
            fileType,
            maxSize: fileSize,
            expiresAt: new Date(Date.now() + expires * 1000).toISOString(),
          }, { status: 200 });
          
<<<<<<< HEAD
        } catch (error: any) {
          // Log the error (in a production environment, use proper logging)
          console.error('Error generating upload URL:', error.message);
=======
        } catch (error: unknown) {
          // Log the error (in a production environment, use proper logging)
          if (error && typeof error === "object" && "message" in error) {
            console.error('Error generating upload URL:', (error as { message: string }).message);
          } else {
            console.error('Error generating upload URL:', error);
          }
>>>>>>> 89fe35bd9ec62ed9401cb176a2f5c6874488bfcf
          
          // Return a friendly error message to the client
          return NextResponse.json(
            { message: 'Failed to generate upload URL. Please try again later.' },
            { status: 500 }
          );
        }
      }
    )
  )
);