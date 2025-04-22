import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth/next';
<<<<<<< HEAD
import { authOptions } from '@/app/api/auth/[...nextauth]/route';
import { getFileById, deleteFile, type FileMetadata } from '@/utils/db';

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

// Helper function to authenticate the user and return userId
async function authenticateUser(request: Request) {
  // Get the server session using the auth options
  const session = await getServerSession(authOptions);

  // Check if the user is authenticated
  if (!session || !session.user) {
    return { authenticated: false, userId: '' };
  }

  // Get the user ID from the session
  const userId = session.user.email || '';
  
  if (!userId) {
    return { authenticated: false, userId: '' };
  }

  return { authenticated: true, userId };
}
=======
import { authOptions } from '../../auth/auth-options';
import { getFileById, deleteFile } from '../../../../utils/db';
>>>>>>> 89fe35bd9ec62ed9401cb176a2f5c6874488bfcf

// GET handler - Fetch a specific file by ID
export async function GET(
  request: Request,
<<<<<<< HEAD
  { params }: { params: { id: string } }
) {
  try {
    // Get the file ID from the URL params
    const fileId = params.id;

    // Authenticate the user
    const { authenticated, userId } = await authenticateUser(request);
    
    if (!authenticated) {
=======
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    // Get the file ID from the URL params
    const { id } = await params;
    const fileId = id;

    // Get the server session using the auth options
    const session = await getServerSession(authOptions);

    // Check if the user is authenticated
    if (!session || !session.user) {
>>>>>>> 89fe35bd9ec62ed9401cb176a2f5c6874488bfcf
      return NextResponse.json(
        { message: 'Unauthorized - Please sign in to access file details' }, 
        { status: 401 }
      );
    }

<<<<<<< HEAD
    // Fetch the file from the database
=======
    // Get the user ID from the session
    const userId = session.user.email || '';
  
    if (!userId) {
      return NextResponse.json(
        { message: 'Unauthorized - User ID not found' }, 
        { status: 401 }
      );
    }

    // Fetch file from database using Prisma
>>>>>>> 89fe35bd9ec62ed9401cb176a2f5c6874488bfcf
    const file = await getFileById(fileId, userId);
    
    if (!file) {
      return NextResponse.json(
<<<<<<< HEAD
        { message: 'File not found or you do not have permission to access it' },
        { status: 404 }
      );
    }

    // Format the response
    const formattedFile: FileResponse = {
=======
        { message: 'File not found' },
        { status: 404 }
      );
    }
    
    // Return file data
    return NextResponse.json({ 
>>>>>>> 89fe35bd9ec62ed9401cb176a2f5c6874488bfcf
      id: file.id,
      filename: file.filename,
      original_filename: file.original_filename,
      file_size: file.file_size,
      file_type: file.file_type,
      file_path: file.file_path,
      tags: file.tags,
      created_at: file.created_at.toISOString(),
      updated_at: file.updated_at.toISOString()
<<<<<<< HEAD
    };

    // Return the file with a 200 OK status
    return NextResponse.json(formattedFile, { status: 200 });
  } catch (error: any) {
    // Log the error (in a production environment, use proper logging)
    console.error('Error retrieving file:', error.message);
    
    // Return a friendly error message to the client
    return NextResponse.json(
      { message: 'Failed to retrieve file. Please try again later.' }, 
=======
    }, { status: 200 });
  } catch (error: unknown) {
    if (error && typeof error === "object" && "message" in error) {
      console.error('Error retrieving file:', (error as { message: string }).message);
    } else {
      console.error('Error retrieving file:', error);
    }
    return NextResponse.json(
      { message: 'Failed to retrieve file.' },
>>>>>>> 89fe35bd9ec62ed9401cb176a2f5c6874488bfcf
      { status: 500 }
    );
  }
}

// DELETE handler - Remove a file metadata entry
export async function DELETE(
  request: Request,
<<<<<<< HEAD
  { params }: { params: { id: string } }
) {
  try {
    // Get the file ID from the URL params
    const fileId = params.id;

    // Authenticate the user
    const { authenticated, userId } = await authenticateUser(request);
    
    if (!authenticated) {
=======
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    // Get the file ID from the URL params
    const { id } = await params;
    const fileId = id;

    // Get the server session using the auth options
    const session = await getServerSession(authOptions);

    // Check if the user is authenticated
    if (!session || !session.user) {
>>>>>>> 89fe35bd9ec62ed9401cb176a2f5c6874488bfcf
      return NextResponse.json(
        { message: 'Unauthorized - Please sign in to delete files' }, 
        { status: 401 }
      );
    }

<<<<<<< HEAD
    // Delete the file from the database
=======
    // Get the user ID from the session
    const userId = session.user.email || '';
  
    if (!userId) {
      return NextResponse.json(
        { message: 'Unauthorized - User ID not found' }, 
        { status: 401 }
      );
    }
    
    // Delete file from database using Prisma
>>>>>>> 89fe35bd9ec62ed9401cb176a2f5c6874488bfcf
    const success = await deleteFile(fileId, userId);
    
    if (!success) {
      return NextResponse.json(
<<<<<<< HEAD
        { message: 'File not found or you do not have permission to delete it' },
=======
        { message: 'File not found or could not be deleted' },
>>>>>>> 89fe35bd9ec62ed9401cb176a2f5c6874488bfcf
        { status: 404 }
      );
    }

    // Return a success message with a 200 OK status
    return NextResponse.json({ 
      message: 'File deleted successfully',
      id: fileId
    }, { status: 200 });
<<<<<<< HEAD
  } catch (error: any) {
    // Log the error (in a production environment, use proper logging)
    console.error('Error deleting file:', error.message);
    
    // Return a friendly error message to the client
    return NextResponse.json(
      { message: 'Failed to delete file. Please try again later.' }, 
      { status: 500 }
    );
  }
}
=======
  } catch (error: unknown) {
    if (error && typeof error === "object" && "message" in error) {
      console.error('Error deleting file:', (error as { message: string }).message);
    } else {
      console.error('Error deleting file:', error);
    }
    return NextResponse.json(
      { message: 'Failed to delete file.' },
      { status: 500 }
    );
  }
}
>>>>>>> 89fe35bd9ec62ed9401cb176a2f5c6874488bfcf
