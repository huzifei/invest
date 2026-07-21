// ============================================================================
// 后端主程序：行情代理 + 分析引擎调用 + 自选股/分析/提醒 CRUD + 静态托管
// 引擎与数据层复用 web/src 中的同一份源码（单一事实源）。
// ============================================================================
import express from 'express';
import cors from 'cors';
import path from 'node:path';
import fs from 'node:fs';

import type { FundamentalReport, SentimentReport, AnalysisRecord, Reminder, WatchlistItem, Financials } from '../../web/src/types';
import { analyzeFundamental } from '../../web/src/engines/fundamental';
import { analyzeSentiment } from '../../web/src/engines/sentiment';
import { getKline, getQuote, getFinancials } from '../../web/src/lib/dataSources';
import { getStore } from '../../web/src/lib/sync';
import { newId } from '../../web/src/lib/sync/local';
import { uploadToIMA, isImaConfigured } from '../../web/src/lib/ima/client';
import { fundamentalToMarkdown, sentimentToMarkdown } from './reportMarkdown.ts';
import { startWatchlistPoller } from './jobs/watchlistPoller.ts';

const app = express();
// CORS：默认放开（方便 Cloudflare Pages 前端跨域调用）。
// 生产可在环境变量 CORS_ORIGIN 指定允许的前端域名（逗号分隔），如：
//   CORS_ORIGIN=https://invest-expert.pages.dev,https://invest.example.com
const corsOrigin = process.env.CORS_ORIGIN
  ? process.env.CORS_ORIGIN.split(',').map((s) => s.trim()).filter(Boolean)
  : true;
app.use(cors({ origin: corsOrigin }));
app.use(express.json({ limit: '2mb' }));

const store = getStore();
const DEFAULT_USER = 'demo';

function uid(req: express.Request): string {
  return (req.query.userId as string) || (req.body?.userId as string) || DEFAULT_USER;
}

// --- 健康检查 ---
app.get('/api/health', (_req, res) => res.json({ ok: true, sync: (process.env.SYNC_BACKEND || 'local'), ima: isImaConfigured() }));

// --- 行情 ---
app.get('/api/stock/:code/quote', async (req, res) => {
  try {
    const { quote, source } = await getQuote(req.params.code);
    res.json({ ...quote, source });
  } catch (e) {
    res.status(502).json({ error: (e as Error).message });
  }
});

app.get('/api/stock/:code/kline', async (req, res) => {
  try {
    const limit = Number(req.query.limit) || 250;
    const { candles, source } = await getKline(req.params.code, limit);
    res.json({ code: req.params.code, candles, source });
  } catch (e) {
    res.status(502).json({ error: (e as Error).message });
  }
});

app.get('/api/stock/:code/financials', (req, res) => {
  const { financials, source } = getFinancials(req.params.code);
  res.json({ code: req.params.code, financials, source });
});

// --- 分析 ---
app.post('/api/analyze/fundamental', async (req, res) => {
  try {
    const fin = req.body.financials as Financials;
    if (!fin?.stockCode) return res.status(400).json({ error: '缺少 stockCode' });
    const report = analyzeFundamental(fin);
    const userId = uid(req);
    await store.ensureUser(userId);
    const rec: AnalysisRecord = {
      id: newId(),
      user_id: userId,
      stock_code: fin.stockCode,
      stock_name: fin.stockName,
      type: 'fundamental',
      result: report,
      created_at: new Date().toISOString()
    };
    await store.saveAnalysis(rec);
    // 主动提醒上传到 IMA 资料库
    await createImaReminder(userId, rec, fundamentalToMarkdown(report).title);
    res.json({ report, recordId: rec.id });
  } catch (e) {
    res.status(500).json({ error: (e as Error).message });
  }
});

app.get('/api/analyze/sentiment/:code', async (req, res) => {
  try {
    const code = req.params.code;
    const { candles, source } = await getKline(code, 250);
    const report = analyzeSentiment(candles, code);
    const userId = uid(req);
    await store.ensureUser(userId);
    const name = (await getQuote(code).catch(() => null))?.quote.name ?? code;
    const rec: AnalysisRecord = {
      id: newId(),
      user_id: userId,
      stock_code: code,
      stock_name: name,
      type: 'sentiment',
      result: report,
      created_at: new Date().toISOString()
    };
    await store.saveAnalysis(rec);
    await createImaReminder(userId, rec, sentimentToMarkdown(report).title);
    res.json({ report, recordId: rec.id, source });
  } catch (e) {
    res.status(500).json({ error: (e as Error).message });
  }
});

