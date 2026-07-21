# 市场投资专家（跨端投研应用）

一个 **WEB + 手机浏览器（PWA，可“添加到主屏幕”）** 均可用的投资分析应用，覆盖你要求的完整能力：

- **基本面分析引擎**：按 9 大维度（持续竞争力 / 行业 / 生意模式 / 公司 / 竞争力 / 风险 / 管理人 / 价格 / 价值）生成结构化报告，严格区分 **事实 / 分析 / 建议**。
- **市场情绪（K线）分析引擎**：计算 MA20/60/120、EMA、**抵扣价预演**、乖离率、预警信号（大量/缺口/密集/乖离）、形态识别（2B/假突破/破底翻/回撤）、多空排列与买卖信号 + 盈亏比，输出“预演”文字。
- **自选股 + 价格监控**：加入自选后定时轮询价格，按情绪分析结论**主动推送买卖建议提醒**。
- **IMA 资料库**：分析完成后**主动提醒上传**，并提供“一键上传到 IMA 资料库”入口（对接真实 OpenAPI，凭证缺失时优雅降级）。

> 设计原则：图形不是用来预测，而是告诉你“已经发生了什么，接下来可能还会发生什么”。基本面结论必须区分事实、分析与建议，避免把推测包装成确定结论。

---

## 一、技术架构

| 层 | 选型 | 说明 |
|---|---|---|
| 前端 | React 18 + TS + Vite + Tailwind + ECharts | 移动优先响应式；vite-plugin-pwa 生成可安装 PWA |
| 同步后端 | Supabase 适配器（主选）/ 本地 JSON 适配器（默认可跑） | 同一 `Store` 抽象，环境变量切换 |
| 行情源 | 东方财富公开接口（无密钥）/ 内置 mock | 同一 `dataSource` 抽象，失败自动回退 |
| IMA | OpenAPI 适配器 | 凭证缺失优雅降级 |
| 监控 | Node 定时轮询任务 | 命中信号生成买卖提醒 |

**单一事实源**：两个分析引擎（`web/src/engines/*`）、数据层（`web/src/lib/*`）被前端与后端共用，避免逻辑分叉。

```
/workspace
├── web/                 # React PWA 前端 + 分析引擎 + 数据层（单一事实源）
│   └── src/
│       ├── engines/     # fundamental / sentiment / ratios / watchlistMonitor（纯 TS，可单测）
│       ├── lib/         # dataSources(eastmoney+mock) / sync(local+supabase) / ima
│       ├── components/  # KLineChart、徽章等
│       └── pages/       # 自选股/个股查询/基本面/情绪/历史/提醒/设置
├── server/              # Express 后端：行情代理 + 分析调用 + 同步 + 静态托管
└── data/app.json        # 本地 JSON 存储（运行时生成）
```

---

## 二、快速开始（本地默认，开箱即跑）

```bash
# 1) 安装依赖（前端 + 后端）
npm run install:all

# 2) 开发模式（前端 5173 + 后端 3000，前端已代理 /api）
npm run dev
#   打开 http://localhost:5173

# 3) 生产模式（构建前端并由后端统一托管）
npm run build
npm run start
#   打开 http://localhost:3000
```

> 沙箱内网络受限时，行情接口会自动回退到内置样例（K线确定性生成、财务样例库覆盖 600519/300750/002594 等），全链路仍可完整演示。

### 引擎自检

```bash
npm run test:engines
```

---

## 三、切换到云端同步（Supabase）

1. 在 Supabase 建表（SQL）：

```sql
create table users (id text primary key, name text, created_at timestamptz default now());
create table watchlists (
  user_id text, stock_code text, stock_name text, added_at timestamptz,
  alert_config jsonb, primary key (user_id, stock_code));
create table analyses (
  id uuid primary key, user_id text, stock_code text, stock_name text,
  type text, result jsonb, created_at timestamptz);
create table reminders (
  id uuid primary key, user_id text, type text, ref_id text, status text,
  title text, body text, payload jsonb, created_at timestamptz, updated_at timestamptz);
create table price_snapshots (stock_code text, price double precision, ts timestamptz);
```

2. 后端设置环境变量后重启：

```bash
SYNC_BACKEND=supabase
SUPABASE_URL=https://xxxx.supabase.co
SUPABASE_ANON_KEY=eyJ...
```

