FROM node:22-alpine AS base
RUN corepack enable && corepack prepare pnpm@12.21.0 --activate
WORKDIR /app

FROM base AS pruner
COPY . .
RUN npx turbo prune @sms/teacher-portal --docker

FROM base AS builder
ARG VITE_API_URL=http://localhost:4000
ENV VITE_API_URL=$VITE_API_URL
COPY --from=pruner /app/out/json/ .
RUN pnpm install --frozen-lockfile
COPY --from=pruner /app/out/full/ .
RUN pnpm --filter @sms/teacher-portal... build

FROM nginx:1.27-alpine AS runner
COPY frontend/teacher-portal/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=builder /app/frontend/teacher-portal/dist /usr/share/nginx/html
EXPOSE 3002
CMD ["nginx", "-g", "daemon off;"]
