# 方案B 部署手册：Cloudflare Pages（前端）+ Render（后端）+ Supabase（数据）

目标：把「市场投资专家」做成 **永久可公网访问** 的应用，手机/电脑浏览器都能用，数据存在云端（重启不丢）。

```
浏览器 / 手机
   │  打开 https://xxx.pages.dev  (Cloudflare Pages，静态前端)
   │
   │  /api/*  （VITE_API_BASE 指向后端）
   ▼
https://xxx.onrender.com  (Render，Express 后端)
   │
   │  SUPABASE_URL / SUPABASE_ANON_KEY
   ▼
Supabase 项目  (云端数据库：自选股 / 分析 / 提醒 / 价格)
```

> 前、后端**分域名**部署。前端是纯静态，托管在 Cloudflare；后端是 Node 服务，托管在 Render；数据走 Supabase。三者通过环境变量连起来。

---

## 0. 前置条件
- 本仓库代码（你已经在 CloudStudio 里，目录 `/workspace`）。
- 注册好三个免费账号：**GitHub**、**Supabase**、**Render**、**Cloudflare**（Pages 免费）。

---

## 1. 把代码推到 GitHub

在 CloudStudio 终端（或你本机）执行：

```bash
cd /workspace
git init
git add .
git commit -m "市场投资专家 v0.1 - 基本面+情绪分析+自选股监控+IMA"
```

> `.gitignore` 已忽略 `node_modules/`、`dist/`、`data/`、`.env*`，不会把垃圾推上去。

然后在 GitHub 网页上 **New repository**（例如 `invest-expert`，**不要**勾选自动生成 README），拿到仓库地址后：

```bash
git branch -M main
git remote add origin https://github.com/<你的用户名>/invest-expert.git
git push -u origin main
```

---

## 2. 建 Supabase（云端数据库）

1. 打开 https://supabase.com → **New project**。
   - Name：`invest-expert`
   - Database Password：记好（本应用不需要直连用密码，但创建时要填）
   - Region：选离你近的（如 Singapore / Tokyo）
   - 点 **Create new project**（约 1–2 分钟就绪）。
2. 左侧菜单 **SQL Editor** → **New query** → 把仓库里 **`supabase/schema.sql`** 的**全部内容**粘贴进去 → 点 **Run**。
   - 这会建好 `users / watchlists / analyses / reminders / price_snapshots` 五张表。
3. 左侧菜单 **Project Settings → API**：
   - 复制 **Project URL**（形如 `https://xxxx.supabase.co`）→ 记为 `SUPABASE_URL`
   - 复制 **anon public** 那串 `eyJ...` → 记为 `SUPABASE_ANON_KEY`

> ⚠️ 默认表没开 RLS，anon key 可直接读写，开箱即用。要更安全地公开部署，按 `schema.sql` 末尾注释开启 RLS + 宽松策略即可（本应用无登录体系，只能如此）。

---

## 3. 建 Render（后端 API）

1. 打开 https://render.com → 登录（可用 GitHub 授权）。
2. **New → Web Service** → 选 **Connect a repository** → 选 `invest-expert` 仓库 → **Connect**。
3. Render 会自动检测到 `render.yaml` 并填入配置。请逐项核对：
   - **Name**：`invest-expert`
   - **Root Directory**：`server`（render.yaml 已设）
   - **Build Command**：`npm install && npm --prefix ../web install && npm --prefix ../web run build`
   - **Start Command**：`node node_modules/tsx/dist/cli.mjs src/index.ts`
   - **Health Check Path**：`/api/health`
   - **Plan**：Free
4. 展开 **Advanced → Environment Variables**，把下面几项**加进去**（render.yaml 里已有一部分，这里补齐/覆盖）：
   | Key | Value |
   |---|---|
   | `NODE_VERSION` | `22` |
   | `SYNC_BACKEND` | `supabase` |
   | `SUPABASE_URL` | 第 2 步复制的 Project URL |
   | `SUPABASE_ANON_KEY` | 第 2 步复制的 anon key |
   | `CORS_ORIGIN` | 你第 4 步拿到的 Pages 地址，例如 `https://invest-expert.pages.dev`（先留空也能跑，后面再补） |
   | `POLL_INTERVAL_MS` | `30000` |
   | `IMA_API_BASE`（可选） | 你的 IMA OpenAPI 地址 |
   | `IMA_TOKEN`（可选） | 你的 IMA Token |

   > 没填 `IMA_*` 没关系：上传按钮会返回 `pending` 并保留草稿，不影响其它功能。
5. 点 **Create Web Service**，等构建完成（首次约 2–4 分钟）。
6. 部署完成后，顶部会显示后端地址，形如 `https://invest-expert.onrender.com`。**复制它** → 记为 `RENDER_URL`。

