import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '../api/client';
import { useUser } from '../store/useUser';

export default function Reminders() {
  const { userId } = useUser();
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ['rm', userId], queryFn: () => api.listReminders(userId) });

  const ack = useMutation({
    mutationFn: ({ id, status }: { id: string; status: 'done' | 'dismissed' }) => api.ackReminder(id, status),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['rm', userId] })
  });

  const upload = useMutation({
    mutationFn: (recordId: string) => api.uploadIma(recordId, userId),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['rm', userId] })
  });

  const list = q.data || [];
  const pending = list.filter((r) => r.status === 'pending');
  const done = list.filter((r) => r.status !== 'pending');

  const typeColor: Record<string, string> = {
    ima_upload: 'text-sky-300',
    buy: 'text-red-300',
    sell: 'text-green-300'
  };

  const Row = ({ id, type, title, body, status, recordId }: { id: string; type: string; title: string; body: string; status: string; recordId?: string }) => (
    <div className={`card ${status === 'pending' ? 'border-slate-600' : 'opacity-60'}`}>
      <div className="flex items-center justify-between">
        <span className={`text-xs font-semibold ${typeColor[type] || 'text-slate-300'}`}>
          {type === 'ima_upload' ? '📚 IMA上传' : type === 'buy' ? '📈 买入建议' : '📉 卖出建议'}
        </span>
        <span className="text-[10px] text-slate-500">{status === 'pending' ? '待处理' : status === 'done' ? '已完成' : '已忽略'}</span>
      </div>
      <div className="mt-1 text-sm text-slate-100">{title}</div>
      <div className="mt-1 text-xs text-slate-400 leading-relaxed">{body}</div>
      {status === 'pending' && (
        <div className="mt-2 flex gap-2">
          {type === 'ima_upload' && recordId && (
            <button className="btn btn-primary text-xs" disabled={upload.isPending} onClick={() => upload.mutate(recordId)}>
              上传IMA
            </button>
          )}
          <button className="btn btn-ghost text-xs" onClick={() => ack.mutate({ id, status: 'done' })}>
            标记完成
          </button>
          <button className="btn btn-ghost text-xs" onClick={() => ack.mutate({ id, status: 'dismissed' })}>
            忽略
          </button>
        </div>
      )}
    </div>
  );

  return (
    <div className="space-y-4">
      <h1 className="text-lg font-semibold text-slate-100">提醒中心</h1>
      {list.length === 0 && <div className="text-sm text-slate-500 text-center py-8">暂无提醒。完成分析或加入自选后，系统会主动提醒。</div>}
      {pending.length > 0 && (
        <div className="space-y-2">
          <div className="text-xs text-slate-400">待处理（{pending.length}）</div>
          {pending.map((r) => (
            <Row key={r.id} id={r.id} type={r.type} title={r.title} body={r.body} status={r.status} recordId={(r.payload as any)?.record_id} />
          ))}
        </div>
      )}
      {done.length > 0 && (
        <div className="space-y-2">
          <div className="text-xs text-slate-400">已处理</div>
          {done.map((r) => (
            <Row key={r.id} id={r.id} type={r.type} title={r.title} body={r.body} status={r.status} recordId={(r.payload as any)?.record_id} />
          ))}
        </div>
      )}
    </div>
  );
}
