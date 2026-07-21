#!/usr/bin/env bash
# 一键启动：安装依赖 -> 构建前端 -> 前台启动后端（同时托管前端静态与 API，监听 0.0.0.0:3000）
# CloudStudio「运行」可指向 `bash start.sh`；本地也可直接 `./start.sh`
set -e
cd "$(dirname "$0")"

echo "[start] 安装依赖..."
npm run install:all >/dev/null 2>&1 || npm run install:all

echo "[start] 构建前端..."
npm run build

echo "[start] 启动服务 (0.0.0.0:3000)..."
cd server
exec node node_modules/tsx/dist/cli.mjs src/index.ts
