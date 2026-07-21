// ============================================================================
// 财务/技术 指标计算工具（纯函数，可单测）
// ============================================================================

export function sum(arr?: number[]): number | undefined {
  if (!arr || arr.length === 0) return undefined;
  return arr.reduce((a, b) => a + (Number.isFinite(b) ? b : 0), 0);
}

export function avg(arr?: number[]): number | undefined {
  const s = sum(arr);
  if (s === undefined || !arr || arr.length === 0) return undefined;
  return s / arr.length;
}

/** 复合年增长率 (CAGR)，输入按时间升序的序列 */
export function cagr(arr?: number[]): number | undefined {
  if (!arr || arr.length < 2) return undefined;
  const first = arr[0];
  const last = arr[arr.length - 1];
  if (!Number.isFinite(first) || first <= 0 || !Number.isFinite(last)) return undefined;
  const years = arr.length - 1;
  return Math.pow(last / first, 1 / years) - 1;
}

/** 分红率 = 近N年分红合计 / 近N年净利润合计 */
export function dividendPayoutRatio(dividends?: number[], netProfit?: number[]): number | undefined {
  const d = sum(dividends);
  const p = sum(netProfit);
  if (d === undefined || p === undefined || p <= 0) return undefined;
  return d / p;
}

/** 有息负债率 = 有息负债 / 总资产 */
export function interestBearingDebtRatio(debt?: number, assets?: number): number | undefined {
  if (debt === undefined || assets === undefined || assets <= 0) return undefined;
  return debt / assets;
}

/** 投入资本税前回报率 ROIC = 税前利润 / 投入资本（取近3年均值更稳） */
export function roic(pretaxProfit?: number[], investedCapital?: number): number | undefined {
  if (!pretaxProfit || investedCapital === undefined || investedCapital <= 0) return undefined;
  const p = avg(pretaxProfit);
  if (p === undefined) return undefined;
  return p / investedCapital;
}

/** 自由现金流质量：FCF 占经营现金流比例（>0.7 视为高质量） */
export function fcfQuality(fcf?: number[], ocf?: number[]): string | undefined {
  if (!fcf || !ocf || fcf.length === 0 || ocf.length === 0) return undefined;
  const f = sum(fcf);
  const o = sum(ocf);
  if (f === undefined || o === undefined || o <= 0) return undefined;
  const r = f / o;
  if (r >= 0.7) return '高（自由现金流占经营现金流 70% 以上，利润含金量高）';
  if (r >= 0.4) return '中（自由现金流占经营现金流 40%-70%）';
  return '偏低（自由现金流占经营现金流不足 40%，需靠持续投入换增长）';
}

/** 简单移动平均，返回与输入等长的数组，前 (period-1) 个为 null */
export function sma(values: number[], period: number): (number | null)[] {
  const out: (number | null)[] = new Array(values.length).fill(null);
  let acc = 0;
  for (let i = 0; i < values.length; i++) {
    acc += values[i];
    if (i >= period) acc -= values[i - period];
    if (i >= period - 1) out[i] = acc / period;
  }
  return out;
}

/** 指数移动平均（EMA），使用 seed = 前 period 个 SMA */
export function ema(values: number[], period: number): (number | null)[] {
  const out: (number | null)[] = new Array(values.length).fill(null);
  if (values.length < period) return out;
  const k = 2 / (period + 1);
  let prev = 0;
  for (let i = 0; i < values.length; i++) {
    if (i < period - 1) continue;
    if (i === period - 1) {
      let acc = 0;
      for (let j = 0; j < period; j++) acc += values[j];
      prev = acc / period;
      out[i] = prev;
    } else {
      prev = values[i] * k + prev * (1 - k);
      out[i] = prev;
    }
  }
  return out;
}

/** 乖离率(%) = (价格 - MA) / MA * 100 */
export function bias(price: number, ma: number | null | undefined): number | null {
  if (ma === null || ma === undefined || ma === 0) return null;
  return ((price - ma) / ma) * 100;
}

/** 百分比格式化 */
export function pct(x: number | undefined, digits = 1): string {
  if (x === undefined || !Number.isFinite(x)) return '—';
  return `${(x * 100).toFixed(digits)}%`;
}

/** 安全取数 */
export function num(x: number | undefined | null): number | undefined {
  return x !== undefined && x !== null && Number.isFinite(x) ? x : undefined;
}
