# Stage 1: Builder
FROM node:18-alpine AS builder
# Set working directory to mimic the monorepo layout
WORKDIR /app/ai-services/transcription-service
# Copy service package files
COPY ./ai-services/transcription-service/package*.json ./
RUN npm ci
# Copy service source files
COPY ./ai-services/transcription-service/. .
# Create sibling folder for shared types and copy them there
RUN mkdir -p ../shared/types
COPY ./ai-services/shared/types ../shared/types
# Debug: list shared types to confirm proper placement
RUN ls -l ../shared/types
# Build the service
RUN npm run build

# Stage 2: Production
FROM node:18-alpine
WORKDIR /app/ai-services/transcription-service
COPY --from=builder /app/ai-services/transcription-service ./
COPY --from=builder /app/ai-services/shared ../shared
RUN npm install --omit=dev && \
    addgroup -S nodejs && adduser -S nodejs -G nodejs && \
    chown -R nodejs:nodejs /app/ai-services/transcription-service
ENV NODE_ENV=production
EXPOSE 3004
HEALTHCHECK CMD wget --quiet --tries=1 --spider http://localhost:3004/health || exit 1
USER nodejs
CMD ["node", "dist/index.js"]
