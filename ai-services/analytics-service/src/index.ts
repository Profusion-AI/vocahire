import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import dotenv from 'dotenv';
import winston from 'winston';

// Load environment variables
dotenv.config();

// Import routes
import analyticsRoutes from './routes/analyticsRoutes';
import healthRoutes from './routes/healthRoutes';

// Import middlewares
import { errorHandler } from './middlewares/errorHandler';
import { rateLimiter } from './middlewares/rateLimiter';
import { authenticate } from './middlewares/authMiddleware';

// Setup logger
const logger = winston.createLogger({
  level: process.env.LOG_LEVEL || 'info',
  format: winston.format.combine(
    winston.format.timestamp(),
    winston.format.json()
  ),
  defaultMeta: { service: 'analytics-service' },
  transports: [
    new winston.transports.Console(),
    new winston.transports.File({ filename: 'error.log', level: 'error' }),
    new winston.transports.File({ filename: 'combined.log' })
  ]
});

// Create Express app
const app = express();
const port = process.env.PORT || 5003;

// Apply middleware
app.use(helmet());
app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use(morgan('combined'));

// Version prefix for all routes
const apiVersion = process.env.API_VERSION || 'v1';
const apiBaseUrl = `/${apiVersion}`;

// Apply rate limiting
app.use(rateLimiter);

// Apply authentication to all API routes except health checks
app.use(`${apiBaseUrl}/health`, healthRoutes);
app.use(`${apiBaseUrl}`, authenticate, analyticsRoutes);

// Error handling middleware
app.use(errorHandler);

// Start server
app.listen(port, () => {
  logger.info(`Interview Analytics service listening on port ${port}`);
  logger.info(`API base URL: ${apiBaseUrl}`);
});

// Handle graceful shutdown
process.on('SIGTERM', () => {
  logger.info('SIGTERM signal received: closing server');
  process.exit(0);
});

export default app;