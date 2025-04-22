import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth/next';
<<<<<<< HEAD
import { authOptions } from '@/app/api/auth/[...nextauth]/route';
import { z } from 'zod';
import { v4 as uuidv4 } from 'uuid';
import { InterviewSession, InterviewType, SessionStatus } from '@/types/session';

// In-memory storage for sessions (would be replaced with a database in production)
let sessions: InterviewSession[] = [];
=======
import { authOptions } from '../auth/auth-options';
import { z } from 'zod';
import { prisma } from '../../../lib/prisma';
import { Prisma } from '../../../generated/prisma';

// Define session types inline since we can't find the imported types
type InterviewType = 'general' | 'technical' | 'behavioral' | 'leadership';
type SessionStatus = 'scheduled' | 'in-progress' | 'completed' | 'cancelled';
>>>>>>> 89fe35bd9ec62ed9401cb176a2f5c6874488bfcf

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
<<<<<<< HEAD
export async function GET(req: NextRequest) {
=======
export async function GET() {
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
    
<<<<<<< HEAD
    // Filter sessions for this user
    const userSessions = sessions.filter(s => s.userId === session.user.id);
=======
    // Fetch all sessions for this user from the database
    const userSessions = await prisma.interviewSession.findMany({
      where: {
        userId: session.user.id
      },
      orderBy: {
        startTime: 'desc'
      }
    });
>>>>>>> 89fe35bd9ec62ed9401cb176a2f5c6874488bfcf
    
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
    
<<<<<<< HEAD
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
=======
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
>>>>>>> 89fe35bd9ec62ed9401cb176a2f5c6874488bfcf
    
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
<<<<<<< HEAD
    const interviewSession = sessions.find(s => s.id === sessionId);
=======
    const interviewSession = await prisma.interviewSession.findUnique({
      where: { id: sessionId }
    });
>>>>>>> 89fe35bd9ec62ed9401cb176a2f5c6874488bfcf
    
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
<<<<<<< HEAD
export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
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
    
    // Find the requested session
    const sessionId = params.id;
<<<<<<< HEAD
    const sessionIndex = sessions.findIndex(s => s.id === sessionId);
    
    if (sessionIndex === -1) {
=======
    const interviewSession = await prisma.interviewSession.findUnique({
      where: { id: sessionId }
    });
    
    if (!interviewSession) {
>>>>>>> 89fe35bd9ec62ed9401cb176a2f5c6874488bfcf
      return NextResponse.json(
        { success: false, error: 'Session not found' },
        { status: 404 }
      );
    }
    
    // Check if the user has access to this session
<<<<<<< HEAD
    if (sessions[sessionIndex].userId !== session.user.id) {
=======
    if (interviewSession.userId !== session.user.id) {
>>>>>>> 89fe35bd9ec62ed9401cb176a2f5c6874488bfcf
      return NextResponse.json(
        { success: false, error: 'Forbidden' },
        { status: 403 }
      );
    }
    
<<<<<<< HEAD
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
=======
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
>>>>>>> 89fe35bd9ec62ed9401cb176a2f5c6874488bfcf
    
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
<<<<<<< HEAD
}
=======
}
>>>>>>> 89fe35bd9ec62ed9401cb176a2f5c6874488bfcf
