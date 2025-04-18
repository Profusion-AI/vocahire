# Stage 1: Builder
FROM node:18-alpine as builder
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build

# Stage 2: Production
FROM node:18-alpine
WORKDIR /app

# Create non-root user and group
RUN addgroup -S nodejs && adduser -S nodejs -G nodejs
COPY --from=builder /app /app
RUN chown -R nodejs:nodejs /app

ENV NODE_ENV=production

USER nodejs

EXPOSE 3005

HEALTHCHECK --interval=30s --timeout=10s --start-period=10s --retries=3 \
  CMD wget --no-verbose --tries=1 --spider http://localhost:3005/health || exit 1

CMD ["node", "dist/index.js"]