// ============================================================================
// 市场情绪（K线）分析引擎
// 输入日线序列 -> 输出 趋势/均线/抵扣价预演/信号/买卖计划/预演文字
// 设计原则：图形不是预测，而是"已经发生了什么，接下来可能还会发生什么"的预演。
// ============================================================================
import type { Candle, SentimentReport, Trend, Alignment, Signal, DeductionForecast, Direction } from '../types';
import { sma, ema, bias, num } from './ratios';

const PERIODS = [20, 60, 120] as const;

/** 取 MA 序列上最后一个与前一个有效值（用于判断方向/斜率） */
function lastTwoValid(series: (number | null)[]): [number, number] | null {
  let last: number | null = null;
  let prev: number | null = null;
  for (let i = series.length - 1; i >= 0; i--) {
    if (series[i] !== null) {
      if (last === null) last = series[i] as number;
      else {
        prev = series[i] as number;
        break;
      }
    }
  }
  return last !== null && prev !== null ? [prev, last] : null;
}

function directionFromPair(a: number, b: number): Direction {
  const d = b - a;
  if (d > Math.abs(a) * 0.0005) return 'up';
  if (d < -Math.abs(a) * 0.0005) return 'down';
  return 'flat';
}

/** 抵扣价预演：用 N 日前收盘价（即将"掉落"出均线窗口的价格）推算未来均线方向 */
function deduce(period: 20 | 60 | 120, closes: number[]): DeductionForecast {
  const L = closes.length - 1;
  const maSeries = sma(closes, period);
  const pair = lastTwoValid(maSeries);
  const currentDirection: Direction = pair ? directionFromPair(pair[0], pair[1]) : 'flat';

  const deductIdx = L - period + 1; // 即将掉出窗口的抵扣价位置
  if (deductIdx < 0) {
    return {
      period,
      currentDirection,
      futureDirection: 'flat',
      note: `数据不足（需≥${period}根），无法用抵扣价预演${period}日均线未来方向。`
    };
  }
  const deductPrice = closes[deductIdx];
  const cur = closes[L];
  let futureDirection: Direction;
  const gap = (cur - deductPrice) / (deductPrice || 1);
  if (gap > 0.002) futureDirection = 'up';
  else if (gap < -0.002) futureDirection = 'down';
  else futureDirection = 'flat';

  return {
    period,
    currentDirection,
    futureDirection,
    note: `当前${period}日均线${zh(currentDirection)}；抵扣价=${deductPrice.toFixed(2)}，现价${cur.toFixed(2)}，若价格维持则${period}日线将${zh(futureDirection)}。`
  };
}

function zh(t: Direction): string {
  return t === 'up' ? '上行' : t === 'down' ? '下行' : '走平';
}

