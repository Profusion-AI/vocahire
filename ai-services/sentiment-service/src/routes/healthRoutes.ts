import { Router } from 'express';

const router = Router();

/**
 * GET /v1/health
 * Health check endpoint for the sentiment service
 */
router.get('/', (req, res) => {
  res.status(200).json({
    status: 'ok',
    service: 'sentiment-service',
    timestamp: new Date().toISOString(),
    version: process.env.npm_package_version || '1.0.0'
  });
});

/**
 * GET /v1/health/readiness
 * Readiness probe for Kubernetes or other orchestration systems
 */
router.get('/readiness', (req, res) => {
  // Here we can add checks for database connections, external services, etc.
  res.status(200).json({
    status: 'ready',
    checks: {
      // Add specific health checks here as needed
      database: 'ok'
    }
  });
});

/**
 * GET /v1/health/liveness
 * Liveness probe for Kubernetes or other orchestration systems
 */
router.get('/liveness', (req, res) => {
  res.status(200).json({
    status: 'alive',
    uptime: process.uptime(),
    timestamp: new Date().toISOString()
  });
});

export default router;
