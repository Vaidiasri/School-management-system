# Multi-stage Docker build for @sms/api (Node.js 22 + Express 5)
FROM node:22-alpine AS base
RUN apk add --no-cache tini && corepack enable && corepack prepare pnpm@12.21.0 --activate
WORKDIR /app

FROM base AS pruner
COPY . .
RUN npx turbo prune @sms/api --docker

FROM base AS builder
COPY --from=pruner /app/out/json/ .
RUN pnpm install --frozen-lockfile
COPY --from=pruner /app/out/full/ .
RUN pnpm --filter @sms/api... build

FROM node:22-alpine AS runner
RUN apk add --no-cache tini
WORKDIR /app
ENV NODE_ENV=production
USER node

COPY --chown=node:node --from=builder /app/node_modules ./node_modules
COPY --chown=node:node --from=builder /app/packages ./packages
COPY --chown=node:node --from=builder /app/backend/api/package.json ./backend/api/package.json
COPY --chown=node:node --from=builder /app/backend/api/node_modules ./backend/api/node_modules
COPY --chown=node:node --from=builder /app/backend/api/dist ./backend/api/dist

EXPOSE 4000
HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD wget -qO- http://localhost:4000/health/live || exit 1

ENTRYPOINT ["/sbin/tini", "--"]
CMD ["node", "backend/api/dist/server.js"]
