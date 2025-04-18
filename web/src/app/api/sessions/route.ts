import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth/next';
import { authOptions } from '../auth/auth-options';
import { z } from 'zod';
import { prisma } from '../../../lib/prisma';
import { Prisma } from '../../../generated/prisma';

// Define session types inline since we can't find the imported types
type InterviewType = 'general' | 'technical' | 'behavioral' | 'leadership';
type SessionStatus = 'scheduled' | 'in-progress' | 'completed' | 'cancelled';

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
export async function GET() {
  try {
    // Get the user session
    const session = await getServerSession(authOptions);
    
    if (!session || !session.user) {
      return NextResponse.json(
        { success: false, error: 'Unauthorized' },
        { status: 401 }
      );
    }
    
    // Fetch all sessions for this user from the database
    const userSessions = await prisma.interviewSession.findMany({
      where: {
        userId: session.user.id
      },
      orderBy: {
        startTime: 'desc'
      }
    });
    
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
    
    // Create a new session in the database
    const newSession = await prisma.interviewSession.create({
      data: {
        userId: session.user.id,
        type: result.data.type as InterviewType,
        jobTitle: result.data.jobTitle,
        company: result.data.company,
        status: 'scheduled' as SessionStatus,
        transcriptAvailable: false
      }
    });
    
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
    const interviewSession = await prisma.interviewSession.findUnique({
      where: { id: sessionId }
    });
    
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
export async function PATCH(req: NextRequest, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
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
    const interviewSession = await prisma.interviewSession.findUnique({
      where: { id: sessionId }
    });
    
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
    
    // Prepare update data
    const updateData: Prisma.InterviewSessionUpdateInput = { ...body };
    
    // Don't allow overriding these fields
    delete updateData.id;
    delete updateData.startTime;
    
    // If status is changing to 'completed', add endTime
    if (body.status === 'completed' && interviewSession.status !== 'completed') {
      const now = new Date();
      updateData.endTime = now;
      
      // Calculate duration in seconds
      if (interviewSession.startTime) {
        const startTime = new Date(interviewSession.startTime).getTime();
        const endTime = now.getTime();
        updateData.duration = Math.floor((endTime - startTime) / 1000);
      }
    }
    
    // Update the session in the database
    const updatedSession = await prisma.interviewSession.update({
      where: { id: sessionId },
      data: updateData
    });
    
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
