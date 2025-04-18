import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth/next';
import { authOptions } from '../../auth/auth-options';
import { getFileById, deleteFile } from '../../../../utils/db';

// GET handler - Fetch a specific file by ID
export async function GET(
  request: Request,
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
      return NextResponse.json(
        { message: 'Unauthorized - Please sign in to access file details' }, 
        { status: 401 }
      );
    }

    // Get the user ID from the session
    const userId = session.user.email || '';
  
    if (!userId) {
      return NextResponse.json(
        { message: 'Unauthorized - User ID not found' }, 
        { status: 401 }
      );
    }

    // Fetch file from database using Prisma
    const file = await getFileById(fileId, userId);
    
    if (!file) {
      return NextResponse.json(
        { message: 'File not found' },
        { status: 404 }
      );
    }
    
    // Return file data
    return NextResponse.json({ 
      id: file.id,
      filename: file.filename,
      original_filename: file.original_filename,
      file_size: file.file_size,
      file_type: file.file_type,
      file_path: file.file_path,
      tags: file.tags,
      created_at: file.created_at.toISOString(),
      updated_at: file.updated_at.toISOString()
    }, { status: 200 });
  } catch (error: unknown) {
    if (error && typeof error === "object" && "message" in error) {
      console.error('Error retrieving file:', (error as { message: string }).message);
    } else {
      console.error('Error retrieving file:', error);
    }
    return NextResponse.json(
      { message: 'Failed to retrieve file.' },
      { status: 500 }
    );
  }
}

// DELETE handler - Remove a file metadata entry
export async function DELETE(
  request: Request,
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
      return NextResponse.json(
        { message: 'Unauthorized - Please sign in to delete files' }, 
        { status: 401 }
      );
    }

    // Get the user ID from the session
    const userId = session.user.email || '';
  
    if (!userId) {
      return NextResponse.json(
        { message: 'Unauthorized - User ID not found' }, 
        { status: 401 }
      );
    }
    
    // Delete file from database using Prisma
    const success = await deleteFile(fileId, userId);
    
    if (!success) {
      return NextResponse.json(
        { message: 'File not found or could not be deleted' },
        { status: 404 }
      );
    }

    // Return a success message with a 200 OK status
    return NextResponse.json({ 
      message: 'File deleted successfully',
      id: fileId
    }, { status: 200 });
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
