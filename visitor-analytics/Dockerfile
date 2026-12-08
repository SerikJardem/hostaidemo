FROM node:20-bookworm AS builder
WORKDIR /app

RUN curl -fsSL https://bun.sh/install | bash \
  && ln -s /root/.bun/bin/bun /usr/local/bin/bun

COPY package.json bun.lock ./
RUN bun install --frozen-lockfile

COPY . .

# Seeded demo at hostai.kz/demoanalytics — same UI chrome as /analytics.
ARG BASE_PATH=/demoanalytics
ARG DATA_MODE=demo
ENV BASE_PATH=${BASE_PATH}
ENV NEXT_PUBLIC_BASE_PATH=${BASE_PATH}
ENV DATA_MODE=${DATA_MODE}
ENV NEXT_PUBLIC_DATA_MODE=${DATA_MODE}
ENV DATABASE_URL=file:/app/db/custom.db
ENV NEXT_TELEMETRY_DISABLED=1

RUN mkdir -p /app/db \
  && npx prisma generate \
  && npx prisma db push --accept-data-loss \
  && bun ./prisma/seed.ts \
  && test -f /app/db/custom.db \
  && npx next build \
  && mkdir -p .next/standalone/.next \
  && cp -r .next/static .next/standalone/.next/ \
  && cp -r public .next/standalone/ \
  && mkdir -p .next/standalone/db \
  && cp /app/db/custom.db .next/standalone/db/custom.db \
  && mkdir -p .next/standalone/node_modules/.prisma \
  && cp -R node_modules/.prisma .next/standalone/node_modules/ \
  && cp -R node_modules/@prisma .next/standalone/node_modules/

FROM node:20-bookworm-slim AS runner
WORKDIR /app

RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates \
  && rm -rf /var/lib/apt/lists/*

ENV NODE_ENV=production
ENV PORT=8080
ENV HOSTNAME=0.0.0.0
ENV DATABASE_URL=file:/app/db/custom.db
ENV NEXT_TELEMETRY_DISABLED=1
ENV DATA_MODE=demo
ENV NEXT_PUBLIC_DATA_MODE=demo
ENV BASE_PATH=/demoanalytics
ENV NEXT_PUBLIC_BASE_PATH=/demoanalytics

COPY --from=builder /app/.next/standalone ./
COPY --from=builder /app/.next/static ./.next/static
COPY --from=builder /app/public ./public
COPY --from=builder /app/db ./db

EXPOSE 8080
CMD ["node", "server.js"]
