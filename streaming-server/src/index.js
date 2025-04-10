/**
 * VocaHire WebSocket Streaming Server
 * Handles real-time audio streaming for interview sessions
 */

const http = require('http');
const WebSocket = require('ws');
const express = require('express');
const dotenv = require('dotenv');

// Load custom modules
const sessionManager = require('./sessionManager');
const authUtils = require('./authUtils');
const audioUtils = require('./audioUtils');

// Load environment variables
dotenv.config();

// Server configuration
const PORT = process.env.STREAMING_PORT || 3002;
const PING_INTERVAL = parseInt(process.env.WS_PING_INTERVAL || 30000);
const PING_TIMEOUT = parseInt(process.env.WS_PING_TIMEOUT || 10000);

// Create express app and HTTP server
const app = express();
const server = http.createServer(app);
const wss = new WebSocket.Server({ server });

// Store audio buffers for each connection
const audioBuffers = new Map();

// Basic health check endpoint
app.get('/health', (req, res) => {
  res.status(200).json({ 
    status: 'ok',
    uptime: process.uptime(),
    timestamp: new Date().toISOString()
  });
});

// Status endpoint with session info (protected in a real app)
app.get('/status', (req, res) => {
  const sessions = sessionManager.getActiveSessions();
  const status = {
    sessions: Array.from(sessions.keys()).map(sessionId => {
      const session = sessions.get(sessionId);
      return {
        sessionId,
        participants: session.participants.size,
        startTime: new Date(session.startTime).toISOString(),
        status: session.status
      };
    }),
    connections: wss.clients.size
  };
  res.status(200).json(status);
});

