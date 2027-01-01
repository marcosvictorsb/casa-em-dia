# Produção. Use pelo docker-compose.producao.yml (veja docs/PUBLICACAO.md).
FROM node:22.22.0-bookworm-slim AS base
# O Prisma precisa do OpenSSL para escolher o motor de migração
RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates \
  && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY package.json package-lock.json ./
COPY api/package.json api/
COPY dominio/package.json dominio/
COPY web/package.json web/

# Todas as dependências. O postinstall da API gera o cliente do Prisma.
FROM base AS dependencias
COPY api/prisma api/prisma
COPY api/prisma.config.ts api/
COPY api/src/configs/env.ts api/src/configs/
RUN npm ci

FROM dependencias AS construcao
COPY . .
RUN npm run build

# Migrações e criação dos usuários
FROM construcao AS ferramentas
ENV CHECKPOINT_DISABLE=1
WORKDIR /app/api
USER node

# Só o necessário para a API rodar
FROM base AS dependencias-de-producao
RUN npm ci --omit=dev --ignore-scripts --workspace api

FROM node:22.22.0-bookworm-slim AS app
ENV NODE_ENV=production
WORKDIR /app
COPY --from=dependencias-de-producao /app/node_modules node_modules
COPY package.json ./
COPY api/package.json api/
COPY --from=construcao /app/api/dist api/dist
COPY --from=construcao /app/web/dist web/dist
USER node
CMD ["node", "api/dist/servidor.js"]
