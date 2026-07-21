import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { api } from '../api/client';
import { useUser } from '../store/useUser';
import { AlignmentBadge, ActionBadge } from '../components/badges';
import type { SentimentReport, WatchlistItem } from '../types';

export default function Watchlist() {
  const { userId } = useUser();
  const nav = useNavigate();
  const qc = useQueryClient();
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [msg, setMsg] = useState('');

  const wl = useQuery({ queryKey: ['wl', userId], queryFn: () => api.listWatchlist(userId) });
  const an = useQuery({ queryKey: ['an', userId], queryFn: () => api.listAnalyses(userId) });
  const rm = useQuery({ queryKey: ['rm', userId], queryFn: () => api.listReminders(userId) });

  const latestSentiment = (code: string): SentimentReport | null => {
    const list = (an.data || []).filter((a) => a.stock_code === code && a.type === 'sentiment');
    return (list[0]?.result as SentimentReport) ?? null;
  };

  const add = useMutation({
    mutationFn: () => api.addWatchlist(userId, code.trim(), name.trim() || code.trim()),
    onSuccess: () => {
      setMsg(`已添加 ${code.trim()} 并生成情绪基准`);
      setCode('');
      setName('');
      qc.invalidateQueries({ queryKey: ['wl', userId] });
      qc.invalidateQueries({ queryKey: ['an', userId] });
      qc.invalidateQueries({ queryKey: ['rm', userId] });
    },
    onError: (e: any) => setMsg(`添加失败：${e.message}`)
  });

  const remove = useMutation({
    mutationFn: (c: string) => api.removeWatchlist(userId, c),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['wl', userId] });
    }
  });

  const pending = (rm.data || []).filter((r) => r.status === 'pending').length;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-lg font-semibold text-slate-100">自选股</h1>
        {pending > 0 && (
          <button onClick={() => nav('/reminders')} className="text-xs bg-rose-600/80 text-white px-2 py-1 rounded-full">
            {pending} 条提醒
          </button>
        )}
      </div>

      <div className="card space-y-2">
        <div className="text-sm text-slate-300">添加个股到自选（加入后自动生成情绪基准，用于监控提醒）</div>
        <div className="flex gap-2">
          <input className="input" placeholder="代码 如 600519" value={code} onChange={(e) => setCode(e.target.value)} />
          <input className="input" placeholder="名称(可选)" value={name} onChange={(e) => setName(e.target.value)} />
        </div>
        <button className="btn btn-primary w-full" disabled={!code.trim() || add.isPending} onClick={() => add.mutate()}>
          {add.isPending ? '添加中…' : '加入自选'}
        </button>
        {msg && <div className="text-xs text-slate-400">{msg}</div>}
      </div>

      <div className="space-y-2">
        {(wl.data || []).length === 0 && <div className="text-sm text-slate-500 text-center py-8">暂无自选股，先添加一只吧</div>}
        {(wl.data || []).map((w: WatchlistItem) => {
          const s = latestSentiment(w.stock_code);
          return (
            <div key={w.stock_code} className="card flex items-center justify-between">
              <div>
                <div className="font-medium text-slate-100">
                  {w.stock_name} <span className="text-xs text-slate-500">{w.stock_code}</span>
                </div>
                {s ? (
                  <div className="mt-1 flex items-center gap-2 text-xs">
                    <AlignmentBadge alignment={s.alignment} />
                    <ActionBadge action={s.tradePlan.action} />
                    <span className="text-slate-500">强度 {s.trendStrength}</span>
                  </div>
                ) : (
                  <div className="mt-1 text-xs text-slate-500">暂无情绪分析</div>
                )}
              </div>
              <div className="flex flex-col gap-1 items-end">
                <div className="flex gap-1">
                  <button className="btn btn-ghost text-xs" onClick={() => nav(`/sentiment/${w.stock_code}`)}>情绪</button>
                  <button className="btn btn-ghost text-xs" onClick={() => nav(`/fundamental/${w.stock_code}`)}>基本面</button>
                </div>
                <button className="text-xs text-slate-500" onClick={() => remove.mutate(w.stock_code)}>删除</button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
