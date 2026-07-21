// ============================================================================
// 行情数据源：东方财富公开接口（无需密钥）
// 说明：浏览器直连通常被 CORS 拦截，故由后端代理调用；断网/失败时由 index 回退到 mock。
// ============================================================================
import type { Candle } from '../../types';

/** 根据代码推断市场：6 开头=上交所(1)，其余按深交所(0)处理 */
export function inferMarket(code: string): string {
  return code.startsWith('6') ? '1' : '0';
}

export interface Quote {
  code: string;
  name: string;
  price: number;
  changePct: number;
}

/** 获取日线 K 线（默认取最近 limit 根） */
export async function fetchKline(code: string, limit = 250): Promise<Candle[]> {
  const secid = `${inferMarket(code)}.${code}`;
  const url =
    `https://push2his.eastmoney.com/api/qt/stock/kline/get?secid=${secid}` +
    `&fields1=f1,f2,f3,f4,f5,f6&fields2=f51,f52,f53,f54,f55,f56,f57,f58` +
    `&klt=101&fqt=1&beg=0&end=20500101&lmt=${limit}`;
  const res = await fetch(url, { headers: { Referer: 'https://quote.eastmoney.com/' }, signal: AbortSignal.timeout(8000) });
  if (!res.ok) throw new Error(`eastmoney kline http ${res.status}`);
  const json = (await res.json()) as any;
  const kl = json?.data?.klines;
  if (!Array.isArray(kl) || kl.length === 0) throw new Error('eastmoney kline empty');
  const candles: Candle[] = kl.map((line: string) => {
    const [date, open, close, high, low, vol] = line.split(',');
    return {
      date,
      open: +open,
      close: +close,
      high: +high,
      low: +low,
      volume: Math.round(+vol * 100) // 东财 volume 单位为"手"，换算为股
    };
  });
  return candles;
}

/** 获取实时行情快照 */
export async function fetchQuote(code: string): Promise<Quote> {
  const secid = `${inferMarket(code)}.${code}`;
  const url =
    `https://push2.eastmoney.com/api/qt/stock/get?secid=${secid}` +
    `&fields=f43,f44,f45,f46,f48,f57,f58,f168,f169`;
  const res = await fetch(url, { headers: { Referer: 'https://quote.eastmoney.com/' }, signal: AbortSignal.timeout(8000) });
  if (!res.ok) throw new Error(`eastmoney quote http ${res.status}`);
  const d = (await res.json()) as any;
  const price = +(d?.data?.f43 ?? 0) / 100;
  const changePct = +(d?.data?.f169 ?? 0) / 100;
  const name = d?.data?.f58 ?? code;
  if (!price) throw new Error('eastmoney quote empty');
  return { code, name, price, changePct };
}
