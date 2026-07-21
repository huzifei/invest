// ============================================================================
// Supabase 适配器：将 Store 接口映射到 Supabase 表，实现多端实时同步。
// 使用前提：设置环境变量 SYNC_BACKEND=supabase、SUPABASE_URL、SUPABASE_ANON_KEY。
// 表结构（建表 SQL 见 README）与本地 JSON 字段一致。
// 注：使用字符串变量做动态 import，避免在未安装/未配置时触发静态类型解析失败。
// ============================================================================
import type { AnalysisRecord, PriceSnapshot, Reminder, User, WatchlistItem, SentimentReport } from '../../types';
import type { Store } from './types';
import { newId } from './local';

export class SupabaseStore implements Store {
  private ready: Promise<any>;

  constructor(url: string, key: string) {
    const spec = '@supabase/supabase-js';
    this.ready = (async () => {
      const mod: any = await import(/* @vite-ignore */ spec);
      return mod.createClient(url, key);
    })();
  }

  private async sb() {
    return this.ready;
  }

  async ensureUser(identity: string): Promise<User> {
    const sb = await this.sb();
    const { data } = await sb.from('users').select('*').eq('id', identity).maybeSingle();
    if (data) return data as User;
    const u: User = { id: identity, name: identity, created_at: new Date().toISOString() };
    await sb.from('users').upsert(u);
    return u;
  }

  async listWatchlist(userId: string): Promise<WatchlistItem[]> {
    const sb = await this.sb();
    const { data } = await sb.from('watchlists').select('*').eq('user_id', userId);
    return (data as WatchlistItem[]) ?? [];
  }

  async listAllWatchlists(): Promise<WatchlistItem[]> {
    const sb = await this.sb();
    const { data } = await sb.from('watchlists').select('*');
    return (data as WatchlistItem[]) ?? [];
  }

  async upsertWatchlist(item: WatchlistItem): Promise<void> {
    const sb = await this.sb();
    await sb.from('watchlists').upsert(item, { onConflict: 'user_id,stock_code' });
  }

  async removeWatchlist(userId: string, code: string): Promise<void> {
    const sb = await this.sb();
    await sb.from('watchlists').delete().eq('user_id', userId).eq('stock_code', code);
  }

  async listAnalyses(userId: string): Promise<AnalysisRecord[]> {
    const sb = await this.sb();
    const { data } = await sb.from('analyses').select('*').eq('user_id', userId).order('created_at', { ascending: false });
    return (data as AnalysisRecord[]) ?? [];
  }

  async getAnalysesByStock(userId: string, code: string): Promise<AnalysisRecord[]> {
    const sb = await this.sb();
    const { data } = await sb.from('analyses').select('*').eq('user_id', userId).eq('stock_code', code).order('created_at', { ascending: false });
    return (data as AnalysisRecord[]) ?? [];
  }

  async saveAnalysis(rec: AnalysisRecord): Promise<void> {
    const sb = await this.sb();
    await sb.from('analyses').insert(rec);
  }

  async getLatestSentiment(userId: string, code: string): Promise<SentimentReport | null> {
    const list = await this.getAnalysesByStock(userId, code);
    const s = list.find((a) => a.type === 'sentiment');
    return (s?.result as SentimentReport) ?? null;
  }

  async listReminders(userId: string): Promise<Reminder[]> {
    const sb = await this.sb();
    const { data } = await sb.from('reminders').select('*').eq('user_id', userId).order('created_at', { ascending: false });
    return (data as Reminder[]) ?? [];
  }

  async createReminder(r: Reminder): Promise<void> {
    const sb = await this.sb();
    await sb.from('reminders').insert(r);
  }

  async updateReminder(id: string, patch: Partial<Reminder>): Promise<void> {
    const sb = await this.sb();
    await sb.from('reminders').update({ ...patch, updated_at: new Date().toISOString() }).eq('id', id);
  }

  async savePriceSnapshot(s: PriceSnapshot): Promise<void> {
    const sb = await this.sb();
    await sb.from('price_snapshots').insert(s);
  }

  async getLatestPrice(code: string): Promise<PriceSnapshot | null> {
    const sb = await this.sb();
    const { data } = await sb.from('price_snapshots').select('*').eq('stock_code', code).order('ts', { ascending: false }).limit(1).maybeSingle();
    return (data as PriceSnapshot) ?? null;
  }

  async listPriceSnapshots(code: string, limit: number): Promise<PriceSnapshot[]> {
    const sb = await this.sb();
    const { data } = await sb.from('price_snapshots').select('*').eq('stock_code', code).order('ts', { ascending: false }).limit(limit);
    return (data as PriceSnapshot[]) ?? [];
  }
}

export function createSupabaseStore(): SupabaseStore {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_ANON_KEY;
  if (!url || !key) throw new Error('缺少 SUPABASE_URL / SUPABASE_ANON_KEY');
  return new SupabaseStore(url, key);
}
