// 生成演示数据到 /workspace/data/app.json
// 运行：node /workspace/server/node_modules/tsx/dist/cli.mjs scripts/seed.ts
import { writeFileSync, mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { randomUUID } from 'node:crypto';
import { generateCandles, SAMPLE_FINANCIALS } from '../web/src/lib/dataSources/mock';
import { analyzeSentiment } from '../web/src/engines/sentiment';
import { analyzeFundamental } from '../web/src/engines/fundamental';
import type { AnalysisRecord, Reminder, WatchlistItem } from '../web/src/types';

const now = () => new Date().toISOString();
const codes: { code: string; name: string }[] = [
  { code: '600519', name: '贵州茅台' },
  { code: '300750', name: '宁德时代' },
  { code: '002594', name: '比亚迪' },
  { code: '000858', name: '五粮液' }
];

const watchlists: WatchlistItem[] = [];
const analyses: AnalysisRecord[] = [];
const reminders: Reminder[] = [];
const prices: { stock_code: string; price: number; ts: string }[] = [];

for (const { code, name } of codes) {
  const candles = generateCandles(code, 240);
  const report = analyzeSentiment(candles, code);
  analyses.push({
    id: randomUUID(),
    user_id: 'demo',
    stock_code: code,
    stock_name: name,
    type: 'sentiment',
    result: report,
    created_at: now()
  });
  watchlists.push({
    user_id: 'demo',
    stock_code: code,
    stock_name: name,
    added_at: now(),
    alert_config: { enabled: true, useSentiment: true }
  });
  prices.push({ stock_code: code, price: +report.ma.lastClose.toFixed(2), ts: now() });
}

// 茅台：额外做一份基本面分析 + IMA 上传提醒
const fin = SAMPLE_FINANCIALS['600519'];
if (fin) {
  const fr = analyzeFundamental(fin);
  const recId = randomUUID();
  analyses.push({
    id: recId,
    user_id: 'demo',
    stock_code: '600519',
    stock_name: '贵州茅台',
    type: 'fundamental',
    result: fr,
    created_at: now()
  });
  reminders.push({
    id: randomUUID(),
    user_id: 'demo',
    type: 'ima_upload',
    ref_id: recId,
    status: 'pending',
    title: `请上传分析到 IMA 资料库：贵州茅台(600519) 基本面分析`,
    body: '分析已完成，建议将资料、分析表、报告与评审结论上传至 IMA 资料库，便于沉淀与复盘。',
    payload: { record_id: recId, analysis_type: 'fundamental' },
    created_at: now(),
    updated_at: now()
  });
}

// 一条示例「买入建议」提醒，展示自选股监控主动提醒能力（无需等待轮询）
reminders.push({
  id: randomUUID(),
  user_id: 'demo',
  type: 'buy',
  ref_id: undefined,
  status: 'pending',
  title: '贵州茅台(600519) 买入建议',
  body:
    '最新价约 1480.00；趋势：上行，排列：多头，强度：75/100。情绪分析给出买点：多头排列且抵扣价预演集体上行，回踩上行均线为加仓区。盈亏比约 3.2（目标空间/止损），满足≥3 的参与条件。',
  payload: { stock_code: '600519', stock_name: '贵州茅台', latest_price: 1480, trend: 'up', alignment: 'bullish', trade_action: 'buy' },
  created_at: now(),
  updated_at: now()
});

const db = {
  users: [{ id: 'demo', name: 'demo', created_at: now() }],
  watchlists,
  analyses,
  reminders,
  prices
};

const dir = resolve(process.cwd(), 'data');
mkdirSync(dir, { recursive: true });
writeFileSync(resolve(dir, 'app.json'), JSON.stringify(db, null, 2));
console.log(
  `已生成演示数据：自选股 ${watchlists.length} 只、分析记录 ${analyses.length} 条、提醒 ${reminders.length} 条 -> ${resolve(dir, 'app.json')}`
);