---

## 四、对接真实 IMA 资料库

设置环境变量后，“上传到 IMA 资料库”将真实写入；未设置时返回 `pending` 并保留本地草稿。

```bash
IMA_API_BASE=https://your-ima-api
IMA_TOKEN=your-token
```

可在「设置」页查看当前同步后端与 IMA 状态。

---

## 五、前后端分域名部署（Cloudflare Pages）

前端（静态）与后端（API）可分域名部署。前端通过 `VITE_API_BASE` 指向后端，缺省回退同源 `/api`。

### 5.1 给前端设置 API 基地址

在 `web/.env`（或 CI 环境变量，名称必须带 `VITE_` 前缀）中：

```bash
VITE_API_BASE=https://api.your-domain.com/api   # 注意包含 /api 前缀
```

> 未设置时前端调用同源 `/api`，适合前后端同一域名/端口。
> 该变量在**构建时**注入（Vite 行为），修改后需重新构建/部署。

### 5.2 Cloudflare Pages 部署前端

方式 A（控制台）：
- **根目录 / Root directory**：`web`
- **构建命令 / Build command**：`npm run build`
- **构建输出 / Build output directory**：`dist`
- **环境变量（构建）**：`VITE_API_BASE = https://api.your-domain.com/api`
- SPA 路由回退已通过 `web/public/_redirects`（`/* /index.html 200`）自动处理。

方式 B（wrangler CLI）：
```bash
cd web
npx wrangler pages deploy dist --branch production
```
`web/wrangler.toml` 已含 `pages_build_output_dir` 与 `[vars] VITE_API_BASE`，可直接改后部署。

### 5.3 后端单独部署

把 `server/` 部署到 Render / Fly.io / Railway / 阿里云函数计算等，并：
- 设置 `PORT`（平台通常自动注入）；
- 后端已默认开启 CORS（`cors()`），跨域调用可用；如需收口可在 `server/src/index.ts` 限定 `origin`；
- 可选切 Supabase 同步（见第四节）。

### 5.4 验证

部署后浏览器打开 Pages 地址，进入「个股」做情绪/基本面分析，并在「设置」页确认后端地址生效（接口请求应指向 `VITE_API_BASE`）。

---

## 六、核心 API

| 方法 | 路径 | 说明 |
|---|---|---|
| GET | `/api/stock/:code/kline` | 日线 K 线（eastmoney / mock） |
| GET | `/api/stock/:code/quote` | 实时行情快照 |
| GET | `/api/stock/:code/financials` | 财务样例（用于基本面表单预填） |
| GET | `/api/analyze/sentiment/:code` | 情绪分析（保存记录 + 生成 IMA 提醒） |
| POST | `/api/analyze/fundamental` | 基本面分析（保存记录 + 生成 IMA 提醒） |
| GET/POST/DELETE | `/api/watchlist` | 自选股增删查（加入即生成情绪基准） |
| GET | `/api/analyses` | 分析历史 |
| GET/POST | `/api/reminders` | 提醒列表 / 标记完成 |
| POST | `/api/ima/upload` | 上传分析到 IMA 资料库 |

用户隔离通过 `?userId=` 参数（前端存于 localStorage，默认 `demo`）。

---

## 七、已知约束

- 免费行情源在受限网络下不稳定，已内置样例兜底；接入 Tushare 等需填 token。
- Supabase / IMA 真实对接需外部凭证，已实现适配器与配置开关，凭证到位即生效。
- 本版为单机/单用户演示级；多用户生产部署需补全 Supabase 鉴权与限流。
- 自选股监控按固定间隔轮询；如需实时，可接入行情 WebSocket 并缩短间隔。

---

## 八、运维与一键部署（CloudStudio / Render）

### 8.1 CloudStudio「运行」一键启动
仓库根目录已提供 `start.sh`（装依赖 → 构建前端 → 前台启动后端，监听 `0.0.0.0:3000`）。在 CloudStudio「运行」里把启动命令设为 `bash start.sh` 即可；平台预览代理到 3000 端口即可公网/手机访问，无需额外配置。

### 8.2 演示数据预置
`scripts/seed.ts` 生成演示数据（4 只自选股 + 情绪/基本面分析 + 提醒）写入 `data/app.json`：

