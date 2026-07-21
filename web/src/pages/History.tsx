import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { api } from '../api/client';
import { useUser } from '../store/useUser';

export default function History() {
  const { userId } = useUser();
  const nav = useNavigate();
  const q = useQuery({ queryKey: ['an', userId], queryFn: () => api.listAnalyses(userId) });

  return (
    <div className="space-y-4">
      <h1 className="text-lg font-semibold text-slate-100">分析历史</h1>
      {(q.data || []).length === 0 && <div className="text-sm text-slate-500 text-center py-8">暂无分析记录</div>}
      <div className="space-y-2">
        {(q.data || []).map((a) => (
          <div key={a.id} className="card flex items-center justify-between">
            <div>
              <div className="font-medium text-slate-100">
                {a.stock_name} <span className="text-xs text-slate-500">{a.stock_code}</span>
              </div>
              <div className="mt-1 text-xs text-slate-400">
                {a.type === 'fundamental' ? '基本面分析' : '情绪分析'} ｜ {new Date(a.created_at).toLocaleString('zh-CN')}
              </div>
            </div>
            {a.type === 'sentiment' ? (
              <button className="btn btn-ghost text-xs" onClick={() => nav(`/sentiment/${a.stock_code}`)}>
                查看
              </button>
            ) : (
              <span className="text-xs text-slate-500">已存</span>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
