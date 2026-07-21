// ============================================================================
// 本地存储实现（JSON 文件）。无需原生依赖，沙箱直接可跑。
// 通过环境变量 SYNC_BACKEND=supabase 可切换为云端同步（见 supabase.ts）。
// ============================================================================
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import type { AnalysisRecord, PriceSnapshot, Reminder, User, WatchlistItem, SentimentReport } from '../../types';
import type { Store } from './types';

interface DB {
  users: User[];
  watchlists: WatchlistItem[];
  analyses: AnalysisRecord[];
  reminders: Reminder[];
  prices: PriceSnapshot[];
}

const DATA_DIR = process.env.DATA_DIR || path.resolve(process.cwd(), '../data');
const FILE = path.join(DATA_DIR, 'app.json');

function load(): DB {
  try {
    const raw = fs.readFileSync(FILE, 'utf-8');
    return JSON.parse(raw) as DB;
  } catch {
    return { users: [], watchlists: [], analyses: [], reminders: [], prices: [] };
  }
}

export class JsonStore implements Store {
  private db: DB;
  private timer: NodeJS.Timeout | null = null;

  constructor() {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    this.db = load();
  }

  private persist() {
    if (this.timer) return;
    this.timer = setTimeout(() => {
      fs.writeFileSync(FILE, JSON.stringify(this.db, null, 2));
      this.timer = null;
    }, 200);
  }

  async ensureUser(identity: string): Promise<User> {
    let u = this.db.users.find((x) => x.id === identity);
    if (!u) {
      u = { id: identity, name: identity, created_at: new Date().toISOString() };
      this.db.users.push(u);
      this.persist();
    }
    return u;
  }

  async listWatchlist(userId: string): Promise<WatchlistItem[]> {
    return this.db.watchlists.filter((w) => w.user_id === userId);
  }

  async listAllWatchlists(): Promise<WatchlistItem[]> {
    return this.db.watchlists;
  }

  async upsertWatchlist(item: WatchlistItem): Promise<void> {
    const idx = this.db.watchlists.findIndex((w) => w.user_id === item.user_id && w.stock_code === item.stock_code);
    if (idx >= 0) this.db.watchlists[idx] = item;
    else this.db.watchlists.push(item);
    this.persist();
  }

  async removeWatchlist(userId: string, code: string): Promise<void> {
    this.db.watchlists = this.db.watchlists.filter((w) => !(w.user_id === userId && w.stock_code === code));
    this.persist();
  }

  async listAnalyses(userId: string): Promise<AnalysisRecord[]> {
    return this.db.analyses.filter((a) => a.user_id === userId).sort((a, b) => b.created_at.localeCompare(a.created_at));
  }

  async getAnalysesByStock(userId: string, code: string): Promise<AnalysisRecord[]> {
    return this.db.analyses
      .filter((a) => a.user_id === userId && a.stock_code === code)
      .sort((a, b) => b.created_at.localeCompare(a.created_at));
  }

  async saveAnalysis(rec: AnalysisRecord): Promise<void> {
    this.db.analyses.push(rec);
    this.persist();
  }

  async getLatestSentiment(userId: string, code: string): Promise<SentimentReport | null> {
    const list = await this.getAnalysesByStock(userId, code);
    const s = list.find((a) => a.type === 'sentiment');
    return (s?.result as SentimentReport) ?? null;
  }

  async listReminders(userId: string): Promise<Reminder[]> {
    return this.db.reminders.filter((r) => r.user_id === userId).sort((a, b) => b.created_at.localeCompare(a.created_at));
  }

  async createReminder(r: Reminder): Promise<void> {
    this.db.reminders.push(r);
    this.persist();
  }

  async updateReminder(id: string, patch: Partial<Reminder>): Promise<void> {
    const r = this.db.reminders.find((x) => x.id === id);
    if (r) {
      Object.assign(r, patch, { updated_at: new Date().toISOString() });
      this.persist();
    }
  }

  async savePriceSnapshot(s: PriceSnapshot): Promise<void> {
    this.db.prices.push(s);
    // 仅保留每只股票最近 500 条
    const arr = this.db.prices.filter((p) => p.stock_code === s.stock_code);
    if (arr.length > 500) {
      const toRemove = new Set(arr.slice(0, arr.length - 500).map((p) => p.ts));
      this.db.prices = this.db.prices.filter((p) => !(p.stock_code === s.stock_code && toRemove.has(p.ts)));
    }
    this.persist();
  }

  async getLatestPrice(code: string): Promise<PriceSnapshot | null> {
    const arr = this.db.prices.filter((p) => p.stock_code === code);
    return arr.length ? arr[arr.length - 1] : null;
  }

  async listPriceSnapshots(code: string, limit: number): Promise<PriceSnapshot[]> {
    return this.db.prices.filter((p) => p.stock_code === code).slice(-limit);
  }
}

export function newId(): string {
  return crypto.randomUUID();
}
