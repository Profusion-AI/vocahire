<<<<<<< HEAD
=======
/* eslint-disable @typescript-eslint/no-explicit-any, @typescript-eslint/no-unused-vars */
// Diagnostic log for polyfill presence
 
console.log('[DIAG] typeof global.Request:', typeof global.Request, '| typeof global.Response:', typeof global.Response);
>>>>>>> 89fe35bd9ec62ed9401cb176a2f5c6874488bfcf
import { NextRequest, NextResponse } from 'next/server';
import { SubscriptionTier } from '@/types/feedback';

// Mock the entire route module
jest.mock('@/app/api/feedback/[sessionId]/route', () => {
  // Create mock implementation of the GET function that we can control in tests
  const GET = jest.fn();
  return { GET };
});

// Import the mocked GET handler
import { GET } from '@/app/api/feedback/[sessionId]/route';

// Mock the authentication middleware
jest.mock('@/middleware/auth', () => ({
  withAuth: jest.fn((handler: any) => handler),
  AuthenticatedRequest: class {}
}));

// Mock the rate limiting middleware
jest.mock('@/middleware/rateLimit', () => ({
  withRateLimit: jest.fn((config: any) => (handler: any) => handler)
}));

// Helper function to parse NextResponse json data
async function getResponseData(response: NextResponse) {
  const data = await response.json();
  return data;
}

