import { NextResponse } from 'next/server';
import { withAuth, AuthenticatedRequest } from '@/middlewareUtils/auth';
import { withAuthValidation } from '@/middlewareUtils/validation';
import { withRateLimit } from '@/middlewareUtils/rateLimit';
import { z } from 'zod';
import { prisma } from '@/utils/prisma';

// POST body validation schema
const subscriptionSchema = z.object({
  plan: z.string().min(1, "Plan is required"),
  stripeCustomerId: z.string().min(1, "Stripe customer ID is required"),
  stripeSubscriptionId: z.string().min(1, "Stripe subscription ID is required"),
}).strict();

// GET handler - Fetch user's subscription details
export const GET = withAuth(
  withRateLimit({ maxRequests: 20, windowMs: 60 * 1000 })(
    async (req: AuthenticatedRequest) => {
      try {
        const userId = req.user!.id;
        const subscription = await prisma.subscription.findUnique({
          where: { userId },
        });
        return NextResponse.json(subscription, { status: 200 });
      } catch (error: unknown) {
        const message =
          typeof error === 'object' && error && 'message' in error
            ? (error as { message: string }).message
            : String(error);
        console.error('Error fetching subscription:', message);
        return NextResponse.json(
          { message: 'Failed to fetch subscription. Please try again later.' },
          { status: 500 }
        );
      }
    }
  )
);

// POST handler - Create a new subscription
export const POST = withAuth(
  withRateLimit({ maxRequests: 10, windowMs: 60 * 1000 })(
    withAuthValidation(subscriptionSchema)(
      async (req: AuthenticatedRequest, data: z.infer<typeof subscriptionSchema>) => {
        try {
          const userId = req.user!.id;
          const { plan, stripeCustomerId, stripeSubscriptionId } = data;
          const newSubscription = await prisma.subscription.create({
            data: {
              userId: userId as string,
              plan,
              stripeCustomerId,
              stripeSubscriptionId,
              status: 'active',
            },
          });
          return NextResponse.json(newSubscription, { status: 201 });
        } catch (error: unknown) {
          const message =
            typeof error === 'object' && error && 'message' in error
              ? (error as { message: string }).message
              : String(error);
          console.error('Error creating subscription:', message);
          return NextResponse.json(
            { message: 'Failed to create subscription. Please try again later.' },
            { status: 500 }
          );
        }
      }
    )
  )
);