export function analyzeSentiment(candles: Candle[], stockCode: string): SentimentReport {
  const closes = candles.map((c) => c.close);
  const highs = candles.map((c) => c.high);
  const lows = candles.map((c) => c.low);
  const vols = candles.map((c) => c.volume);
  const L = closes.length - 1;

  const ma20 = sma(closes, 20);
  const ma60 = sma(closes, 60);
  const ma120 = sma(closes, 120);
  const ema20 = ema(closes, 20);

  const get = (s: (number | null)[], i = L): number | undefined => (i >= 0 && i < s.length ? num(s[i]) : undefined);
  const m20 = get(ma20);
  const m60 = get(ma60);
  const m120 = get(ma120);
  const e20 = get(ema20);
  const lastClose = closes[L];

  // 乖离率
  const diff20 = bias(lastClose, m20);
  const diff60 = bias(lastClose, m60);
  const diff120 = bias(lastClose, m120);

  // 抵扣价预演
  const deductions = PERIODS.map((p) => deduce(p, closes));

  // 多空排列
  let alignment: Alignment = 'none';
  if (m20 && m60 && m120) {
    if (m20 > m60 && m60 > m120 && lastClose > m20) alignment = 'bullish';
    else if (m20 < m60 && m60 < m120 && lastClose < m20) alignment = 'bearish';
  }

  // 趋势
  let trend: Trend = 'sideways';
  if (alignment === 'bullish') trend = 'up';
  else if (alignment === 'bearish') trend = 'down';
  else {
    const d20 = lastTwoValid(ma20);
    if (d20) {
      const d = directionFromPair(d20[0], d20[1]);
      trend = d === 'flat' ? 'sideways' : d;
    } else trend = 'sideways';
  }

  // ---- 预警信号：大量 / 缺口 / 密集 / 乖离 ----
  const signals: Signal[] = [];

  // 大量：当日量 > 近20日均量 2.5 倍
  {
    const recentVol = vols.slice(Math.max(0, L - 19));
    const avgVol = recentVol.reduce((a, b) => a + b, 0) / recentVol.length;
    if (L >= 1 && avgVol > 0 && vols[L] > avgVol * 2.5) {
      signals.push({ type: '大量', strength: 'high', text: `今日成交量 ${fmtVol(vols[L])} 为近20日均量 ${fmtVol(avgVol)} 的 ${(vols[L] / avgVol).toFixed(1)} 倍，多空分歧剧烈，方向决出后具有高确定性。` });
    }
  }
  // 缺口
  if (L >= 1) {
    if (lows[L] > highs[L - 1]) signals.push({ type: '缺口', strength: 'medium', text: `向上跳空缺口（今低 ${lows[L].toFixed(2)} > 昨高 ${highs[L - 1].toFixed(2)}），视为强势或突破信号。` });
    else if (highs[L] < lows[L - 1]) signals.push({ type: '缺口', strength: 'medium', text: `向下跳空缺口（今高 ${highs[L].toFixed(2)} < 昨低 ${lows[L - 1].toFixed(2)}），弱势信号。` });
  }
  // 密集：近20日高低区间 / 均价 < 5%
  {
    const win = 20;
    const slice = candles.slice(Math.max(0, L - win + 1));
    const maxH = Math.max(...slice.map((c) => c.high));
    const minL = Math.min(...slice.map((c) => c.low));
    const avgP = slice.reduce((a, c) => a + c.close, 0) / slice.length;
    if (avgP > 0 && (maxH - minL) / avgP < 0.05) {
      signals.push({ type: '密集', strength: 'high', text: `近${win}日振幅仅 ${(((maxH - minL) / avgP) * 100).toFixed(1)}%，密集成交区，往往是波段行情的起点（无论上下）。` });
    }
  }
  // 乖离
  if (diff20 !== null && Math.abs(diff20) > 15) {
    signals.push({ type: '乖离', strength: 'medium', text: `价格较 MA20 乖离 ${diff20.toFixed(1)}%，短期偏离过大，有向均线回归需求。` });
  }

  // ---- 形态识别（基于近60日）----
  const look = Math.min(60, L);
  const seg = candles.slice(L - look + 1);
  const segLows = seg.map((c) => c.low);
  const segHighs = seg.map((c) => c.high);
  const priorLow = Math.min(...segLows.slice(0, segLows.length - 1));
  const priorHigh = Math.max(...segHighs.slice(0, segHighs.length - 1));
  const recentLow = segLows[segLows.length - 1];
  const recentClose = seg[seg.length - 1].close;
  const avgVolSeg = seg.slice(0, -1).reduce((a, c) => a + c.volume, 0) / (seg.length - 1);

  // 2B：创新低后突破前低（跌破前低又站回其上）
  if (recentLow < priorLow && recentClose > priorLow) {
    signals.push({ type: '2B', strength: 'high', text: '2B 信号：价格先跌破前低后重新站回前低之上，下降趋势可能终结，反转雏形出现。' });
  }
  // 假突破：越过前高但缩量回落
  if (seg[seg.length - 1].high > priorHigh && recentClose < priorHigh && seg[seg.length - 1].volume < avgVolSeg) {
    signals.push({ type: '假突破', strength: 'medium', text: '假突破：一度越过前高但缩量回落收于前高下方，警惕诱多。' });
  }
  // 破底翻：跌破前低后收盘收回前低上方（与2B相近，强调反转）
  if (recentLow < priorLow && recentClose > priorLow) {
    signals.push({ type: '破底翻', strength: 'high', text: '破底翻：破前低后迅速收回，空方动能衰竭，转多信号。' });
  }
  // 回撤：上行趋势中价格回踩上行 MA60
  if (alignment === 'bullish' && m60 && m20 && lastClose < m20 && lastClose > m60 * 0.97) {
    signals.push({ type: '回撤', strength: 'medium', text: '回撤：多头排列中价格回踩上行 MA60 附近，若无法使 MA60 拐头则为买点。' });
  }

  // 多空排列信号
  if (alignment === 'bullish') signals.push({ type: '多头排列', strength: 'high', text: '短期>中期>长期均线多头排列，长期趋势向上。' });
  if (alignment === 'bearish') signals.push({ type: '空头排列', strength: 'high', text: '短期<中期<长期均线空头排列，长期趋势向下。' });

  // ---- 买卖计划 ----
  const tradePlan = buildTradePlan({ alignment, deductions, signals, m60, m120, lastClose, diff20 });

  // ---- 趋势强度 ----
  let strength = 30;
  if (alignment === 'bullish') strength += 30;
  if (alignment === 'bearish') strength -= 30;
  if (deductions.every((d) => d.futureDirection === 'up')) strength += 15;
  if (deductions.every((d) => d.futureDirection === 'down')) strength -= 15;
  if (signals.some((s) => s.type === '大量')) strength += 10;
  if (diff20 !== null && Math.abs(diff20) > 10) strength -= 10;
  strength = Math.max(0, Math.min(100, strength));

  // ---- 预演文字 ----
  const narrative = buildNarrative({ trend, alignment, deductions, signals, tradePlan, m20, m60, m120, lastClose, diff20 });

  return {
    stockCode,
    asOf: candles[L].date,
    generatedAt: new Date().toISOString(),
    trend,
    trendStrength: strength,
    ma: { ma20: m20 ?? 0, ma60: m60 ?? 0, ma120: m120 ?? 0, ema20: e20 ?? 0, lastClose },
    bias: { diff20: diff20 ?? 0, diff60: diff60 ?? 0, diff120: diff120 ?? 0 },
    alignment,
    deductions,
    signals,
    tradePlan,
    narrative
  };
}

