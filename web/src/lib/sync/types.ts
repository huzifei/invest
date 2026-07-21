// ============================================================================
// 同步层接口：前端/后端共用。本地(JSON) 与 Supabase 两套实现。
// ============================================================================
import type { AnalysisRecord, PriceSnapshot, Reminder, User, WatchlistItem, SentimentReport } from '../../types';

export interface Store {
  ensureUser(identity: string): Promise<User>;
  listWatchlist(userId: string): Promise<WatchlistItem[]>;
  listAllWatchlists(): Promise<WatchlistItem[]>;
  upsertWatchlist(item: WatchlistItem): Promise<void>;
  removeWatchlist(userId: string, code: string): Promise<void>;

  listAnalyses(userId: string): Promise<AnalysisRecord[]>;
  getAnalysesByStock(userId: string, code: string): Promise<AnalysisRecord[]>;
  saveAnalysis(rec: AnalysisRecord): Promise<void>;
  getLatestSentiment(userId: string, code: string): Promise<SentimentReport | null>;

  listReminders(userId: string): Promise<Reminder[]>;
  createReminder(r: Reminder): Promise<void>;
  updateReminder(id: string, patch: Partial<Reminder>): Promise<void>;

  savePriceSnapshot(s: PriceSnapshot): Promise<void>;
  getLatestPrice(code: string): Promise<PriceSnapshot | null>;
  listPriceSnapshots(code: string, limit: number): Promise<PriceSnapshot[]>;
}