```bash
node server/node_modules/tsx/dist/cli.mjs scripts/seed.ts
```

> 注意：**先停服务再跑 seed**，否则常驻进程会把旧内存数据写回磁盘、冲掉预置。

### 8.3 Render 一键部署
仓库根目录已提供 `render.yaml`（推荐）、`Procfile`、`Dockerfile`：
- 把仓库连到 Render，平台按 `render.yaml` 自动构建（前端构建到 `web/dist`、由后端同源托管）并启动；
- `healthCheckPath: /api/health`；
- 在 Render 环境变量里按需填 `IMA_*` / `SUPABASE_*`（见前述章节）；
- 免费版文件系统临时，数据重启会清空；长期用建议切 Supabase。

### 8.4 本地前台启动（开发）
```bash
npm run dev      # 前端 5173 + 后端 3000（前端代理 /api）
```

---

## 九、方案B 部署清单（Cloudflare Pages + Render + Supabase）

适合**长期、可公网分享、可绑定自己域名**的部署。架构：

| 角色 | 平台 | 说明 |
|---|---|---|
| 前端（静态 PWA） | **Cloudflare Pages** | 构建 `web` → `dist`；通过 `VITE_API_BASE` 指向后端 |
| 后端（API） | **Render** | 跑 `server/`，提供 `/api/*`；可选接 Supabase / IMA |
| 数据 | **Supabase** | 云端永久存储（替代本地 JSON，重启不丢） |

> 想快速本地/CloudStudio 预览可只看 §8.1；本方案是「永久公网」版本。
> 一份可直接照做的操作手册见仓库根目录 **`DEPLOY_OPTION_B.md`**。

### 9.1 准备
- 一个 GitHub 账号（把本仓库推上去）；
- 一个 Supabase 账号（免费版即可）；
- 一个 Render 账号（免费版即可）；
- 一个 Cloudflare 账号（免费版即可，Pages 免费）。

### 9.2 步骤总览（逐点击见 DEPLOY_OPTION_B.md）
1. **推到 GitHub**：`git init` → `git add .` → `git commit` → 在 GitHub 建仓库 → `git push`。
2. **建 Supabase**：新建 Project → SQL Editor 粘贴 `supabase/schema.sql` 执行 → 复制 Project URL 与 anon key。
3. **建 Render（后端）**：New → Web Service → 连 GitHub 仓库 → 用 `render.yaml` 自动配置（或按 §8.3 手动填）；环境变量设 `SYNC_BACKEND=supabase`、`SUPABASE_URL`、`SUPABASE_ANON_KEY`，以及 `CORS_ORIGIN=<你的 Pages 地址>`；部署后拿到 `https://xxx.onrender.com`。
4. **建 Cloudflare Pages（前端）**：Workers & Pages → Create → Pages → 连 GitHub 仓库；根目录 `web`，构建命令 `npm run build`，输出 `dist`；**构建环境变量** `VITE_API_BASE=https://xxx.onrender.com/api`（注意含 `/api`）；部署后拿到 `https://xxx.pages.dev`。
5. **验证**：打开 Pages 地址 → 「个股」做情绪/基本面分析 → 「设置」确认后端地址为 `VITE_API_BASE` → 看 Supabase 表 `analyses`/`watchlists` 是否写入 → 「提醒」页是否出现 IMA 上传提醒。

### 9.3 关键注意
- `VITE_API_BASE` 是**构建时**注入，改了必须重新部署 Pages。
- 后端已放开 CORS（`cors()`），并可用 `CORS_ORIGIN` 锁定前端域名。
- Supabase 表默认 RLS 关闭，anon key 直接可读写；上线建议按 `supabase/schema.sql` 末尾开启 RLS + 宽松策略（本应用无登录体系）。
- Render 免费版会休眠（15 分钟无请求后冷启动约数十秒），首屏调接口可能偏慢；可升级付费或加保活。
- `scripts/seed.ts` 仅写本地 JSON，**对 Supabase 无效**；Supabase 下请在应用内手动加自选股（加入即生成情绪基准）。
- IMA 为可选；不填 `IMA_*` 时上传按钮返回 `pending` 并保留草稿（见 §四）。

