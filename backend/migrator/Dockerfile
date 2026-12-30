# Multi-stage Docker build for @sms/migrator (One-shot Control Plane + Fleet School DB migrator)
FROM node:22-alpine AS base
RUN corepack enable && corepack prepare pnpm@12.21.0 --activate
WORKDIR /app

FROM base AS pruner
COPY . .
RUN npx turbo prune @sms/migrator --docker

FROM base AS builder
COPY --from=pruner /app/out/json/ .
RUN pnpm install --frozen-lockfile
COPY --from=pruner /app/out/full/ .
RUN pnpm --filter @sms/migrator... build

FROM node:22-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
USER node

COPY --chown=node:node --from=builder /app/node_modules ./node_modules
COPY --chown=node:node --from=builder /app/packages ./packages
COPY --chown=node:node --from=builder /app/backend/migrator/package.json ./backend/migrator/package.json
COPY --chown=node:node --from=builder /app/backend/migrator/node_modules ./backend/migrator/node_modules
COPY --chown=node:node --from=builder /app/backend/migrator/dist ./backend/migrator/dist

CMD ["node", "backend/migrator/dist/index.js", "all"]
