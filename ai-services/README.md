# VocaHire AI Microservices Suite

This directory contains the AI microservices for the VocaHire platform, which wrap external AI provider APIs and provide standardized interfaces for the main application.

## Architecture Overview

The AI services follow a microservice architecture with:
- Internal-only access (private network)
- Hybrid communication (WebSockets + REST)
- Shared type definitions
- Consistent error handling and response formats
- Health checks and monitoring

```
ai-services/
├── shared/               # Shared type definitions
├── transcription-service/ # Speech-to-text functionality 
├── sentiment-service/    # Sentiment & emotion analysis
└── analytics-service/    # Interview analytics
```

## Microservices

### 1. Transcription Service

Provides speech-to-text functionality with:
- Real-time transcription via WebSockets
- Async file-based transcription via REST
- Filler word detection and speech pacing metrics

**Key Endpoints:**
- WebSocket: `ws://ai-internal/v1/transcription/stream`
- REST: `POST /v1/transcription/jobs`
- REST: `GET /v1/transcription/jobs/{job_id}`

### 2. Sentiment Analysis Service

Analyzes emotion and sentiment from interview transcripts:
- REST-based async analysis
- Overall sentiment classification (positive, negative, neutral, mixed)
- Granular emotion detection (happy, nervous, confident, etc.)

**Key Endpoints:**
- REST: `POST /v1/sentiment/jobs`
- REST: `GET /v1/sentiment/jobs/{job_id}`

### 3. Interview Analytics Service

Provides advanced interview metrics and feedback:
- Speaking time analysis
- Interruption detection
- Filler word frequency analysis
- Custom feedback generation

**Key Endpoints:**
- REST: `POST /v1/analytics/jobs`
- REST: `GET /v1/analytics/jobs/{job_id}`

## Common Features

- **Versioned APIs**: All endpoints are prefixed with `/v1/` for future compatibility
- **Authentication**: API keys or mTLS for service-to-service auth
- **Rate Limiting**: Configurable with standard 429 responses
- **Health Checks**: `GET /v1/health` endpoints for monitoring
- **Async Jobs**: Support for long-running processes with callbacks
- **Webhooks**: Optional callbacks when async jobs are completed

## Integration with VocaHire Platform

The microservices integrate with the main VocaHire platform in two ways:

1. **Real-time Processing**: 
   - Streaming server forwards WebSocket audio to Transcription Service
   - Transcription results are sent back to the streaming server
   - User receives immediate transcription

2. **Post-Interview Analysis**:
   - Recorded interviews are processed as files by Transcription Service
   - Transcripts are sent to Sentiment and Analytics Services
   - Results are stored and presented in the Next.js application

## Development

Each service has its own README with specific setup instructions. To run all services:

```bash
# Install dependencies for all services
cd shared && npm install
cd ../transcription-service && npm install
cd ../sentiment-service && npm install
cd ../analytics-service && npm install

# Start all services (in separate terminals)
cd transcription-service && npm run dev
cd sentiment-service && npm run dev
cd analytics-service && npm run dev
```

## Production Deployment

The services are designed to be deployed as containerized applications, with:
- Individual scaling based on load
- Service discovery via environment variables or DNS
- Centralized logging and monitoring
- Secret management for API keys

See each service's README for specific deployment instructions.