async function createImaReminder(userId: string, rec: AnalysisRecord, title: string) {
  const reminder: Reminder = {
    id: newId(),
    user_id: userId,
    type: 'ima_upload',
    ref_id: rec.id,
    status: 'pending',
    title: `请上传分析到 IMA 资料库：${title}`,
    body: '分析已完成，建议将资料、分析表、报告与评审结论上传至 IMA 资料库，便于沉淀与复盘。',
    payload: { record_id: rec.id, analysis_type: rec.type },
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString()
  };
  await store.createReminder(reminder);
}

// --- 自选股 ---
app.get('/api/watchlist', async (req, res) => {
  const items = await store.listWatchlist(uid(req));
  res.json(items);
});

app.post('/api/watchlist', async (req, res) => {
  try {
    const userId = uid(req);
    const { code, name } = req.body as { code: string; name?: string };
    if (!code) return res.status(400).json({ error: '缺少 code' });
    await store.ensureUser(userId);
    const item: WatchlistItem = {
      user_id: userId,
      stock_code: code,
      stock_name: name || code,
      added_at: new Date().toISOString(),
      alert_config: { enabled: true, useSentiment: true }
    };
    await store.upsertWatchlist(item);
    // 加入自选后立即跑一次情绪分析，作为后续监控基准
    const { candles } = await getKline(code, 250);
    const report = analyzeSentiment(candles, code);
    const rec: AnalysisRecord = {
      id: newId(),
      user_id: userId,
      stock_code: code,
      stock_name: item.stock_name,
      type: 'sentiment',
      result: report,
      created_at: new Date().toISOString()
    };
    await store.saveAnalysis(rec);
    res.json({ item, seededSentiment: true });
  } catch (e) {
    res.status(500).json({ error: (e as Error).message });
  }
});

app.delete('/api/watchlist/:code', async (req, res) => {
  await store.removeWatchlist(uid(req), req.params.code);
  res.json({ ok: true });
});

// --- 分析记录 ---
app.get('/api/analyses', async (req, res) => {
  const list = await store.listAnalyses(uid(req));
  res.json(list);
});

app.get('/api/analyses/:code', async (req, res) => {
  const list = await store.getAnalysesByStock(uid(req), req.params.code);
  res.json(list);
});

// --- 提醒 ---
app.get('/api/reminders', async (req, res) => {
  const list = await store.listReminders(uid(req));
  res.json(list);
});

app.post('/api/reminders/:id/ack', async (req, res) => {
  const status = (req.body.status as Reminder['status']) || 'done';
  await store.updateReminder(req.params.id, { status });
  res.json({ ok: true });
});

// --- IMA 上传 ---
app.post('/api/ima/upload', async (req, res) => {
  try {
    const userId = uid(req);
    const { recordId } = req.body as { recordId: string };
    const list = await store.listAnalyses(userId);
    const rec = list.find((a) => a.id === recordId);
    if (!rec) return res.status(404).json({ error: '分析记录不存在' });
    const md =
      rec.type === 'fundamental'
        ? fundamentalToMarkdown(rec.result as FundamentalReport)
        : sentimentToMarkdown(rec.result as SentimentReport);
    const result = await uploadToIMA({ title: md.title, content: md.content, tags: ['投研', rec.stock_name] });
    // 将关联的 ima_upload 提醒标记为完成
    const reminders = await store.listReminders(userId);
    const rel = reminders.find((r) => r.type === 'ima_upload' && r.ref_id === recordId && r.status === 'pending');
    if (rel) await store.updateReminder(rel.id, { status: 'done' });
    res.json(result);
  } catch (e) {
    res.status(500).json({ error: (e as Error).message });
  }
});

// --- 价格快照 ---
app.get('/api/prices/:code', async (req, res) => {
  const limit = Number(req.query.limit) || 50;
  const list = await store.listPriceSnapshots(req.params.code, limit);
  res.json(list);
});

// --- 静态托管前端（生产构建后） ---
const dist = path.resolve(process.cwd(), '../web/dist');
if (fs.existsSync(dist)) {
  app.use(express.static(dist));
  app.get(/^\/(?!api).*/, (_req, res) => res.sendFile(path.join(dist, 'index.html')));
}

const PORT = Number(process.env.PORT) || 3000;
app.listen(PORT, () => {
  console.log(`✅ 后端已启动 http://localhost:${PORT} ｜ 同步后端：${process.env.SYNC_BACKEND || 'local'} ｜ IMA：${isImaConfigured() ? '已配置' : '未配置(降级)'}`);
  startWatchlistPoller(store, DEFAULT_USER, Number(process.env.POLL_INTERVAL_MS) || 60000);
});
