import { Router } from 'express';
import os from 'os';

const router = Router();

/**
 * Health check endpoint for monitoring and service discovery
 */
router.get('/', (req, res) => {
  // Get service uptime in seconds
  const uptime = process.uptime();
  
  // Get package.json version
  const { version } = require('../../package.json');
  
  // Gather health information
  const healthInfo = {
    status: 'ok',
    uptime_seconds: Math.floor(uptime),
    version,
    details: {
      hostname: os.hostname(),
      memory: {
        total: os.totalmem(),
        free: os.freemem()
      },
      cpu_load: os.loadavg(),
      node_version: process.version
    }
  };
  
  // Respond with health information
  res.status(200).json(healthInfo);
});

export default router;