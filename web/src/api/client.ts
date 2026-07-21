// 前端 API 客户端：封装对后端 /api 的调用
import type { Candle, Financials, FundamentalReport, SentimentReport, WatchlistItem, AnalysisRecord, Reminder } from '../types';

// 前后端可分域名部署：设置 VITE_API_BASE（需含 /api 前缀，如 https://api.example.com/api）；
// 未设置时回退同源 /api（适用于前后端同域名/同端口）。
const BASE = (import.meta.env.VITE_API_BASE as string | undefined) || '/api';

async function j<T>(res: Response): Promise<T> {
  if (!res.ok) {
    const t = await res.text().catch(() => '');
    throw new Error(t || `HTTP ${res.status}`);
  }
  return res.json() as Promise<T>;
}

export const api = {
  health: () => fetch(`${BASE}/health`).then((r) => j<{ ok: boolean; sync: string; ima: boolean }>(r)),

  kline: (code: string, limit = 250) => fetch(`${BASE}/stock/${code}/kline?limit=${limit}`).then((r) => j<{ code: string; candles: Candle[]; source: string }>(r)),

  quote: (code: string) => fetch(`${BASE}/stock/${code}/quote`).then((r) => j<{ code: string; name: string; price: number; changePct: number; source: string }>(r)),

  financials: (code: string) => fetch(`${BASE}/stock/${code}/financials`).then((r) => j<{ code: string; financials: Financials | null; source: string }>(r)),

  analyzeSentiment: (code: string, userId: string) => fetch(`${BASE}/analyze/sentiment/${code}?userId=${userId}`).then((r) => j<{ report: SentimentReport; recordId: string; source: string }>(r)),

  analyzeFundamental: (financials: Financials, userId: string) =>
    fetch(`${BASE}/analyze/fundamental`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId, financials })
    }).then((r) => j<{ report: FundamentalReport; recordId: string }>(r)),

  listWatchlist: (userId: string) => fetch(`${BASE}/watchlist?userId=${userId}`).then((r) => j<WatchlistItem[]>(r)),

  addWatchlist: (userId: string, code: string, name: string) =>
    fetch(`${BASE}/watchlist`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId, code, name })
    }).then((r) => j<{ item: WatchlistItem; seededSentiment: boolean }>(r)),

  removeWatchlist: (userId: string, code: string) => fetch(`${BASE}/watchlist/${code}?userId=${userId}`, { method: 'DELETE' }).then((r) => j<{ ok: boolean }>(r)),

  listAnalyses: (userId: string) => fetch(`${BASE}/analyses?userId=${userId}`).then((r) => j<AnalysisRecord[]>(r)),

  listReminders: (userId: string) => fetch(`${BASE}/reminders?userId=${userId}`).then((r) => j<Reminder[]>(r)),

  ackReminder: (id: string, status: 'done' | 'dismissed') =>
    fetch(`${BASE}/reminders/${id}/ack`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ status }) }).then((r) => j<{ ok: boolean }>(r)),

  uploadIma: (recordId: string, userId: string) =>
    fetch(`${BASE}/ima/upload`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ recordId, userId })
    }).then((r) => j<{ status: 'uploaded' | 'pending'; message: string; url?: string }>(r))
};
