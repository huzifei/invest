// ============================================================================
// 自选股监控定时任务
// 周期：取最新价 -> 存快照 -> 与最近情绪分析比对 -> 命中则生成买卖提醒（去重）。
// ============================================================================
import type { Store } from '../../../web/src/lib/sync';
import type { Reminder, WatchlistItem } from '../../../web/src/types';
import { getQuote } from '../../../web/src/lib/dataSources';
import { evaluateAlert } from '../../../web/src/engines/watchlistMonitor';
import { newId } from '../../../web/src/lib/sync/local';

let timer: NodeJS.Timeout | null = null;

export function startWatchlistPoller(store: Store, _defaultUser: string, intervalMs: number) {
  const run = async () => {
    try {
      const items = await store.listAllWatchlists();
      for (const item of items) {
        await processItem(store, item);
      }
    } catch (e) {
      console.warn('[poller] tick error', (e as Error).message);
    }
  };
  // 启动后立即跑一次，之后按间隔
  run();
  timer = setInterval(run, intervalMs);
  console.log(`🔁 自选股监控已启动，间隔 ${intervalMs / 1000}s`);
}

async function processItem(store: Store, item: WatchlistItem) {
  if (!item.alert_config.enabled) return;
  try {
    const { quote } = await getQuote(item.stock_code);
    await store.savePriceSnapshot({ stock_code: item.stock_code, price: quote.price, ts: new Date().toISOString() });

    const sentiment = await store.getLatestSentiment(item.user_id, item.stock_code);
    const suggestion = evaluateAlert(item, quote.price, sentiment);
    if (!suggestion) return;

    // 去重：同股票同类型已有 pending 提醒则跳过
    const reminders = await store.listReminders(item.user_id);
    const dup = reminders.find(
      (r) => r.type === suggestion.type && (r.payload as any)?.stock_code === item.stock_code && r.status === 'pending'
    );
    if (dup) return;

    const reminder: Reminder = {
      id: newId(),
      user_id: item.user_id,
      type: suggestion.type,
      status: 'pending',
      title: suggestion.title,
      body: suggestion.body,
      payload: suggestion.payload,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString()
    };
    await store.createReminder(reminder);
    console.log(`🔔 新提醒[${suggestion.type}] ${suggestion.title}`);
  } catch (e) {
    console.warn(`[poller] ${item.stock_code} 处理失败: ${(e as Error).message}`);
  }
}

export function stopWatchlistPoller() {
  if (timer) clearInterval(timer);
}
