import { WebSocketServer, WebSocket } from 'ws';
import { IncomingMessage } from 'http';
import { Logger } from 'winston';
import jwt from 'jsonwebtoken';
import {
  TranscriptionMessage,
  TranscriptionStartMessage,
  TranscriptionResponseMessage,
  TranscriptionErrorMessage
<<<<<<< HEAD
} from '../../../shared/types/transcription';
=======
} from '@shared/transcription';
>>>>>>> 89fe35bd9ec62ed9401cb176a2f5c6874488bfcf

// WebSocket client information
interface Client {
  ws: WebSocket;
  userId?: string;
  sessionId?: string;
  isAuthenticated: boolean;
}

/**
 * Setup WebSocket handlers for real-time transcription
 */
export const setupWebSocketHandlers = (wss: WebSocketServer, logger: Logger) => {
  // Store connected clients
  const clients: Map<WebSocket, Client> = new Map();

  // Connection event
  wss.on('connection', (ws: WebSocket, req: IncomingMessage) => {
    logger.info('New WebSocket connection established');
    
    // Initialize client state
    clients.set(ws, {
      ws,
      isAuthenticated: false
    });

    // Handle incoming messages
    ws.on('message', async (data: Buffer) => {
      try {
        // Check if it's a binary audio frame
        if (data instanceof Buffer && data.length > 0) {
          handleAudioFrame(ws, data, clients, logger);
          return;
        }

        // Parse JSON message
        const messageText = data.toString();
        const message = JSON.parse(messageText) as TranscriptionMessage;
        
        switch (message.type) {
          case 'start':
            handleStartMessage(ws, message as TranscriptionStartMessage, clients, logger);
            break;
          
          default:
            sendError(
              ws, 
              `Unsupported message type: ${message.type}`, 
              400, 
              logger
            );
        }
      } catch (err) {
        logger.error('Error handling WebSocket message:', err);
        sendError(
          ws, 
          'Invalid message format', 
          400, 
          logger
        );
      }
    });

    // Handle connection close
    ws.on('close', () => {
      logger.info('WebSocket connection closed');
      clients.delete(ws);
    });

    // Handle errors
    ws.on('error', (err) => {
      logger.error('WebSocket error:', err);
      clients.delete(ws);
    });

    // Setup ping/pong for connection health monitoring
    const pingInterval = parseInt(process.env.WS_PING_INTERVAL || '30000');
    const pingTimeout = parseInt(process.env.WS_PING_TIMEOUT || '10000');
    
    const pingTimer = setInterval(() => {
      if (ws.readyState === WebSocket.OPEN) {
        let isAlive = false;
        
        // Set timeout to close connection if pong not received
        const timeoutTimer = setTimeout(() => {
          if (!isAlive) {
            logger.warn('WebSocket ping timeout, closing connection');
            clearInterval(pingTimer);
            ws.terminate();
            clients.delete(ws);
          }
        }, pingTimeout);
        
        // Listen for pong once
        ws.once('pong', () => {
          isAlive = true;
          clearTimeout(timeoutTimer);
        });
        
        // Send ping
        ws.ping();
      } else {
        // Connection already closed
        clearInterval(pingTimer);
        clients.delete(ws);
      }
    }, pingInterval);
  });
};

/**
 * Handle start transcription message
 */
const handleStartMessage = (
  ws: WebSocket, 
  message: TranscriptionStartMessage, 
  clients: Map<WebSocket, Client>,
  logger: Logger
) => {
  // Update client session info
  const client = clients.get(ws);
  if (client) {
    client.sessionId = message.session_id;
    client.userId = message.metadata.user_id;
    
    // In production, verify authentication and authorization here
    client.isAuthenticated = true;
    
    logger.info(`Client started transcription for session ${message.session_id}`);
    
    // Send success response
    sendTranscriptionResponse(
      ws,
      message.session_id,
      "Transcription started. Start speaking or sending audio.",
      false,
      Date.now(),
      logger
    );
  }
};

/**
 * Handle incoming audio frame
 * This is a mock implementation that would connect to OpenAI/Whisper or another AI provider in production
 */
const handleAudioFrame = (
  ws: WebSocket, 
  data: Buffer, 
  clients: Map<WebSocket, Client>,
  logger: Logger
) => {
  const client = clients.get(ws);
  
  if (!client) {
    logger.error('Received audio from unknown client');
    return;
  }
  
  if (!client.isAuthenticated) {
    logger.warn('Received audio from unauthenticated client');
    sendError(ws, 'Authentication required', 401, logger);
    return;
  }
  
  if (!client.sessionId) {
    logger.warn('Received audio without session initialization');
    sendError(ws, 'Session not initialized', 400, logger);
    return;
  }
  
  // In a real implementation, forward this audio chunk to the AI transcription service
  // For this mock, we'll just echo a fake transcription after random data size
  
  if (data.length > 1000 && Math.random() > 0.7) {
    const mockTexts = [
      "Hello, I'm here for the interview.",
      "Thank you for the opportunity to speak with you today.",
      "I have several years of experience in this field.",
      "I believe my skills align well with what you're looking for."
    ];
    
    const randomText = mockTexts[Math.floor(Math.random() * mockTexts.length)];
    
    // Sometimes send a partial transcript
    const isFinal = Math.random() > 0.3;
    
    sendTranscriptionResponse(
      ws,
      client.sessionId,
      randomText,
      isFinal,
      Date.now(),
      logger
    );
  }
};

/**
 * Send a transcription response to the client
 */
const sendTranscriptionResponse = (
  ws: WebSocket,
  sessionId: string,
  text: string,
  isFinal: boolean,
  timestamp: number,
  logger: Logger
) => {
  const response: TranscriptionResponseMessage = {
    type: 'transcript',
    session_id: sessionId,
    text,
    is_final: isFinal,
    timestamp
  };
  
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(response));
    logger.debug(`Sent transcription response for session ${sessionId}`);
  }
};

/**
 * Send an error message to the client
 */
const sendError = (
  ws: WebSocket,
  message: string,
  code: number,
  logger: Logger
) => {
  const errorResponse: TranscriptionErrorMessage = {
    type: 'error',
    message,
    code
  };
  
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(errorResponse));
    logger.debug(`Sent error: ${message} (${code})`);
  }
};