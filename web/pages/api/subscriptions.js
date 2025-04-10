import { getServerSession } from "next-auth/next";
import { authOptions } from "../auth/[...nextauth]";
import prisma from "../../../src/generated/prisma"; // Adjust path as necessary

export default async function handler(req, res) {
  const session = await getServerSession(req, res, authOptions);

  if (!session) {
    return res.status(401).json({ message: "Unauthorized" });
  }

  const userId = session.user.id;

  if (req.method === "GET") {
    // Fetch user's subscription details
    const subscription = await prisma.subscription.findUnique({
      where: { userId: userId },
    });
    return res.status(200).json(subscription);
  } else if (req.method === "POST") {
    // Create a new subscription (e.g., after payment)
    const { plan, stripeCustomerId, stripeSubscriptionId } = req.body;
    const newSubscription = await prisma.subscription.create({
      data: {
        userId: userId,
        plan,
        stripeCustomerId,
        stripeSubscriptionId,
        status: "active", // Set initial status
      },
    });
    return res.status(201).json(newSubscription);
  } else {
    return res.status(405).json({ message: "Method not allowed" });
  }
}