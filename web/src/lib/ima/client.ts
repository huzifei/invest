// ============================================================================
// IMA 资料库上传适配器
// 真实对接：设置 IMA_API_BASE 与 IMA_TOKEN 后，将分析报告作为笔记/知识库条目上传。
// 凭证缺失：返回 pending（待上传）并给出配置提示，本地草稿已由分析记录持久化，不丢失。
// ============================================================================

export interface ImaPayload {
  title: string;
  content: string; // Markdown
  tags?: string[];
}

export interface ImaResult {
  status: 'uploaded' | 'pending';
  message: string;
  url?: string;
}

export function isImaConfigured(): boolean {
  return Boolean(process.env.IMA_API_BASE && process.env.IMA_TOKEN);
}

/**
 * 上传到 IMA 资料库。无凭证时优雅降级，不抛异常。
 */
export async function uploadToIMA(payload: ImaPayload): Promise<ImaResult> {
  if (!isImaConfigured()) {
    return {
      status: 'pending',
      message: '未配置 IMA 凭证（IMA_API_BASE / IMA_TOKEN），已生成本地草稿。请在设置中配置后重新上传。'
    };
  }
  try {
    const base = process.env.IMA_API_BASE as string;
    const token = process.env.IMA_TOKEN as string;
    const res = await fetch(`${base.replace(/\/$/, '')}/knowledge/notes`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ title: payload.title, content: payload.content, tags: payload.tags ?? ['投研'] }),
      signal: AbortSignal.timeout(10000)
    });
    if (!res.ok) throw new Error(`IMA http ${res.status}`);
    const json = (await res.json()) as any;
    return { status: 'uploaded', message: '已上传至 IMA 资料库', url: json?.url };
  } catch (e) {
    return { status: 'pending', message: `上传失败（${(e as Error).message}），已保留本地草稿，可稍后重试。` };
  }
}
