import { useQuery } from '@tanstack/react-query';
import { api } from '../api/client';
import { useUser } from '../store/useUser';

export default function Settings() {
  const { userId, setUserId } = useUser();
  const health = useQuery({ queryKey: ['health'], queryFn: () => api.health() });

  return (
    <div className="space-y-4">
      <h1 className="text-lg font-semibold text-slate-100">我的 / 设置</h1>

      <div className="card space-y-1 text-sm">
        <div className="text-slate-400">当前用户 ID</div>
        <div className="text-slate-100">{userId}</div>
        <button
          className="btn btn-ghost text-xs mt-1"
          onClick={() => {
            const v = prompt('设置用户 ID（用于本地/云端数据隔离）', userId);
            if (v) setUserId(v.trim());
          }}
        >
          修改用户 ID
        </button>
      </div>

      <div className="card space-y-2 text-sm">
        <div className="text-slate-400">运行状态</div>
        <Row label="同步后端" value={health.data?.sync === 'supabase' ? 'Supabase（云端）' : '本地 JSON（默认）'} />
        <Row label="IMA 资料库" value={health.data?.ima ? '已配置（可真实上传）' : '未配置（降级，保留本地草稿）'} />
      </div>

      <div className="card text-xs text-slate-400 leading-relaxed space-y-2">
        <div className="text-slate-300 font-medium">切换到云端同步（Supabase）</div>
        <p>在后端设置环境变量后重启：</p>
        <pre className="bg-slate-900/70 rounded p-2 overflow-x-auto text-slate-300">SYNC_BACKEND=supabase
SUPABASE_URL=https://xxxx.supabase.co
SUPABASE_ANON_KEY=eyJ...</pre>
        <p>并据 README 在 Supabase 建表（users / watchlists / analyses / reminders / price_snapshots）。</p>
      </div>

      <div className="card text-xs text-slate-400 leading-relaxed space-y-2">
        <div className="text-slate-300 font-medium">对接真实 IMA 资料库</div>
        <p>设置环境变量后，分析页「上传到 IMA 资料库」将真实写入：</p>
        <pre className="bg-slate-900/70 rounded p-2 overflow-x-auto text-slate-300">IMA_API_BASE=https://your-ima-api
IMA_TOKEN=your-token</pre>
      </div>

      <div className="card text-xs text-slate-400 leading-relaxed">
        行情数据源默认尝试东方财富公开接口，断网/受限时自动回退到内置样例（可在后端设置 DATA_SOURCE=mock 强制样例）。
      </div>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between">
      <span className="text-slate-400">{label}</span>
      <span className="text-slate-100">{value}</span>
    </div>
  );
}
