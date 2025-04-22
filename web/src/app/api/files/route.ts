import { NextResponse } from 'next/server';
<<<<<<< HEAD
import { getUserFiles, createFile, type FileMetadata } from '@/utils/db';
=======
import { getUserFiles, createFile } from '@/utils/db';
>>>>>>> 89fe35bd9ec62ed9401cb176a2f5c6874488bfcf
import { z } from 'zod';
import {
  withAuth,
  withAuthValidation,
  withRateLimit,
  AuthenticatedRequest,
<<<<<<< HEAD
  ValidationSchemas,
  RateLimiters
} from '@/middleware';
=======
  ValidationSchemas
} from '@/middlewareUtils';
>>>>>>> 89fe35bd9ec62ed9401cb176a2f5c6874488bfcf

// Define the response interface to match what the frontend expects
interface FileResponse {
  id: string;
  filename: string;
  original_filename: string;
  file_size: number;
  file_type: string;
  file_path: string;
  tags?: string[];
  created_at: string;
  updated_at: string;
}

// Schema for query parameters
const fileQuerySchema = z.object({
  type: z.string().optional(),
  tag: z.string().optional(),
  page: z.string().optional(),
  limit: z.string().optional()
});

// GET handler - List all files for the authenticated user
export const GET = withAuth(
  withRateLimit({ maxRequests: 120, windowMs: 60 * 1000 })(
    withAuthValidation(fileQuerySchema, { source: 'query' })(
      async (req: AuthenticatedRequest, data: z.infer<typeof fileQuerySchema>) => {
        try {
          // Get the user ID from the authenticated request
          const userId = req.user!.email;

          // Extract filtering parameters
          const { type: fileType, tag } = data;

          // Fetch the user's files from the database
          let files = await getUserFiles(userId);

          // Apply optional filtering
          if (fileType) {
            files = files.filter(file => file.file_type.includes(fileType));
          }
          
          if (tag) {
            files = files.filter(file => file.tags?.includes(tag));
          }

          // Map the database records to the format expected by the frontend
          const formattedFiles: FileResponse[] = files.map(file => ({
            id: file.id,
            filename: file.filename,
            original_filename: file.original_filename,
            file_size: file.file_size,
            file_type: file.file_type,
            file_path: file.file_path,
            tags: file.tags,
            created_at: file.created_at.toISOString(),
            updated_at: file.updated_at.toISOString()
          }));

          // Return the files with a 200 OK status
          return NextResponse.json(formattedFiles, { status: 200 });
<<<<<<< HEAD
        } catch (error: any) {
          // Log the error (in a production environment, use proper logging)
          console.error('Error retrieving files:', error.message);
=======
        } catch (error: unknown) {
          // Log the error (in a production environment, use proper logging)
          if (error && typeof error === "object" && "message" in error) {
            console.error('Error retrieving files:', (error as { message: string }).message);
          } else {
            console.error('Error retrieving files:', error);
          }
>>>>>>> 89fe35bd9ec62ed9401cb176a2f5c6874488bfcf
          
          // Return a friendly error message to the client
          return NextResponse.json(
            { message: 'Failed to retrieve files. Please try again later.' },
            { status: 500 }
          );
        }
      }
    )
  )
);

// POST handler - Create a new file metadata entry
export const POST = withAuth(
  withRateLimit({ maxRequests: 20, windowMs: 60 * 1000 })(
    withAuthValidation(ValidationSchemas.fileMetadata)(
      async (req: AuthenticatedRequest, data: z.infer<typeof ValidationSchemas.fileMetadata>) => {
        try {
          // Get the user ID from the authenticated request
          const userId = req.user!.email;

          // Create file metadata in the database
          const newFile = await createFile(userId, {
            filename: data.filename,
            original_filename: data.original_filename,
            file_size: data.file_size,
            file_type: data.file_type,
            file_path: data.file_path,
            tags: data.tags || []
          });

          // Format the response
          const formattedFile: FileResponse = {
            id: newFile.id,
            filename: newFile.filename,
            original_filename: newFile.original_filename,
            file_size: newFile.file_size,
            file_type: newFile.file_type,
            file_path: newFile.file_path,
            tags: newFile.tags,
            created_at: newFile.created_at.toISOString(),
            updated_at: newFile.updated_at.toISOString()
          };

          // Return the newly created file metadata with a 201 Created status
          return NextResponse.json(formattedFile, { status: 201 });
<<<<<<< HEAD
        } catch (error: any) {
          // Log the error (in a production environment, use proper logging)
          console.error('Error creating file metadata:', error.message);
=======
        } catch (error: unknown) {
          // Log the error (in a production environment, use proper logging)
          if (error && typeof error === "object" && "message" in error) {
            console.error('Error creating file metadata:', (error as { message: string }).message);
          } else {
            console.error('Error creating file metadata:', error);
          }
>>>>>>> 89fe35bd9ec62ed9401cb176a2f5c6874488bfcf
          
          // Return a friendly error message to the client
          return NextResponse.json(
            { message: 'Failed to create file metadata. Please try again later.' },
            { status: 500 }
          );
        }
      }
    )
  )
);