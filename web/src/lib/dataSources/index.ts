// ============================================================================
// 数据源统一入口：默认尝试东方财富实时源，失败（断网/CORS/限流）自动回退 mock。
// 通过环境变量 DATA_SOURCE=mock 可强制使用样例数据。
// ============================================================================
import type { Candle, Financials } from '../../types';
import { fetchKline, fetchQuote, type Quote } from './eastmoney';
import { generateCandles, getSampleFinancials } from './mock';

function forceMock(): boolean {
  return (process.env.DATA_SOURCE || '').toLowerCase() === 'mock';
}

export async function getKline(code: string, limit = 250): Promise<{ candles: Candle[]; source: 'eastmoney' | 'mock' }> {
  if (!forceMock()) {
    try {
      const candles = await fetchKline(code, limit);
      if (candles.length >= 120) return { candles, source: 'eastmoney' };
    } catch (e) {
      console.warn(`[dataSource] eastmoney kline 失败，回退 mock: ${(e as Error).message}`);
    }
  }
  return { candles: generateCandles(code, Math.max(limit, 240)), source: 'mock' };
}

export async function getQuote(code: string): Promise<{ quote: Quote; source: 'eastmoney' | 'mock' }> {
  if (!forceMock()) {
    try {
      const quote = await fetchQuote(code);
      return { quote, source: 'eastmoney' };
    } catch (e) {
      console.warn(`[dataSource] eastmoney quote 失败，回退 mock: ${(e as Error).message}`);
    }
  }
  const sample = getSampleFinancials(code);
  const candles = generateCandles(code, 1);
  const price = sample?.currentPrice ?? candles[0].close;
  return { quote: { code, name: sample?.stockName ?? code, price, changePct: 0 }, source: 'mock' };
}

export function getFinancials(code: string): { financials: Financials | null; source: 'sample' | 'none' } {
  const f = getSampleFinancials(code);
  return { financials: f, source: f ? 'sample' : 'none' };
}

export { inferMarket } from './eastmoney';
