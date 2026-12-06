FROM node:22-bookworm-slim

ENV PLAYWRIGHT_BROWSERS_PATH=/ms-playwright \
    NEXT_TELEMETRY_DISABLED=1

WORKDIR /app

RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates openssl \
    && rm -rf /var/lib/apt/lists/* \
    && npm install --global pnpm@12.15.0
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm install --frozen-lockfile --ignore-scripts \
    && pnpm exec playwright install --with-deps chromium \
    && chmod -R a+rX /ms-playwright \
    && rm -rf /var/lib/apt/lists/*

COPY . .
# The auth library validates these settings when Next.js collects routes.
# Build-only placeholders are replaced by the actual runtime environment.
RUN NEON_AUTH_BASE_URL=https://example.invalid/auth \
    NEON_AUTH_COOKIE_SECRET=build-placeholder-not-a-runtime-secret \
    pnpm build

ENV NODE_ENV=production \
    PORT=8080 \
    INSTAGRAM_MONITORING=1
RUN chown -R node:node /app/.next
USER node

# Verify the matching browser can launch as the same user that runs the app.
RUN node -e "const { chromium } = require('playwright'); chromium.launch({timeout: 15000}).then(async browser => { await browser.newPage(); await browser.close() }).catch(error => { console.error(error); process.exit(1) })"

EXPOSE 8080
CMD ["sh", "-c", "node node_modules/prisma/build/index.js db execute --schema prisma/schema.prisma --file prisma/bootstrap.sql && exec node node_modules/next/dist/bin/next start --hostname 0.0.0.0"]