function buildTradePlan(args: {
  alignment: Alignment;
  deductions: DeductionForecast[];
  signals: Signal[];
  m60?: number;
  m120?: number;
  lastClose: number;
  diff20: number | null;
}): SentimentReport['tradePlan'] {
  const { alignment, deductions, signals, m60, m120, lastClose, diff20 } = args;
  const allUp = deductions.every((d) => d.futureDirection === 'up');
  const allDown = deductions.every((d) => d.futureDirection === 'down');

  // 顺势买入：多头排列 + 均线集体上行 + 回撤到上行均线
  if (alignment === 'bullish' && allUp) {
    const hasPullback = signals.some((s) => s.type === '回撤' || s.type === '密集');
    const stop = m60 ? +(m60 * 0.97).toFixed(2) : undefined;
    const target = m120 ? +(m120 * 1.15).toFixed(2) : undefined;
    const riskReward = stop && target ? +((target - lastClose) / (lastClose - stop)).toFixed(2) : undefined;
    return {
      action: hasPullback || signals.some((s) => s.type === '2B') ? 'buy' : 'wait',
      triggers: [
        'MA10/20/60 多头排列且 MA20/60/120 抵扣价预演集体上行',
        hasPullback ? '回撤至上行 MA60 附近且不使其拐头，为加仓点' : '密集成交区末端、即将形成多头排列时买入，而非突破后追高',
        `止损参考 MA60 下方约 ${stop}`,
        `目标空间参考 MA120 上方约 ${target}`
      ],
      stopLoss: stop,
      target,
      riskReward
    };
  }
  if (alignment === 'bearish' || allDown) {
    return {
      action: 'sell',
      triggers: [
        '均线空头排列或抵扣价预演集体下行，向下均线会拖拽价格',
        '反弹至下行均线附近为减仓/离场机会',
        '仅在出现 2B / 破底翻 且放量确认后再评估反转'
      ]
    };
  }
  return {
    action: 'wait',
    triggers: [
      '多空信号未共振，等待均线密集后的方向选择',
      '关注抵扣价剪刀差：下行抵扣价与上行股价出现突然剪刀差时，是均线加速拐头的关键窗口',
      '单一信号（破线/拐头/交叉）不足以入场，需多指数/多周期共振'
    ]
  };
}

function buildNarrative(args: {
  trend: Trend;
  alignment: Alignment;
  deductions: DeductionForecast[];
  signals: Signal[];
  tradePlan: SentimentReport['tradePlan'];
  m20?: number;
  m60?: number;
  m120?: number;
  lastClose: number;
  diff20: number | null;
}): string {
  const { trend, alignment, deductions, signals, tradePlan, m20, m60, m120, lastClose } = args;
  const lines: string[] = [];
  lines.push(
    `截至最近交易日，现价 ${lastClose.toFixed(2)}，MA20=${m20?.toFixed(2) ?? '—'}、MA60=${m60?.toFixed(2) ?? '—'}、MA120=${m120?.toFixed(2) ?? '—'}。`
  );
  const trendZh = trend === 'up' ? '上行' : trend === 'down' ? '下行' : '横盘';
  lines.push(`当前趋势${trendZh}${alignment === 'bullish' ? '，呈多头排列' : alignment === 'bearish' ? '，呈空头排列' : '，排列尚未明确'}。`);
  const upCount = deductions.filter((d) => d.futureDirection === 'up').length;
  const downCount = deductions.filter((d) => d.futureDirection === 'down').length;
  lines.push(`抵扣价预演：${upCount} 条均线将上行、${downCount} 条将下行——均线本质是市场成本的运动，成本方向即趋势方向。`);
  if (signals.length) {
    lines.push(`预警信号：${signals.map((s) => s.type).join('、')}。`);
  } else {
    lines.push('暂未触发大量/缺口/密集/乖离等预警信号。');
  }
  const actionZh = tradePlan.action === 'buy' ? '出现顺势/回踩买点，可结合盈亏比（当前约 ' + (tradePlan.riskReward ?? '—') + '）择机介入' : tradePlan.action === 'sell' ? '以减仓/避险为主，止损第一' : '保持观望，等待多周期共振';
  lines.push(`结论：${actionZh}。`);
  return lines.join('');
}

function fmtVol(v: number): string {
  if (v >= 1e8) return `${(v / 1e8).toFixed(2)}亿`;
  if (v >= 1e4) return `${(v / 1e4).toFixed(1)}万`;
  return v.toFixed(0);
}
