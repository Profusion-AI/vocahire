# Stage 1: Builder
FROM node:18-alpine AS builder
# Set working directory to mimic the repository structure for sentiment-service
WORKDIR /app/ai-services/sentiment-service
# Copy the sentiment service package files
COPY ./ai-services/sentiment-service/package*.json ./
# Debug step: print package.json contents to verify the build scripts are present
RUN cat package.json
RUN npm ci
# Copy the sentiment service source files
COPY ./ai-services/sentiment-service/. .
# Create sibling folder for shared types and copy them there
RUN mkdir -p ../shared/types
COPY ./ai-services/shared/types ../shared/types
# Build the sentiment service
RUN npm run build

# Stage 2: Production
FROM node:18-alpine
WORKDIR /app/ai-services/sentiment-service
COPY --from=builder /app/ai-services/sentiment-service ./
COPY --from=builder /app/ai-services/shared ../shared
RUN npm install --omit=dev && \
    addgroup -S nodejs && adduser -S nodejs -G nodejs && \
    chown -R nodejs:nodejs /app/ai-services/sentiment-service
ENV NODE_ENV=production
EXPOSE 3002
HEALTHCHECK CMD wget --quiet --tries=1 --spider http://localhost:3002/health || exit 1
USER nodejs
CMD ["node", "dist/index.js"]
