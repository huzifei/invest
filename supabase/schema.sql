-- ============================================================================
-- 市场投资专家 · Supabase 建表脚本
-- 用法：登录 Supabase 控制台 → SQL Editor → 粘贴本文件全部内容 → Run。
-- 之后在后端（Render）配置 SYNC_BACKEND=supabase、SUPABASE_URL、SUPABASE_ANON_KEY。
-- ============================================================================

-- 用户
create table if not exists users (
  id text primary key,
  name text,
  created_at timestamptz default now()
);

-- 自选股（同一用户同一股票唯一）
create table if not exists watchlists (
  user_id text,
  stock_code text,
  stock_name text,
  added_at timestamptz,
  alert_config jsonb,
  primary key (user_id, stock_code)
);

-- 分析记录（基本面 / 情绪）
create table if not exists analyses (
  id uuid primary key,
  user_id text,
  stock_code text,
  stock_name text,
  type text,
  result jsonb,
  created_at timestamptz
);
create index if not exists analyses_user_idx on analyses (user_id, created_at desc);

-- 提醒（IMA 上传 / 买入 / 卖出）
create table if not exists reminders (
  id uuid primary key,
  user_id text,
  type text,
  ref_id text,
  status text,
  title text,
  body text,
  payload jsonb,
  created_at timestamptz,
  updated_at timestamptz
);
create index if not exists reminders_user_idx on reminders (user_id, created_at desc);

-- 价格快照（监控轮询写入）
create table if not exists price_snapshots (
  id bigint generated always as identity primary key,
  stock_code text,
  price double precision,
  ts timestamptz
);
create index if not exists price_snapshots_code_idx on price_snapshots (stock_code, ts desc);

-- ----------------------------------------------------------------------------
-- 行级安全（RLS）说明
-- 本应用没有登录鉴权，所有数据通过「后端服务」用 anon key 统一读写。
-- 默认情况下新建表的 RLS 是【关闭】的，anon key 可直接读写，开箱即用。
--
-- ⚠️ 安全提醒：若你启用 RLS（推荐用于任何可公开访问的部署），必须为 anon key
--    配置策略，否则读写会被全部拒绝。下面给出一套「对 anon 放开全部操作」的
--    宽松策略（因为没有用户登录体系，只能如此）。生产环境请改为带鉴权的策略。
--
-- 需要调整安全性时，取消下面注释并执行：
--
-- alter table users          enable row level security;
-- alter table watchlists     enable row level security;
-- alter table analyses       enable row level security;
-- alter table reminders      enable row level security;
-- alter table price_snapshots enable row level security;
--
-- create policy "anon all users"           on users           for all to anon using (true) with check (true);
-- create policy "anon all watchlists"      on watchlists      for all to anon using (true) with check (true);
-- create policy "anon all analyses"        on analyses        for all to anon using (true) with check (true);
-- create policy "anon all reminders"       on reminders        for all to anon using (true) with check (true);
-- create policy "anon all price_snapshots" on price_snapshots for all to anon using (true) with check (true);
