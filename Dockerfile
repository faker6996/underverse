# Stage 1: base
FROM node:22-alpine AS base
WORKDIR /app

# Stage 2: build
FROM base AS builder
ENV NEXT_TELEMETRY_DISABLED=1
COPY package.json package-lock.json* ./
RUN npm install --legacy-peer-deps
COPY . .
RUN npm run build

# Stage 3: runtime image
FROM base AS runner

ENV NODE_ENV=production
ENV PORT=3000
ENV NEXT_TELEMETRY_DISABLED=1

WORKDIR /app

COPY --from=builder /app/public ./public
COPY --from=builder /app/.next/static ./.next/static
COPY --from=builder /app/.next/standalone ./

# Keep the database migration runner in the same immutable image as the
# application. The standalone Next.js output bundles the API routes, but it
# does not retain operational scripts or the postgres package for direct CLI
# execution.
COPY --from=builder /app/scripts/migrate-pro-database.mjs ./scripts/migrate-pro-database.mjs
COPY --from=builder /app/db/migrations ./db/migrations
COPY --from=builder /app/node_modules/postgres ./node_modules/postgres

EXPOSE 3000

CMD ["node", "server.js"]
