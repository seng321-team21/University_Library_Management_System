# UniLib backend: production-style image for the SENG 321 final submission.
FROM node:22-alpine

# Preserve the repository/backend layout used by the credential-path guard.
WORKDIR /app/backend

# Install locked dependencies first for better layer caching.
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --ignore-scripts && npm cache clean --force

COPY src ./src
COPY public ./public

ENV NODE_ENV=production \
    PORT=8080

USER node
EXPOSE 8080

HEALTHCHECK --interval=30s --timeout=5s --retries=3 \
  CMD wget -qO- http://127.0.0.1:8080/ >/dev/null || exit 1

CMD ["node", "src/server.js"]
