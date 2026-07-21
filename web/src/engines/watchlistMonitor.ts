// ============================================================================
// 自选股监控引擎
// 给定最新价 + 最近一次情绪分析结论 -> 生成买卖提醒建议（纯函数）
// 由后端 watchlistPoller 定时调用，命中则写入 reminders。
// ============================================================================
import type { SentimentReport, WatchlistItem, ReminderType } from '../types';

export interface AlertSuggestion {
  type: ReminderType; // 'buy' | 'sell'
  title: string;
  body: string;
  payload: Record<string, unknown>;
}

/**
 * 评估是否需要触发提醒。返回 null 表示当前无需提醒。
 * 触发逻辑遵循情绪分析框架：以多周期共振与盈亏比为准，止损第一。
 */
export function evaluateAlert(
  item: WatchlistItem,
  latestPrice: number,
  sentiment: SentimentReport | null
): AlertSuggestion | null {
  if (!item.alert_config.enabled) return null;
  if (!sentiment) return null; // 需先完成一次情绪分析作为基准

  const { tradePlan, ma, alignment } = sentiment;
  const reasons: string[] = [];

  // 1) 止损优先：价格跌破止损位 -> 卖出提醒
  if (tradePlan.stopLoss && latestPrice <= tradePlan.stopLoss) {
    reasons.push(`最新价 ${latestPrice.toFixed(2)} 已跌破止损位 ${tradePlan.stopLoss.toFixed(2)}，按"止损第一"触发卖出提醒。`);
    return make('sell', item, latestPrice, sentiment, reasons);
  }

  // 2) 顺势/回踩买点：多头排列且均线预演上行，价格回踩上行 MA60 附近
  if (item.alert_config.useSentiment !== false) {
    if (tradePlan.action === 'buy') {
      reasons.push('情绪分析给出买点：多头排列且抵扣价预演集体上行，回踩上行均线为加仓区。');
      if (tradePlan.riskReward !== undefined) {
        reasons.push(`盈亏比约 ${tradePlan.riskReward}（目标空间/止损），满足≥3 才具备吸引力。`);
      }
      return make('buy', item, latestPrice, sentiment, reasons);
    }
    if (tradePlan.action === 'sell') {
      reasons.push('情绪分析转空：空头排列或抵扣价预演集体下行，建议减仓/避险。');
      return make('sell', item, latestPrice, sentiment, reasons);
    }
  }

  // 3) 简易均线触发：上行趋势中回踩 MA60 不破 -> 买；下行趋势反弹至 MA60 附近 -> 卖
  if (alignment === 'bullish' && ma.ma60 > 0) {
    const distToMa60 = (latestPrice - ma.ma60) / ma.ma60;
    if (distToMa60 < 0.03 && distToMa60 > -0.03) {
      reasons.push(`上行趋势中价格回踩 MA60（${ma.ma60.toFixed(2)}）附近，未使均线拐头，构成关注买点。`);
      return make('buy', item, latestPrice, sentiment, reasons);
    }
  }

  return null;
}

function make(
  type: ReminderType,
  item: WatchlistItem,
  latestPrice: number,
  sentiment: SentimentReport,
  reasons: string[]
): AlertSuggestion {
  const title = `${item.stock_name}(${item.stock_code}) ${type === 'buy' ? '买入建议' : '卖出/减仓建议'}`;
  const body = [
    `最新价：${latestPrice.toFixed(2)}`,
    `趋势：${sentiment.trend === 'up' ? '上行' : sentiment.trend === 'down' ? '下行' : '横盘'}，排列：${alignmentZh(sentiment.alignment)}，强度：${sentiment.trendStrength}/100`,
    ...reasons
  ].join('；');
  return {
    type,
    title,
    body,
    payload: {
      stock_code: item.stock_code,
      stock_name: item.stock_name,
      latest_price: latestPrice,
      sentiment_asOf: sentiment.asOf,
      trend: sentiment.trend,
      alignment: sentiment.alignment,
      trade_action: sentiment.tradePlan.action
    }
  };
}

function alignmentZh(a: string): string {
  return a === 'bullish' ? '多头' : a === 'bearish' ? '空头' : '未明';
}