验证后端是否活：浏览器打开 `https://invest-expert.onrender.com/api/health`，应返回 `{"ok":true,...}`。

---

## 4. 建 Cloudflare Pages（前端）

1. 打开 https://dash.cloudflare.com → 左侧 **Workers & Pages** → **Create** → 选 **Pages** → **Connect to Git**。
2. 授权并选择 `invest-expert` 仓库 → **Begin setup**。
3. 配置构建：
   - **Project name**：`invest-expert`
   - **Production branch**：`main`
   - **Root directory (Build directory)**：`web`  ← 重要，不是仓库根
   - **Build command**：`npm run build`
   - **Build output directory**：`dist`
4. **构建环境变量（Environment variables，必须设）**：
   | Variable name | Value |
   |---|---|
   | `VITE_API_BASE` | `https://invest-expert.onrender.com/api`  ← 换成你第 3 步的 `RENDER_URL`，**必须含 `/api` 后缀，不要多写斜杠** |

   > Cloudflare Pages 会在构建前自动 `npm install` 前端依赖，无需手动装。
   > `VITE_API_BASE` 是**构建时**注入的——改了它必须 **重新部署**（Deployments → 选版本 → Retry/Redeploy）。
5. 点 **Save and Deploy**，等构建完成（约 1–3 分钟）。
6. 部署完成后得到 Pages 地址，形如 `https://invest-expert.pages.dev`。**复制它** → 记为 `PAGES_URL`。
7. 回头补第 3 步 Render 的 `CORS_ORIGIN` = 你的 `PAGES_URL`（可选，但建议锁一下）。改完在 Render 点 **Manual Deploy → Deploy latest commit** 让环境变量生效。

---

## 5. 验收

1. 浏览器打开 `PAGES_URL`（如 `https://invest-expert.pages.dev`）。
2. 手机：把该地址发给手机，用浏览器打开 → 浏览器菜单「添加到主屏幕」即变成可安装的 PWA。
3. 进「个股」页，输入 `600519` 做**情绪分析**；再试「基本面分析」（表单已预填茅台样例）。
4. 进「设置」页，确认「后端地址」显示的是你的 `RENDER_URL/api`（说明 `VITE_API_BASE` 生效）。
5. 进「提醒」页，应看到系统**主动生成**的「请上传分析到 IMA 资料库」提醒。
6. 进「自选股」页，加一只股票（如 `300750`）→ 它会被写入 Supabase 的 `watchlists` 表，后端轮询价格并按情绪结论生成买卖提醒。
7. 去 Supabase **Table Editor** 看 `analyses`、`watchlists`、`reminders` 是否已有数据 → 证明云端同步打通。

---

## 6. 常见问题

**Q：打开 Pages 一直转圈 / 接口报错？**
- 先确认 `VITE_API_BASE` 填的是 `https://<render>.onrender.com/api`（含 `/api`）。
- 再确认 Render 后端已 Deploy 成功，且 `/api/health` 能返回 `ok:true`。
- Render 免费版会休眠：首次访问后端需冷启动（几十秒），稍等再试。

**Q：改了后端地址 / 加了 Supabase，前端没反应？**
- `VITE_API_BASE` 是构建期注入，必须在 Cloudflare Pages **重新部署**才会生效。
- Render 改了环境变量，要在 Render 点 **Manual Deploy** 重新部署。

**Q：Supabase 表是空的？**
- 确认 `SYNC_BACKEND=supabase` 已设在 Render，且 `SUPABASE_URL`/`SUPABASE_ANON_KEY` 正确（无多余空格）。
- 改完环境变量后 Render 要重新部署。
- 注意：`scripts/seed.ts` 只写本地 JSON，对 Supabase **无效**；请直接在应用里加自选股。

**Q：想用自己域名？**
- Cloudflare Pages：项目 **Custom domains** 里添加并按提示配 DNS。
- 后端 Render：在 Render 项目 **Settings → Custom Domain** 绑定；绑完后把 `VITE_API_BASE` 改成你的自定义域名 + `/api` 并重新部署 Pages。

**Q：数据要更私密？**
- 按 `supabase/schema.sql` 末尾注释开启 RLS + 策略；本应用无登录，只能配「anon 全放开」的宽松策略。需要真正多用户隔离，需后续接入 Supabase Auth 并按 `user_id` 写策略。

---

## 7. 成本与限制速览
- Cloudflare Pages：静态托管免费，流量 generous。
- Render Web Service Free：每月 750 小时、休眠、冷启动慢；要常驻需付费。
- Supabase Free：数据库 500MB、足够个人使用。
- 免费行情源在受限网络下会回退到内置样例；接真实盘需自备 token（如 Tushare）。
