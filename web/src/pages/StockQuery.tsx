import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useNavigate, useParams } from 'react-router-dom';
import { api } from '../api/client';

export default function StockQuery() {
  const nav = useNavigate();
  const params = useParams();
  const [code, setCode] = useState(params.code || '');

  const quote = useQuery({
    queryKey: ['quote', code],
    queryFn: () => api.quote(code.trim()),
    enabled: code.trim().length > 0
  });

  return (
    <div className="space-y-4">
      <h1 className="text-lg font-semibold text-slate-100">个股查询</h1>

      <div className="card space-y-2">
        <label className="label">股票代码</label>
        <input
          className="input"
          placeholder="如 600519 / 300750 / 002594"
          value={code}
          onChange={(e) => setCode(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && code.trim() && nav(`/sentiment/${code.trim()}`)}
        />
        {quote.data && (
          <div className="flex items-baseline gap-2">
            <span className="text-xl font-semibold text-slate-100">{quote.data.name}</span>
            <span className="text-slate-500 text-sm">{quote.data.code}</span>
            <span className={`ml-auto text-lg ${quote.data.changePct >= 0 ? 'text-red-400' : 'text-green-400'}`}>
              {quote.data.price.toFixed(2)} ({quote.data.changePct >= 0 ? '+' : ''}
              {quote.data.changePct.toFixed(2)}%)
            </span>
          </div>
        )}
        {quote.isError && <div className="text-xs text-rose-400">行情获取失败（已用样例兜底）</div>}
      </div>

      <div className="grid grid-cols-1 gap-3">
        <button className="btn btn-primary py-3 text-base" disabled={!code.trim()} onClick={() => nav(`/sentiment/${code.trim()}`)}>
          📊 K线情绪分析
        </button>
        <button className="btn btn-ghost py-3 text-base" disabled={!code.trim()} onClick={() => nav(`/fundamental/${code.trim()}`)}>
          📝 基本面分析（9维度）
        </button>
      </div>

      <div className="text-xs text-slate-500 leading-relaxed">
        提示：情绪分析读取日线 K 线，计算 MA20/60/120、抵扣价预演与预警信号；基本面分析按 9 大维度生成报告，
        完成后会主动提醒你上传至 IMA 资料库。
      </div>
    </div>
  );
}
