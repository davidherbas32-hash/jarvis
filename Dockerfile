# Builds a single self-contained image: the Express API bundled with
# esbuild (same approach as the Electron desktop packaging, so there's
# one proven bundling path, not two) serving the compiled React client
# from the same origin.
FROM node:22-slim AS builder
WORKDIR /app

COPY package.json package-lock.json ./
COPY server/package.json server/package.json
COPY client/package.json client/package.json
COPY electron/package.json electron/package.json
RUN npm ci

COPY . .
RUN npm run build -w client
RUN npx esbuild server/src/index.ts --bundle --platform=node --target=node18 \
    --format=cjs --outfile=server/dist-bundle/index.js --external:electron

FROM node:22-slim AS runtime
WORKDIR /app
ENV NODE_ENV=production
COPY --from=builder /app/server/dist-bundle/index.js ./server/dist/index.js
COPY --from=builder /app/client/dist ./client/dist

EXPOSE 8787
CMD ["node", "server/dist/index.js"]
