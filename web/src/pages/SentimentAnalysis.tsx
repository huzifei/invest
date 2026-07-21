import { useEffect, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useParams, useNavigate } from 'react-router-dom';
import { api } from '../api/client';
import { useUser } from '../store/useUser';
import KLineChart from '../components/KLineChart';
import { AlignmentBadge, ActionBadge, SignalBadge } from '../components/badges';
import type { SentimentReport } from '../types';

export default function SentimentAnalysis() {
  const { code = '' } = useParams();
  const nav = useNavigate();
  const { userId } = useUser();
  const qc = useQueryClient();
  const [report, setReport] = useState<SentimentReport | null>(null);
  const [recordId, setRecordId] = useState<string | null>(null);
  const [imaMsg, setImaMsg] = useState('');

  const klineQ = useQuery({ queryKey: ['kline', code], queryFn: () => api.kline(code), enabled: !!code });
  const anQ = useQuery({ queryKey: ['an', userId], queryFn: () => api.listAnalyses(userId) });

  // 进入页面时尝试展示已有最新情绪分析
  useEffect(() => {
    const list = (anQ.data || []).filter((a) => a.stock_code === code && a.type === 'sentiment');
    if (list[0]) {
      setReport(list[0].result as SentimentReport);
      setRecordId(list[0].id);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [anQ.data, code]);

  const gen = useMutation({
    mutationFn: () => api.analyzeSentiment(code, userId),
    onSuccess: (d) => {
      setReport(d.report);
      setRecordId(d.recordId);
      setImaMsg('');
      qc.invalidateQueries({ queryKey: ['an', userId] });
      qc.invalidateQueries({ queryKey: ['rm', userId] });
      qc.invalidateQueries({ queryKey: ['wl', userId] });
    }
  });

  const upload = useMutation({
    mutationFn: () => api.uploadIma(recordId!, userId),
    onSuccess: (r) => setImaMsg(`IMA：${r.message}`)
  });

  const candles = klineQ.data?.candles || [];

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <button className="text-sm text-slate-400" onClick={() => nav(-1)}>← 返回</button>
        <div className="font-semibold text-slate-100">{code} 市场情绪分析</div>
        <button className="btn btn-primary text-xs" disabled={gen.isPending} onClick={() => gen.mutate()}>
          {gen.isPending ? '分析中…' : report ? '重新分析' : '生成分析'}
        </button>
      </div>

      <div className="card">
        {candles.length > 0 ? (
          <KLineChart candles={candles} />
        ) : (
          <div className="text-center text-slate-500 py-10">加载 K 线中…</div>
        )}
      </div>

      {!report && (
        <div className="card text-center text-sm text-slate-400">
          暂无情绪分析，点击右上角「生成分析」基于 {candles.length || '—'} 根日线计算均线、抵扣价与信号。
        </div>
      )}

      {report && (
        <>
          <div className="grid grid-cols-3 gap-2">
            <Stat label="趋势" value={report.trend === 'up' ? '上行' : report.trend === 'down' ? '下行' : '横盘'} />
            <Stat label="排列" value={<AlignmentBadge alignment={report.alignment} />} />
            <Stat label="强度" value={`${report.trendStrength}/100`} />
          </div>

          <div className="card space-y-2">
            <div className="text-sm font-medium text-slate-200">均线（价格 {report.ma.lastClose.toFixed(2)}）</div>
            <div className="grid grid-cols-4 gap-2 text-center text-xs">
              <MA label="MA20" v={report.ma.ma20} c="#38bdf8" />
              <MA label="MA60" v={report.ma.ma60} c="#f59e0b" />
              <MA label="MA120" v={report.ma.ma120} c="#a78bfa" />
              <MA label="EMA20" v={report.ma.ema20} c="#94a3b8" />
            </div>
            <div className="text-xs text-slate-400">
              乖离率 DIFF：20日 {report.bias.diff20.toFixed(1)}% ｜ 60日 {report.bias.diff60.toFixed(1)}% ｜ 120日 {report.bias.diff120.toFixed(1)}%
            </div>
          </div>

          <div className="card space-y-2">
            <div className="text-sm font-medium text-slate-200">抵扣价预演（市场成本未来方向）</div>
            {report.deductions.map((d) => (
              <div key={d.period} className="text-xs text-slate-300">
                <span className="font-semibold text-slate-100">MA{d.period}</span>：当前
                {d.currentDirection === 'up' ? '上行' : d.currentDirection === 'down' ? '下行' : '走平'} → 未来
                <span className={d.futureDirection === 'up' ? 'text-red-400' : d.futureDirection === 'down' ? 'text-green-400' : 'text-slate-400'}>
                  {d.futureDirection === 'up' ? '上行' : d.futureDirection === 'down' ? '下行' : '走平'}
                </span>
                <div className="text-slate-500 mt-0.5">{d.note}</div>
              </div>
            ))}
          </div>

          <div className="card space-y-2">
            <div className="text-sm font-medium text-slate-200">预警信号</div>
            {report.signals.length ? (
              <div className="flex flex-wrap gap-1.5">
                {report.signals.map((s, i) => (
                  <SignalBadge key={i} type={s.type} strength={s.strength} />
                ))}
              </div>
            ) : (
              <div className="text-xs text-slate-500">暂未触发大量/缺口/密集/乖离</div>
            )}
          </div>

          <div className="card space-y-2">
            <div className="flex items-center justify-between">
              <div className="text-sm font-medium text-slate-200">交易计划</div>
              <ActionBadge action={report.tradePlan.action} />
            </div>
            {report.tradePlan.stopLoss && <div className="text-xs text-slate-400">止损参考：{report.tradePlan.stopLoss}</div>}
            {report.tradePlan.target && <div className="text-xs text-slate-400">目标空间：{report.tradePlan.target}</div>}
            {report.tradePlan.riskReward && <div className="text-xs text-slate-400">盈亏比：{report.tradePlan.riskReward}（建议 ≥3 才参与）</div>}
            <ul className="text-xs text-slate-300 list-disc pl-4 space-y-1">
              {report.tradePlan.triggers.map((t, i) => (
                <li key={i}>{t}</li>
              ))}
            </ul>
          </div>

          <div className="card text-sm text-slate-300 leading-relaxed">{report.narrative}</div>

          <div className="card space-y-2">
            <button className="btn btn-primary w-full" disabled={!recordId || upload.isPending} onClick={() => upload.mutate()}>
              {upload.isPending ? '上传中…' : '上传分析到 IMA 资料库'}
            </button>
            {imaMsg && <div className="text-xs text-slate-400">{imaMsg}</div>}
          </div>
        </>
      )}
    </div>
  );
}

function Stat({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="card text-center">
      <div className="text-xs text-slate-400">{label}</div>
      <div className="mt-1 text-slate-100">{value}</div>
    </div>
  );
}

function MA({ label, v, c }: { label: string; v: number; c: string }) {
  return (
    <div>
      <div style={{ color: c }} className="font-semibold">
        {label}
      </div>
      <div className="text-slate-200">{v.toFixed(2)}</div>
    </div>
  );
}
