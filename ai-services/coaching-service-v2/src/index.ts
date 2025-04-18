// @ts-nocheck

import express from 'express';
import bodyParser from 'body-parser';
import * as http from 'http';
import WebSocket, { Server as WebSocketServer } from 'ws';
import coachingRoutes from './routes/coachingRoutes';
// @ts-ignore: Stub errorHandler module
import { errorHandler } from './services/errorHandler';
// @ts-ignore: Stub followUpQueue module
import followUpQueue from './queue/followUpQueue';
console.debug("errorHandler:", errorHandler);
console.debug("followUpQueue:", followUpQueue);
console.debug("WebSocket imported, typeof:", typeof WebSocket);

const app = express();
const server = http.createServer(app);
const port = process.env.PORT || 3000;

// Middleware
app.use(bodyParser.json());

// Routes
app.use('/coaching', coachingRoutes);

// Global error handling middleware
app.use(errorHandler);

// WebSocket setup for real-time streaming
const wss = new WebSocketServer({ server });
wss.on('connection', (ws: any) => {
  ws.on('message', (message: any) => {
    console.log('Received message:', message);
    // Real-time processing can be added here
  });
  ws.send('WebSocket connection established');
});

// Start server
server.listen(port, () => {
  console.log(`Server listening on port ${port}`);
});

// Process follow-up tasks asynchronously
import type { Job } from 'bull';
followUpQueue.process(async (job: any) => {
  console.debug("Received job:", job);
  console.debug("Type of job.data:", typeof job.data);
  console.log('Processing follow-up task:', job.data);
  // Additional processing logic can be added here
});