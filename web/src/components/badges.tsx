import type { StatementKind, Rating, Alignment, SignalType } from '../types';

export function FactBadge({ kind }: { kind: StatementKind }) {
  const map = {
    fact: { t: '事实', c: 'bg-sky-500/20 text-sky-300 border-sky-500/40' },
    analysis: { t: '分析', c: 'bg-amber-500/20 text-amber-300 border-amber-500/40' },
    advice: { t: '建议', c: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40' }
  } as const;
  const m = map[kind];
  return <span className={`inline-block text-[10px] px-1.5 py-0.5 rounded border ${m.c}`}>{m.t}</span>;
}

const ratingColor: Record<Rating, string> = {
  强烈关注: 'bg-emerald-600 text-white',
  买入: 'bg-green-600 text-white',
  持有: 'bg-slate-600 text-white',
  谨慎: 'bg-amber-600 text-white',
  回避: 'bg-red-700 text-white'
};

export function RatingBadge({ rating }: { rating: Rating }) {
  return <span className={`inline-block px-2.5 py-1 rounded-md text-sm font-semibold ${ratingColor[rating]}`}>{rating}</span>;
}

export function AlignmentBadge({ alignment }: { alignment: Alignment }) {
  const map = {
    bullish: { t: '多头排列', c: 'text-red-400' },
    bearish: { t: '空头排列', c: 'text-green-400' },
    none: { t: '排列未明', c: 'text-slate-400' }
  } as const;
  const m = map[alignment];
  return <span className={`text-sm font-medium ${m.c}`}>{m.t}</span>;
}

const signalStrength: Record<'low' | 'medium' | 'high', string> = {
  low: 'bg-slate-600/50 text-slate-200',
  medium: 'bg-amber-600/40 text-amber-200',
  high: 'bg-rose-600/40 text-rose-200'
};

export function SignalBadge({ type, strength }: { type: SignalType; strength: 'low' | 'medium' | 'high' }) {
  return (
    <span className={`inline-block text-xs px-2 py-1 rounded-md border border-slate-600/60 ${signalStrength[strength]}`}>
      {type}
    </span>
  );
}

export function ActionBadge({ action }: { action: 'buy' | 'sell' | 'wait' }) {
  const map = {
    buy: { t: '买入', c: 'bg-red-600 text-white' },
    sell: { t: '卖出/减仓', c: 'bg-green-700 text-white' },
    wait: { t: '观望', c: 'bg-slate-600 text-white' }
  } as const;
  const m = map[action];
  return <span className={`inline-block px-2.5 py-1 rounded-md text-sm font-semibold ${m.c}`}>{m.t}</span>;
}
