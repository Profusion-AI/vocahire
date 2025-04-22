import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth/next';
<<<<<<< HEAD
import { authOptions } from '@/app/api/auth/[...nextauth]/route';
import { z } from 'zod';
import { InterviewSession, SessionStatus } from '@/types/session';

// Access the shared in-memory sessions array
// In a real application, this would be replaced with database calls
let sessions: InterviewSession[] = [];
=======
import { authOptions } from '@/app/api/auth/auth-options';
import { z } from 'zod';
import { InterviewSession } from '@/types/session';

// Access the shared in-memory sessions array
// In a real application, this would be replaced with database calls
const sessions: InterviewSession[] = [];
>>>>>>> 89fe35bd9ec62ed9401cb176a2f5c6874488bfcf

// Schema for session updates
const sessionUpdateSchema = z.object({
  status: z.enum(['scheduled', 'in_progress', 'completed', 'canceled']).optional(),
  transcriptAvailable: z.boolean().optional(),
  transcriptUrl: z.string().optional(),
  feedbackId: z.string().optional(),
  duration: z.number().optional(),
});

/**
 * GET /api/sessions/[id]
 * Get a specific session by ID
 */
<<<<<<< HEAD
export async function GET(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
=======
export async function GET(req: NextRequest, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
>>>>>>> 89fe35bd9ec62ed9401cb176a2f5c6874488bfcf
  try {
    // Get the user session
    const session = await getServerSession(authOptions);
    
    if (!session || !session.user) {
      return NextResponse.json(
        { success: false, error: 'Unauthorized' },
        { status: 401 }
      );
    }
    
    // Find the requested session
    const sessionId = params.id;
    const interviewSession = sessions.find(s => s.id === sessionId);
    
    if (!interviewSession) {
      return NextResponse.json(
        { success: false, error: 'Session not found' },
        { status: 404 }
      );
    }
    
    // Check if the user has access to this session
    if (interviewSession.userId !== session.user.id) {
      return NextResponse.json(
        { success: false, error: 'Forbidden' },
        { status: 403 }
      );
    }
    
    return NextResponse.json({
      success: true,
      data: interviewSession
    });
  } catch (error) {
    console.error('Error getting session:', error);
    return NextResponse.json(
      { success: false, error: 'Internal server error' },
      { status: 500 }
    );
  }
}

/**
 * PATCH /api/sessions/[id]
 * Update a session status
 */
<<<<<<< HEAD
export async function PATCH(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
=======
export async function PATCH(req: NextRequest, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
>>>>>>> 89fe35bd9ec62ed9401cb176a2f5c6874488bfcf
  try {
    // Get the user session
    const session = await getServerSession(authOptions);
    
    if (!session || !session.user) {
      return NextResponse.json(
        { success: false, error: 'Unauthorized' },
        { status: 401 }
      );
    }
    
    // Parse request body
    const body = await req.json();
    
    // Validate request data
    const result = sessionUpdateSchema.safeParse(body);
    
    if (!result.success) {
      return NextResponse.json(
        { 
          success: false, 
          error: 'Invalid request data',
          details: result.error.format()
        },
        { status: 400 }
      );
    }
    
    // Find the requested session
    const sessionId = params.id;
    const sessionIndex = sessions.findIndex(s => s.id === sessionId);
    
    if (sessionIndex === -1) {
      return NextResponse.json(
        { success: false, error: 'Session not found' },
        { status: 404 }
      );
    }
    
    // Check if the user has access to this session
    if (sessions[sessionIndex].userId !== session.user.id) {
      return NextResponse.json(
        { success: false, error: 'Forbidden' },
        { status: 403 }
      );
    }
    
    // Update the session
    const updatedSession = {
      ...sessions[sessionIndex],
      ...result.data,
      // Don't allow overriding id, userId or startTime
      id: sessions[sessionIndex].id,
      userId: sessions[sessionIndex].userId,
      startTime: sessions[sessionIndex].startTime
    };
    
    // If status is changing to 'completed', add endTime
    if (result.data.status === 'completed' && sessions[sessionIndex].status !== 'completed') {
      updatedSession.endTime = new Date().toISOString();
      
      // Calculate duration in seconds if not provided
      if (!result.data.duration) {
        const startTime = new Date(updatedSession.startTime).getTime();
        const endTime = new Date(updatedSession.endTime).getTime();
        updatedSession.duration = Math.floor((endTime - startTime) / 1000);
      }
    }
    
    // Save the updated session
    sessions[sessionIndex] = updatedSession;
    
    return NextResponse.json({
      success: true,
      data: updatedSession
    });
  } catch (error) {
    console.error('Error updating session:', error);
    return NextResponse.json(
      { success: false, error: 'Internal server error' },
      { status: 500 }
    );
  }
}

/**
 * DELETE /api/sessions/[id]
 * Delete a session
 */
<<<<<<< HEAD
export async function DELETE(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
=======
export async function DELETE(req: NextRequest, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
>>>>>>> 89fe35bd9ec62ed9401cb176a2f5c6874488bfcf
  try {
    // Get the user session
    const session = await getServerSession(authOptions);
    
    if (!session || !session.user) {
      return NextResponse.json(
        { success: false, error: 'Unauthorized' },
        { status: 401 }
      );
    }
    
    // Find the requested session
    const sessionId = params.id;
    const sessionIndex = sessions.findIndex(s => s.id === sessionId);
    
    if (sessionIndex === -1) {
      return NextResponse.json(
        { success: false, error: 'Session not found' },
        { status: 404 }
      );
    }
    
    // Check if the user has access to this session
    if (sessions[sessionIndex].userId !== session.user.id) {
      return NextResponse.json(
        { success: false, error: 'Forbidden' },
        { status: 403 }
      );
    }
    
    // Remove the session
    const deletedSession = sessions[sessionIndex];
    sessions.splice(sessionIndex, 1);
    
    return NextResponse.json({
      success: true,
      data: deletedSession
    });
  } catch (error) {
    console.error('Error deleting session:', error);
    return NextResponse.json(
      { success: false, error: 'Internal server error' },
      { status: 500 }
    );
  }
<<<<<<< HEAD
}
=======
}
>>>>>>> 89fe35bd9ec62ed9401cb176a2f5c6874488bfcf
