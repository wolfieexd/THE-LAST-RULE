FROM node:22-slim AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
ARG GAME_MODE=production
ARG SITE_URL
RUN npm run build -- --mode "$GAME_MODE" && npm prune --omit=dev
FROM node:22-slim
WORKDIR /app
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
COPY --from=build /app/src/gameplay.js /app/src/combat.js /app/src/sim.js /app/src/progress.js ./src/
COPY package.json server.mjs ./
ENV HOST=0.0.0.0 PORT=4173
EXPOSE 4173
RUN mkdir -p /app/data && chown node:node /app/data
USER node
CMD ["node","server.mjs"]
