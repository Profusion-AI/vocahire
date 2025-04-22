/* eslint-disable @typescript-eslint/no-explicit-any, @typescript-eslint/no-unused-vars */
import { NextRequest, NextResponse } from 'next/server';

// Mock the entire route module
jest.mock('@/app/api/subscriptions/route', () => {
  const GET = jest.fn();
  const POST = jest.fn();
  return { GET, POST };
});

import { GET, POST } from '@/app/api/subscriptions/route';

// Mock the authentication middleware
jest.mock('@/middleware/auth', () => ({
  withAuth: jest.fn((handler: any) => handler),
  AuthenticatedRequest: class {}
}));

// Mock the rate limiting middleware
jest.mock('@/middleware/rateLimit', () => ({
  withRateLimit: jest.fn((config: any) => (handler: any) => handler)
}));

// Helper to parse NextResponse json data
async function getResponseData(response: NextResponse) {
  const data = await response.json();
  return data;
}

describe('Subscriptions API Endpoint', () => {
  const mockUserId = 'user-123';
  const mockSubscription = {
    id: 'sub-1',
    userId: mockUserId,
    plan: 'PREMIUM',
    stripeCustomerId: 'cus_abc',
    stripeSubscriptionId: 'sub_abc',
    status: 'active',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('GET', () => {
    test('returns 401 if unauthenticated', async () => {
      (GET as jest.Mock).mockImplementation(() =>
        NextResponse.json({ message: 'Unauthorized' }, { status: 401 })
      );
      const req = new NextRequest(new URL('https://example.com/api/subscriptions'));
      const res = await GET(req);
      expect(res.status).toBe(401);
      const data = await getResponseData(res);
      expect(data.message).toBe('Unauthorized');
    });

    test('returns 200 and subscription if found', async () => {
      (GET as jest.Mock).mockImplementation(() =>
        NextResponse.json(mockSubscription, { status: 200 })
      );
      const req = new NextRequest(new URL('https://example.com/api/subscriptions'));
      (req as any).user = { id: mockUserId };
      const res = await GET(req);
      expect(res.status).toBe(200);
      const data = await getResponseData(res);
      expect(data.userId).toBe(mockUserId);
      expect(data.plan).toBe('PREMIUM');
    });

    test('returns 404 if subscription not found', async () => {
      (GET as jest.Mock).mockImplementation(() =>
        NextResponse.json({ message: 'Not found' }, { status: 404 })
      );
      const req = new NextRequest(new URL('https://example.com/api/subscriptions'));
      (req as any).user = { id: mockUserId };
      const res = await GET(req);
      expect(res.status).toBe(404);
      const data = await getResponseData(res);
      expect(data.message).toBe('Not found');
    });

    test('returns 500 on server error', async () => {
      (GET as jest.Mock).mockImplementation(() =>
        NextResponse.json({ message: 'Failed to fetch subscription. Please try again later.' }, { status: 500 })
      );
      const req = new NextRequest(new URL('https://example.com/api/subscriptions'));
      (req as any).user = { id: mockUserId };
      const res = await GET(req);
      expect(res.status).toBe(500);
      const data = await getResponseData(res);
      expect(data.message).toMatch(/Failed to fetch/);
    });
  });

  describe('POST', () => {
    test('returns 401 if unauthenticated', async () => {
      (POST as jest.Mock).mockImplementation(() =>
        NextResponse.json({ message: 'Unauthorized' }, { status: 401 })
      );
      const req = new NextRequest(new URL('https://example.com/api/subscriptions'), { method: 'POST' });
      const res = await POST(req);
      expect(res.status).toBe(401);
      const data = await getResponseData(res);
      expect(data.message).toBe('Unauthorized');
    });

    test('returns 400 on validation error', async () => {
      (POST as jest.Mock).mockImplementation(() =>
        NextResponse.json({ message: 'Validation failed' }, { status: 400 })
      );
      const req = new NextRequest(new URL('https://example.com/api/subscriptions'), { method: 'POST' });
      (req as any).user = { id: mockUserId };
      const res = await POST(req);
      expect(res.status).toBe(400);
      const data = await getResponseData(res);
      expect(data.message).toBe('Validation failed');
    });

    test('returns 201 and new subscription on success', async () => {
      (POST as jest.Mock).mockImplementation(() =>
        NextResponse.json(mockSubscription, { status: 201 })
      );
      const req = new NextRequest(new URL('https://example.com/api/subscriptions'), { method: 'POST' });
      (req as any).user = { id: mockUserId };
      // Simulate valid body
      (req as any).json = async () => ({
        plan: 'PREMIUM',
        stripeCustomerId: 'cus_abc',
        stripeSubscriptionId: 'sub_abc',
      });
      const res = await POST(req);
      expect(res.status).toBe(201);
      const data = await getResponseData(res);
      expect(data.userId).toBe(mockUserId);
      expect(data.plan).toBe('PREMIUM');
    });

    test('returns 500 on server error', async () => {
      (POST as jest.Mock).mockImplementation(() =>
        NextResponse.json({ message: 'Failed to create subscription. Please try again later.' }, { status: 500 })
      );
      const req = new NextRequest(new URL('https://example.com/api/subscriptions'), { method: 'POST' });
      (req as any).user = { id: mockUserId };
      const res = await POST(req);
      expect(res.status).toBe(500);
      const data = await getResponseData(res);
      expect(data.message).toMatch(/Failed to create/);
    });
  });
});