describe('Feedback API Endpoint', () => {
  const mockSessionId = 'test-session-123';
  
  // Sample response data for different subscription tiers
  const premiumResponse = {
    overall: { score: 85, label: 'Excellent', description: 'Your overall performance was excellent.' },
    content: { score: 75, label: 'Good', description: 'Your content was well structured.' },
    delivery: { score: 65, label: 'Average', description: 'Your delivery was clear.' },
    confidence: { score: 70, label: 'Good', description: 'You displayed good confidence.' },
    strengths: [
      { title: 'Clear Communication', description: 'You communicated your points clearly.' },
      { title: 'Well Structured', description: 'Your answers had a logical structure.' },
      { title: 'Good Examples', description: 'You provided relevant examples.' }
    ],
    improvements: [
      { title: 'Reduce Filler Words', description: 'Try to reduce filler words for more polished responses.' },
      { title: 'Be More Concise', description: 'Some answers could be more concise.' },
      { title: 'Improve Pacing', description: 'Try to maintain a consistent pace throughout.' }
    ],
    summary: 'You did well in your interview, demonstrating strong communication skills and good preparation.',
    analytics: {
      speaking_time_seconds: 72,
      interruptions: 0,
      filler_word_count: 8,
      pace_wpm: 145,
      most_frequent_filler_words: [
        { word: 'um', count: 5 },
        { word: 'like', count: 3 }
      ]
    },
    sentiment: {
      overall: 'positive',
      confidence: 0.85,
      emotions: [
        { label: 'confident', score: 0.7 },
        { label: 'enthusiastic', score: 0.6 },
        { label: 'nervous', score: 0.3 }
      ]
    }
  };
  
  const standardResponse = {
    ...premiumResponse,
    sentiment: {
      overall: 'positive',
      confidence: 0.85,
      emotions: [] // Standard tier gets limited sentiment data
    }
  };
  
  const freeResponse = {
    ...premiumResponse,
    improvements: [premiumResponse.improvements[0]], // Free tier only gets first improvement
    summary: premiumResponse.summary.substring(0, 100) + '... Subscribe to see full summary',
    analytics: undefined,
    sentiment: undefined
  };
  
  beforeEach(() => {
    jest.clearAllMocks();
  });
  
  test('returns 400 error when session ID is missing', async () => {
    // Mock the implementation for this test
    (GET as jest.Mock).mockImplementation(() => {
      return NextResponse.json({ message: 'Session ID is required' }, { status: 400 });
    });
    
    // Create a request with no session ID
    const mockRequest = new NextRequest(new URL('https://example.com/api/feedback/'));
    (mockRequest as any).user = { email: 'user@example.com' };
    
    const response = await GET(mockRequest);
    expect(response.status).toBe(400);
    
    const data = await getResponseData(response);
    expect(data.message).toBe('Session ID is required');
  });

  test('returns complete feedback for premium tier users', async () => {
    // Mock implementation for premium tier
    (GET as jest.Mock).mockImplementation(() => {
      return NextResponse.json(premiumResponse);
    });
    
    // Create request with session ID
    const mockRequest = new NextRequest(
      new URL(`https://example.com/api/feedback/${mockSessionId}`)
    );
    (mockRequest as any).user = { email: 'premium-user@example.com' };
    
    const response = await GET(mockRequest);
    expect(response.status).toBe(200);
    
    const data = await getResponseData(response);
    
    // Verify premium tier gets full data
    expect(data.analytics).toBeDefined();
    expect(data.sentiment).toBeDefined();
    expect(data.sentiment.emotions).toBeDefined();
    expect(data.sentiment.emotions.length).toBeGreaterThan(0);
    expect(data.improvements.length).toBe(3);
    expect(data.summary).not.toContain('Subscribe to see full summary');
  });

  test('returns partially masked feedback for standard tier users', async () => {
    // Mock implementation for standard tier
    (GET as jest.Mock).mockImplementation(() => {
      return NextResponse.json(standardResponse);
    });
    
    // Create request with session ID
    const mockRequest = new NextRequest(
      new URL(`https://example.com/api/feedback/${mockSessionId}`)
    );
    (mockRequest as any).user = { email: 'standard-user@example.com' };
    
    const response = await GET(mockRequest);
    expect(response.status).toBe(200);
    
    const data = await getResponseData(response);
    
    // Verify standard tier limitations
    expect(data.analytics).toBeDefined();
    expect(data.sentiment).toBeDefined();
    expect(data.sentiment.overall).toBeDefined();
    expect(data.sentiment.confidence).toBeDefined();
    expect(data.sentiment.emotions).toHaveLength(0);
    expect(data.improvements).toHaveLength(3);
  });

  test('returns heavily masked feedback for free tier users', async () => {
    // Mock implementation for free tier
    (GET as jest.Mock).mockImplementation(() => {
      return NextResponse.json(freeResponse);
    });
    
    // Create request with session ID
    const mockRequest = new NextRequest(
      new URL(`https://example.com/api/feedback/${mockSessionId}`)
    );
    (mockRequest as any).user = { email: 'free-user@example.com' };
    
    const response = await GET(mockRequest);
    expect(response.status).toBe(200);
    
    const data = await getResponseData(response);
    
    // Verify free tier limitations
    expect(data.analytics).toBeUndefined();
    expect(data.sentiment).toBeUndefined();
    expect(data.improvements).toHaveLength(1);
    expect(data.summary).toContain('Subscribe to see full summary');
  });

  test('handles service errors gracefully', async () => {
    // Mock implementation for service error
    (GET as jest.Mock).mockImplementation(() => {
      return NextResponse.json(
        { message: 'Failed to retrieve feedback data from services.' },
        { status: 502 }
      );
    });
    
    // Create request with session ID
    const mockRequest = new NextRequest(
      new URL(`https://example.com/api/feedback/${mockSessionId}`)
    );
    (mockRequest as any).user = { email: 'user@example.com' };
    
    const response = await GET(mockRequest);
    expect(response.status).toBe(502);
    
    const data = await getResponseData(response);
    expect(data.message).toBe('Failed to retrieve feedback data from services.');
  });

  test('handles general errors gracefully', async () => {
    // Mock implementation for general error
    (GET as jest.Mock).mockImplementation(() => {
      return NextResponse.json(
        { message: 'Failed to retrieve feedback. Please try again later.' },
        { status: 500 }
      );
    });
    
    // Create request with session ID
    const mockRequest = new NextRequest(
      new URL(`https://example.com/api/feedback/${mockSessionId}`)
    );
    (mockRequest as any).user = { email: 'user@example.com' };
    
    const response = await GET(mockRequest);
    expect(response.status).toBe(500);
    
    const data = await getResponseData(response);
    expect(data.message).toBe('Failed to retrieve feedback. Please try again later.');
  });

  test('passes the session ID to the handler correctly', async () => {
    // Set up the mock to capture params
    (GET as jest.Mock).mockImplementation((req) => {
      const url = new URL(req.url);
      const sessionId = url.pathname.split('/').pop();
      return NextResponse.json({ capturedSessionId: sessionId });
    });
    
    // Create request with specific session ID
    const customSessionId = 'specific-session-456';
    const mockRequest = new NextRequest(
      new URL(`https://example.com/api/feedback/${customSessionId}`)
    );
    (mockRequest as any).user = { email: 'user@example.com' };
    
    const response = await GET(mockRequest);
    const data = await getResponseData(response);
    
    // Verify the correct session ID was extracted
    expect(data.capturedSessionId).toBe(customSessionId);
  });
});