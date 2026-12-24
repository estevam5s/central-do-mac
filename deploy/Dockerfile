# Central do Mac: interface + relay na VPS (mac.estevamsouza.com.br).
# A VPS nao le a propria maquina: /api/* vai para o Mac pelo tunel (server.mjs).
FROM node:22-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

FROM node:22-alpine AS build
WORKDIR /app
ENV CENTRAL_HOSPEDADO=1 NEXT_TELEMETRY_DISABLED=1
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN npm run build && npm prune --omit=dev --no-audit --no-fund

FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production CENTRAL_HOSPEDADO=1 NEXT_TELEMETRY_DISABLED=1 PORT=3000 \
    CENTRAL_RELAY=http://host.docker.internal:14177
COPY --from=build --chown=node:node /app/package.json /app/server.mjs /app/next.config.mjs ./
COPY --from=build --chown=node:node /app/node_modules ./node_modules
COPY --from=build --chown=node:node /app/public ./public
COPY --from=build --chown=node:node /app/.next ./.next
USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=4s --start-period=20s --retries=3 \
  CMD wget -qO- http://127.0.0.1:3000/healthz >/dev/null || exit 1
CMD ["node", "server.mjs"]
