// 将分析引擎输出渲染为 Markdown（IMA 上传内容与报告展示共用）
import type { FundamentalReport, SentimentReport, StatementKind } from '../../web/src/types';

const KIND_BADGE: Record<StatementKind, string> = { fact: '事实', analysis: '分析', advice: '建议' };

export function fundamentalToMarkdown(r: FundamentalReport): { title: string; content: string } {
  const lines: string[] = [];
  lines.push(`# ${r.stockName}(${r.stockCode}) 基本面分析报告`);
  lines.push(`> 数据日期：${r.asOf} ｜ 生成：${r.generatedAt}`);
  lines.push('');
  for (const s of r.sections) {
    lines.push(`## ${s.title}`);
    for (const f of s.findings) {
      if (f.missing) {
        lines.push(`- ⚠️ **${f.label}**：_${f.text}_`);
      } else {
        lines.push(`- **[${KIND_BADGE[f.kind]}] ${f.label}**：${f.text}${f.source ? `（来源：${f.source}）` : ''}`);
      }
    }
    lines.push('');
  }
  lines.push(`## 周期判断`);
  lines.push(`- 阶段：**${r.cycle.stage}** — ${r.cycle.reasoning}`);
  lines.push('');
  lines.push(`## 投资建议`);
  lines.push(`- 评级：**${r.recommendation.rating}**`);
  lines.push(`- 摘要：${r.recommendation.summary}`);
  lines.push(`- 关注条件：`);
  for (const c of r.recommendation.conditions) lines.push(`  - ${c}`);
  lines.push('');
  lines.push(`## 关键指标`);
  lines.push(`| 指标 | 数值 |`);
  lines.push(`| --- | --- |`);
  lines.push(`| 近5年分红率 | ${pct(r.computed.dividendPayoutRatio)} |`);
  lines.push(`| 有息负债率 | ${pct(r.computed.interestBearingDebtRatio)} |`);
  lines.push(`| ROIC | ${pct(r.computed.roic)} |`);
  lines.push(`| 行业份额 | ${pct(r.computed.industryShare)} |`);
  return { title: `${r.stockName}(${r.stockCode}) 基本面分析`, content: lines.join('\n') };
}

export function sentimentToMarkdown(r: SentimentReport): { title: string; content: string } {
  const lines: string[] = [];
  lines.push(`# ${r.stockCode} 市场情绪（K线）分析报告`);
  lines.push(`> 截至：${r.asOf} ｜ 生成：${r.generatedAt}`);
  lines.push('');
  lines.push(`## 趋势概览`);
  lines.push(`- 趋势：${r.trend === 'up' ? '上行' : r.trend === 'down' ? '下行' : '横盘'}｜排列：${alignmentZh(r.alignment)}｜强度：${r.trendStrength}/100`);
  lines.push(`- 均线：MA20=${r.ma.ma20.toFixed(2)} MA60=${r.ma.ma60.toFixed(2)} MA120=${r.ma.ma120.toFixed(2)} EMA20=${r.ma.ema20.toFixed(2)} 收盘=${r.ma.lastClose.toFixed(2)}`);
  lines.push(`- 乖离率：DIFF20=${r.bias.diff20.toFixed(1)}% DIFF60=${r.bias.diff60.toFixed(1)}% DIFF120=${r.bias.diff120.toFixed(1)}%`);
  lines.push('');
  lines.push(`## 抵扣价预演`);
  for (const d of r.deductions) lines.push(`- MA${d.period}：当前${zh(d.currentDirection)} → 未来${zh(d.futureDirection)}。${d.note}`);
  lines.push('');
  lines.push(`## 预警信号`);
  if (r.signals.length) for (const s of r.signals) lines.push(`- **[${s.strength}] ${s.type}**：${s.text}`);
  else lines.push(`- 暂未触发大量/缺口/密集/乖离等预警信号`);
  lines.push('');
  lines.push(`## 交易计划`);
  lines.push(`- 动作：**${actionZh(r.tradePlan.action)}**`);
  if (r.tradePlan.stopLoss) lines.push(`- 止损：${r.tradePlan.stopLoss}`);
  if (r.tradePlan.target) lines.push(`- 目标：${r.tradePlan.target}`);
  if (r.tradePlan.riskReward) lines.push(`- 盈亏比：${r.tradePlan.riskReward}`);
  lines.push(`- 触发条件：`);
  for (const t of r.tradePlan.triggers) lines.push(`  - ${t}`);
  lines.push('');
  lines.push(`## 预演`);
  lines.push(r.narrative);
  return { title: `${r.stockCode} 市场情绪分析`, content: lines.join('\n') };
}

function pct(x?: number): string {
  if (x === undefined || !Number.isFinite(x)) return '—';
  return `${(x * 100).toFixed(1)}%`;
}
function zh(t: string): string {
  return t === 'up' ? '上行' : t === 'down' ? '下行' : '走平';
}
function alignmentZh(a: string): string {
  return a === 'bullish' ? '多头' : a === 'bearish' ? '空头' : '未明';
}
function actionZh(a: string): string {
  return a === 'buy' ? '买入' : a === 'sell' ? '卖出/减仓' : '观望';
}
