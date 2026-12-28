# Contexto de build: raiz del repositorio (usa el lockfile del workspace)
FROM node:22-alpine AS base
ENV COREPACK_ENABLE_DOWNLOAD_PROMPT=0
RUN corepack enable
WORKDIR /app
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/api/package.json apps/api/
COPY packages/contracts packages/contracts

FROM base AS build
RUN pnpm install --frozen-lockfile --filter videoedition-api
COPY apps/api/tsconfig.json apps/api/
COPY apps/api/src apps/api/src
RUN pnpm --filter videoedition-api run build

FROM base
# Instalar FFmpeg
RUN apk add --no-cache ffmpeg
RUN pnpm install --frozen-lockfile --prod --filter videoedition-api
COPY --from=build /app/apps/api/dist apps/api/dist

# Directorios de trabajo
RUN mkdir -p uploads results temp

ENV NODE_ENV=production
ENV PORT=3000
ENV HOST=0.0.0.0

EXPOSE 3000

WORKDIR /app/apps/api
CMD ["node", "dist/server.js"]
