# 可选：容器化部署（Render / Fly.io / 任意容器平台）
FROM node:22-alpine

WORKDIR /app

# 仅复制包描述以利用层缓存
COPY package.json ./
COPY web/package.json ./web/package.json
COPY server/package.json ./server/package.json

RUN npm --prefix web install --no-audit --no-fund \
 && npm --prefix server install --no-audit --no-fund

# 复制源码并构建前端
COPY web ./web
COPY server ./server
RUN npm --prefix web run build

WORKDIR /app/server
EXPOSE 3000
ENV PORT=3000
CMD ["node", "node_modules/tsx/dist/cli.mjs", "src/index.ts"]
