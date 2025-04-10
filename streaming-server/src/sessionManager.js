/**
 * Session Manager for WebSocket streaming
 * Handles session creation, joining, leaving, and participant management
 */

const WebSocket = require('ws');

// In-memory storage for active sessions/rooms
const activeSessions = new Map();
// In-memory storage for active connections
const activeConnections = new Map();

/**
 * Create or join an interview session room
 * @param {string} sessionId - The interview session ID
 * @param {Object} connection - The WebSocket connection
 * @param {string} userId - The user ID
 * @param {string} userRole - The user role (interviewer/interviewee)
 * @returns {boolean} - Success status
 */
const joinSession = (sessionId, connection, userId, userRole) => {
  if (!activeSessions.has(sessionId)) {
    // Create new session if it doesn't exist
    activeSessions.set(sessionId, {
      participants: new Map(),
      startTime: Date.now(),
      status: 'active'
    });
    console.log(`New session created: ${sessionId}`);
  }
  
  const session = activeSessions.get(sessionId);
  
  // Add user to session
  session.participants.set(userId, {
    connection,
    userRole,
    joinTime: Date.now()
  });
  
  // Associate connection with session and user info
  activeConnections.set(connection, {
    sessionId,
    userId,
    userRole
  });
  
  console.log(`User ${userId} (${userRole}) joined session ${sessionId}`);
  return true;
};

/**
 * Leave an interview session room
 * @param {Object} connection - The WebSocket connection
 * @returns {Object|null} - Session info if existed, null otherwise
 */
const leaveSession = (connection) => {
  if (!activeConnections.has(connection)) {
    return null;
  }
  
  const connectionInfo = activeConnections.get(connection);
  const { sessionId, userId, userRole } = connectionInfo;
  activeConnections.delete(connection);
  
  if (!activeSessions.has(sessionId)) {
    return null;
  }
  
  const session = activeSessions.get(sessionId);
  session.participants.delete(userId);
  
  console.log(`User ${userId} (${userRole}) left session ${sessionId}`);
  
  // Clean up empty sessions
  if (session.participants.size === 0) {
    activeSessions.delete(sessionId);
    console.log(`Session closed: ${sessionId}`);
  }
  
  return connectionInfo;
};

/**
 * Broadcast a message to all participants in a session except the sender
 * @param {string} sessionId - The session ID
 * @param {string} senderId - The sender's user ID
 * @param {string|Buffer} message - The message to broadcast
 */
const broadcastToSession = (sessionId, senderId, message) => {
  if (!activeSessions.has(sessionId)) {
    return;
  }
  
  const session = activeSessions.get(sessionId);
  
  // Send message to all participants except the sender
  for (const [userId, participant] of session.participants.entries()) {
    if (userId !== senderId && participant.connection.readyState === WebSocket.OPEN) {
      participant.connection.send(message);
    }
  }
};

/**
 * Get all active sessions
 * @returns {Map} - Map of active sessions
 */
const getActiveSessions = () => {
  return activeSessions;
};

/**
 * Get connection info for a WebSocket connection
 * @param {Object} connection - The WebSocket connection
 * @returns {Object|null} - Connection info or null if not found
 */
const getConnectionInfo = (connection) => {
  return activeConnections.get(connection) || null;
};

/**
 * Get session info
 * @param {string} sessionId - The session ID
 * @returns {Object|null} - Session info or null if not found
 */
const getSessionInfo = (sessionId) => {
  return activeSessions.get(sessionId) || null;
};

/**
 * Clean up all sessions and connections
 */
const cleanupAllSessions = () => {
  activeSessions.clear();
  activeConnections.clear();
  console.log('All sessions and connections cleaned up');
};

module.exports = {
  joinSession,
  leaveSession,
  broadcastToSession,
  getActiveSessions,
  getConnectionInfo,
  getSessionInfo,
  cleanupAllSessions
};