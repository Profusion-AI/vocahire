import { Router, Request, Response, NextFunction } from 'express';
import { getAgentRouting } from '../services/agentService';
import { getCoachingContent } from '../services/responsesService';

const router = Router();

// POST /coaching endpoint to process coaching queries
router.post('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { query } = req.body;
    if (!query) {
      return res.status(400).json({ error: 'Missing required query parameter' });
    }
    // Get routing information using the Agents SDK integration (placeholder)
    const routingResult = await getAgentRouting(query);
    // Generate coaching content using the Responses API integration (placeholder)
    const coachingContent = await getCoachingContent(query);

    res.status(200).json({
      routing: routingResult,
      content: coachingContent,
    });
  } catch (error) {
    next(error);
  }
});

export default router;