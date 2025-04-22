# VocaHire WebSocket Streaming Server

A dedicated WebSocket server for handling real-time audio streaming during VocaHire interview sessions.

## Features

- WebSocket-based real-time audio streaming
- Session/room management for interviews
- JWT authentication for secure connections
- Binary audio data transmission
- Connection health monitoring with ping/pong
- Graceful error handling and connection management

## Requirements

- Node.js 14+ (recommended 16+ for better performance)
- npm or yarn

## Installation

```bash
# Install dependencies
npm install
```

## Configuration

Create a `.env` file in the root directory with the following variables:

```
# WebSocket Server Port
STREAMING_PORT=3002

# JWT Secret (must match your main application's secret)
JWT_SECRET=your_jwt_secret_here

# Optional Connection Settings
WS_PING_INTERVAL=30000
WS_PING_TIMEOUT=10000
```

## Running the Server

### Development Mode

```bash
npm run dev
```

### Production Mode

```bash
npm start
```

## API Reference

The streaming server uses a message-based protocol over WebSocket connections.

### Connection Lifecycle

1. Connect to WebSocket server
2. Authenticate using JWT token
3. Join an interview session
4. Send/receive audio streams
5. Leave session when done
6. Disconnect from server

### Message Types

#### Authentication

```javascript
// Client -> Server: Request authentication
{
  "type": "auth",
  "token": "your.jwt.token.here"
}

// Server -> Client: Authentication response
{
  "type": "auth",
  "status": "success",
  "userId": "user123"
}
```

#### Session Management

```javascript
// Client -> Server: Join session
{
  "type": "join-session",
  "sessionId": "interview-123",
  "userRole": "interviewer" // or "interviewee"
}

// Server -> Client: Join session response
{
  "type": "join-session",
  "status": "success",
  "sessionId": "interview-123"
}

// Server -> Client: Notify when participant joins
{
  "type": "participant-joined",
  "userId": "user456",
  "userRole": "interviewee" 
}

// Client -> Server: Leave session
{
  "type": "leave-session"
}

// Server -> Client: Leave session response
{
  "type": "leave-session",
  "status": "success"
}

// Server -> Client: Notify when participant leaves
{
  "type": "participant-left",
  "userId": "user456",
  "userRole": "interviewee"
}
```

#### Audio Streaming

```javascript
// Client -> Server: Start streaming notification
{
  "type": "start-stream"
}

// Server -> Client: Start stream acknowledgment
{
  "type": "start-stream",
  "status": "success"
}

// Server -> Client: Notify when participant starts streaming
{
  "type": "stream-started",
  "userId": "user456",
  "userRole": "interviewee"
}

// Client -> Server: Send audio data
// Binary data transmitted directly

// Client -> Server: End streaming notification
{
  "type": "end-stream"
}

// Server -> Client: End stream acknowledgment
{
  "type": "end-stream",
  "status": "success"
}

// Server -> Client: Notify when participant stops streaming
{
  "type": "stream-ended",
  "userId": "user456",
  "userRole": "interviewee"
}
```

#### Error Handling

```javascript
// Server -> Client: Error notification
{
  "type": "error",
  "message": "Error message here"
}
```

## Testing

A test client is included to help verify the server's functionality:

1. Start the streaming server
2. Open `test-client.html` in a browser
3. Use the interface to connect, authenticate, join sessions, and test audio streaming

You can use multiple browser windows to test participant interactions.

## Integration with the VocaHire Platform

This streaming server is designed to work with the VocaHire Next.js application. Integration steps:

1. Ensure the Next.js application has the WebSocket client utilities
2. Share the same JWT secret between applications
3. Generate session IDs in the main application and share them with the streaming server
4. Handle binary audio data appropriately on both client and server

## Project Structure

```
streaming-server/
├── src/
│   ├── index.js         # Main server entry point
│   ├── audioUtils.js    # Audio processing utilities
│   ├── authUtils.js     # Authentication utilities
│   └── sessionManager.js # Session management
├── .env                 # Environment configuration
├── package.json         # Dependencies and scripts
├── test-client.html     # Browser-based test client
└── README.md            # This documentation
```

## License

ISC