// WebSocket connection handler
wss.on('connection', (ws, req) => {
  console.log('New WebSocket connection established');
  
  // Set up connection properties
  ws.isAlive = true;
  ws.isAuthenticated = false;
  
  // Handle ping-pong for connection health check
  ws.on('pong', () => {
    ws.isAlive = true;
  });
  
  // Handle incoming messages
  ws.on('message', (message) => {
    try {
      // Check if message is binary (audio data) or text (control message)
      if (message instanceof Buffer) {
        // Only process audio data from authenticated connections
        if (!ws.isAuthenticated) {
          console.warn('Received audio data from unauthenticated connection');
          return;
        }
        
        // Get connection info
        const connectionInfo = sessionManager.getConnectionInfo(ws);
        if (!connectionInfo) {
          console.warn('Received audio data from unknown connection');
          return;
        }
        
        const { sessionId, userId } = connectionInfo;
        
        // Process the audio chunk
        const processedAudio = audioUtils.processAudioChunk(message);
        
        // Get or create audio buffer for this user
        if (!audioBuffers.has(userId)) {
          audioBuffers.set(userId, audioUtils.createAudioBuffer(userId, sessionId));
        }
        
        const audioBuffer = audioBuffers.get(userId);
        const completeBuffer = audioBuffer.addChunk(processedAudio);
        
        // Broadcast the audio data to session participants
        sessionManager.broadcastToSession(sessionId, userId, processedAudio);
        
        return;
      }
      
      // Parse and handle text control messages
      const data = JSON.parse(message.toString());
      
      // Handle different message types
      switch (data.type) {
        case 'auth':
          // Authenticate the connection
          const decoded = authUtils.authenticateToken(data.token);
          if (!decoded) {
            ws.send(JSON.stringify({ 
              type: 'error', 
              message: 'Authentication failed' 
            }));
            ws.close();
            return;
          }
          
          // Mark as authenticated and store user info
          ws.isAuthenticated = true;
          ws.userId = decoded.userId || decoded.sub;
          
          // Send authentication success response
          ws.send(JSON.stringify({ 
            type: 'auth', 
            status: 'success',
            userId: ws.userId
          }));
          break;
          
        case 'join-session':
          // Join an interview session room
          if (!ws.isAuthenticated) {
            ws.send(JSON.stringify({ 
              type: 'error', 
              message: 'Authentication required before joining a session' 
            }));
            return;
          }
          
          const { sessionId, userRole } = data;
          
          if (!sessionId || !userRole) {
            ws.send(JSON.stringify({ 
              type: 'error', 
              message: 'Missing required session parameters' 
            }));
            return;
          }
          
          const success = sessionManager.joinSession(sessionId, ws, ws.userId, userRole);
          
          if (success) {
            ws.send(JSON.stringify({ 
              type: 'join-session', 
              status: 'success',
              sessionId
            }));
            
            // Notify other participants
            const session = sessionManager.getSessionInfo(sessionId);
            if (session) {
              // Broadcast join notification
              sessionManager.broadcastToSession(
                sessionId, 
                ws.userId, 
                JSON.stringify({
                  type: 'participant-joined',
                  userId: ws.userId,
                  userRole
                })
              );
            }
          } else {
            ws.send(JSON.stringify({ 
              type: 'error', 
              message: 'Failed to join session' 
            }));
          }
          break;
          
        case 'start-stream':
          // Handle stream start request
          if (!ws.isAuthenticated) {
            ws.send(JSON.stringify({ 
              type: 'error', 
              message: 'Authentication required' 
            }));
            return;
          }
          
          const connInfo = sessionManager.getConnectionInfo(ws);
          if (!connInfo) {
            ws.send(JSON.stringify({ 
              type: 'error', 
              message: 'Not in a session' 
            }));
            return;
          }
          
          console.log(`User ${connInfo.userId} started streaming in session ${connInfo.sessionId}`);
          
          // Create a new audio buffer for this stream
          if (audioBuffers.has(connInfo.userId)) {
            audioBuffers.get(connInfo.userId).clear();
          } else {
            audioBuffers.set(
              connInfo.userId, 
              audioUtils.createAudioBuffer(connInfo.userId, connInfo.sessionId)
            );
          }
          
          // Notify other participants
          sessionManager.broadcastToSession(
            connInfo.sessionId, 
            connInfo.userId, 
            JSON.stringify({
              type: 'stream-started',
              userId: connInfo.userId,
              userRole: connInfo.userRole
            })
          );
          
          // Acknowledge start stream
          ws.send(JSON.stringify({ 
            type: 'start-stream', 
            status: 'success' 
          }));
          break;
          
        case 'end-stream':
          // Handle stream end request
          if (!ws.isAuthenticated) {
            ws.send(JSON.stringify({ 
              type: 'error', 
              message: 'Authentication required' 
            }));
            return;
          }
          
          const streamInfo = sessionManager.getConnectionInfo(ws);
          if (!streamInfo) {
            ws.send(JSON.stringify({ 
              type: 'error', 
              message: 'Not in a session' 
            }));
            return;
          }
          
          console.log(`User ${streamInfo.userId} ended streaming in session ${streamInfo.sessionId}`);
          
          // Clear the audio buffer
          if (audioBuffers.has(streamInfo.userId)) {
            audioBuffers.get(streamInfo.userId).clear();
          }
          
          // Notify other participants
          sessionManager.broadcastToSession(
            streamInfo.sessionId, 
            streamInfo.userId, 
            JSON.stringify({
              type: 'stream-ended',
              userId: streamInfo.userId,
              userRole: streamInfo.userRole
            })
          );
          
          // Acknowledge end stream
          ws.send(JSON.stringify({ 
            type: 'end-stream', 
            status: 'success' 
          }));
          break;
          
        case 'leave-session':
          // Handle session leave request
          if (!ws.isAuthenticated) {
            ws.send(JSON.stringify({ 
              type: 'error', 
              message: 'Authentication required' 
            }));
            return;
          }
          
          const leaveInfo = sessionManager.leaveSession(ws);
          if (leaveInfo) {
            // Notify other participants
            sessionManager.broadcastToSession(
              leaveInfo.sessionId, 
              leaveInfo.userId, 
              JSON.stringify({
                type: 'participant-left',
                userId: leaveInfo.userId,
                userRole: leaveInfo.userRole
              })
            );
            
            // Clear the audio buffer
            if (audioBuffers.has(leaveInfo.userId)) {
              audioBuffers.delete(leaveInfo.userId);
            }
            
            // Acknowledge leave session
            ws.send(JSON.stringify({ 
              type: 'leave-session', 
              status: 'success' 
            }));
          } else {
            ws.send(JSON.stringify({ 
              type: 'error', 
              message: 'Not in a session' 
            }));
          }
          break;
          
        default:
          ws.send(JSON.stringify({ 
            type: 'error', 
            message: 'Unknown message type' 
          }));
      }
    } catch (error) {
      console.error('Error processing message:', error);
      ws.send(JSON.stringify({ 
        type: 'error', 
        message: 'Error processing message' 
      }));
    }
  });
  
  // Handle connection close
  ws.on('close', () => {
    console.log('WebSocket connection closed');
    
    // Clean up session and audio buffer
    const connectionInfo = sessionManager.getConnectionInfo(ws);
    if (connectionInfo) {
      // Clean up audio buffer
      if (audioBuffers.has(connectionInfo.userId)) {
        audioBuffers.delete(connectionInfo.userId);
      }
      
      // Leave session and notify others
      sessionManager.leaveSession(ws);
    }
  });
  
  // Handle connection errors
  ws.on('error', (error) => {
    console.error('WebSocket error:', error);
    
    // Clean up session and audio buffer
    const connectionInfo = sessionManager.getConnectionInfo(ws);
    if (connectionInfo && audioBuffers.has(connectionInfo.userId)) {
      audioBuffers.delete(connectionInfo.userId);
    }
    
    sessionManager.leaveSession(ws);
  });
});

// Connection health check interval
const pingInterval = setInterval(() => {
  wss.clients.forEach((ws) => {
    if (!ws.isAlive) {
      // Terminate dead connections
      console.log('Terminating inactive connection');
      return ws.terminate();
    }
    
    // Mark as inactive for next check
    ws.isAlive = false;
    ws.ping();
  });
}, PING_INTERVAL);

// Start the server
server.listen(PORT, () => {
  console.log(`WebSocket streaming server running on port ${PORT}`);
  console.log(`Health check: http://localhost:${PORT}/health`);
  console.log(`Status endpoint: http://localhost:${PORT}/status`);
});

// Graceful shutdown
process.on('SIGINT', () => {
  console.log('Server shutting down...');
  
  // Stop the ping interval
  clearInterval(pingInterval);
  
  // Close all connections
  wss.clients.forEach((client) => {
    client.close();
  });
  
  // Clear session data
  sessionManager.cleanupAllSessions();
  audioBuffers.clear();
  
  server.close(() => {
    console.log('Server closed');
    process.exit(0);
  });
});