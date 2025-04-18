# Stage 1: Builder
FROM node:18-alpine as builder
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
# No build step needed for this service

# Stage 2: Production
FROM node:18-alpine
WORKDIR /app
COPY --from=builder /app .
RUN npm ci --only=production && \
    addgroup -S nodejs && adduser -S nodejs -G nodejs && \
    chown -R nodejs:nodejs /app
ENV NODE_ENV=production
EXPOSE 4000
HEALTHCHECK CMD wget --quiet --tries=1 --spider http://localhost:4000/health || exit 1
USER nodejs
CMD ["node", "index.js"]