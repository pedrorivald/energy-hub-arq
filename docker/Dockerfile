# syntax=docker/dockerfile:1
# Imagem única para todos os serviços do monorepo. O serviço executado é escolhido pelo
# `command` no docker-compose.yml (ex.: node services/alertas/dist/main.js). As camadas são
# compartilhadas pelo cache do BuildKit, então os builds por serviço são praticamente instantâneos.

FROM node:24-alpine AS build
WORKDIR /app

# Manifests primeiro: a camada de dependências só é refeita quando eles mudam.
COPY package.json package-lock.json tsconfig.base.json tsconfig.json ./
COPY packages/observabilidade/package.json packages/observabilidade/
COPY packages/contratos/package.json packages/contratos/
COPY packages/mensageria/package.json packages/mensageria/
COPY services/simulador/package.json services/simulador/
COPY services/api/package.json services/api/
COPY services/ingestao/package.json services/ingestao/
COPY services/alertas/package.json services/alertas/
COPY services/notificacao/package.json services/notificacao/
COPY services/otimizacao/package.json services/otimizacao/
RUN npm ci --ignore-scripts

COPY packages packages
COPY services services
RUN npx tsc -b && npm prune --omit=dev --ignore-scripts

FROM node:24-alpine AS runtime
ENV NODE_ENV=production
WORKDIR /app
COPY --from=build /app/package.json ./
COPY --from=build /app/node_modules node_modules
COPY --from=build /app/packages packages
COPY --from=build /app/services services
USER node
CMD ["node", "--version"]
