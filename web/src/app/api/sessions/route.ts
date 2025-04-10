import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth/next';
import { authOptions } from '@/app/api/auth/[...nextauth]/route';
import { z } from 'zod';
import { v4 as uuidv4 } from 'uuid';
import { InterviewSession, InterviewType, SessionStatus } from '@/types/session';

// In-memory storage for sessions (would be replaced with a database in production)
let sessions: InterviewSession[] = [];

// Schema for session creation
const sessionCreateSchema = z.object({
  type: z.enum(['general', 'technical', 'behavioral', 'leadership']),
  jobTitle: z.string().optional(),
  company: z.string().optional(),
});

/**
 * GET /api/sessions
 * Get all sessions for the authenticated user
 */
export async function GET(req: NextRequest) {
  try {
    // Get the user session
    const session = await getServerSession(authOptions);
    
    if (!session || !session.user) {
      return NextResponse.json(
        { success: false, error: 'Unauthorized' },
        { status: 401 }
      );
    }
    
    // Filter sessions for this user
    const userSessions = sessions.filter(s => s.userId === session.user.id);
    
    return NextResponse.json({
      success: true,
      data: userSessions
    });
  } catch (error) {
    console.error('Error getting sessions:', error);
    return NextResponse.json(
      { success: false, error: 'Internal server error' },
      { status: 500 }
    );
  }
}

/**
 * POST /api/sessions
 * Create a new interview session
 */
export async function POST(req: NextRequest) {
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
    const result = sessionCreateSchema.safeParse(body);
    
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
    
    // Create a new session
    const newSession: InterviewSession = {
      id: uuidv4(),
      userId: session.user.id,
      type: result.data.type as InterviewType,
      jobTitle: result.data.jobTitle,
      company: result.data.company,
      startTime: new Date().toISOString(),
      status: 'scheduled' as SessionStatus,
      transcriptAvailable: false
    };
    
    // Store the session (in a real app, this would save to a database)
    sessions.push(newSession);
    
    return NextResponse.json({
      success: true,
      data: newSession
    });
  } catch (error) {
    console.error('Error creating session:', error);
    return NextResponse.json(
      { success: false, error: 'Internal server error' },
      { status: 500 }
    );
  }
}

/**
 * GET /api/sessions/:id
 * Get a specific session by ID
 */
export async function GET_SESSION(req: NextRequest, { params }: { params: { id: string } }) {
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
 * PATCH /api/sessions/:id
 * Update a session status
 */
export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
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
      ...body,
      // Don't allow overriding id, userId or startTime
      id: sessions[sessionIndex].id,
      userId: sessions[sessionIndex].userId,
      startTime: sessions[sessionIndex].startTime
    };
    
    // If status is changing to 'completed', add endTime
    if (body.status === 'completed' && sessions[sessionIndex].status !== 'completed') {
      updatedSession.endTime = new Date().toISOString();
      
      // Calculate duration in seconds
      const startTime = new Date(updatedSession.startTime).getTime();
      const endTime = new Date(updatedSession.endTime).getTime();
      updatedSession.duration = Math.floor((endTime - startTime) / 1000);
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