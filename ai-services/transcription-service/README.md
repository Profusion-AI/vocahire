# VocaHire Transcription Service

This microservice provides speech-to-text transcription capabilities for the VocaHire platform, supporting both real-time and asynchronous transcription workflows.

## Features

- Real-time speech-to-text via WebSockets
- Asynchronous file-based transcription via REST API
- Identification of filler words and speech pacing metrics
- Webhook callbacks for async job completion
- Health checks and monitoring endpoints
- Rate limiting and security features

## API Reference

### WebSocket API (Real-Time)

- **Endpoint:** `ws://ai-internal/v1/transcription/stream`
- **Authentication:** `Authorization: Bearer <token>`

The WebSocket API allows for real-time audio streaming and transcription. Clients first establish a WebSocket connection, send a start message with session details, then stream binary audio frames.

### REST API (Async)

#### Create Transcription Job
- **POST** `/v1/transcription/jobs`
- Creates an asynchronous transcription job for an audio file

#### Get Transcription Results
- **GET** `/v1/transcription/jobs/{job_id}`
- Retrieves the status and results of a transcription job

#### Cancel Job
- **POST** `/v1/transcription/jobs/{job_id}/cancel`
- Cancels a queued or in-progress transcription job

## Configuration

Copy `.env.example` to `.env` and configure the following variables:

```
PORT=5001
NODE_ENV=development
API_VERSION=v1
JWT_SECRET=your_jwt_secret_here
API_KEY=your_api_key_here
OPENAI_API_KEY=your_openai_api_key_here
```

## Installation

```bash
# Install dependencies
npm install

# Build TypeScript
npm run build

# Start the service
npm start

# Development mode with auto-reload
npm run dev
```

## Integration with Streaming Server

This service can be directly integrated with the VocaHire streaming server:

1. The streaming server forwards WebSocket audio frames to this service
2. This service performs real-time transcription
3. Transcription results are sent back to the streaming server
4. The streaming server relays results to the client

## Technology Stack

- Node.js with TypeScript
- Express for REST API
- WebSocket (ws) for real-time streaming
- External AI provider integration (OpenAI/Whisper)