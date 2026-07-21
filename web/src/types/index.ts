// ============================================================================
// 共享类型定义：行情、财务、分析引擎输入输出、同步数据模型
// 前端(web) 与 后端(server) 共用本文件，确保单一事实源。
// ============================================================================

/** K线（日线）一根 */
export interface Candle {
  date: string; // YYYY-MM-DD
  open: number;
  close: number;
  high: number;
  low: number;
  volume: number; // 成交量（股）
}

// ---------------------------------------------------------------------------
// 基本面输入：标准化财务对象（来源数据不足时字段为 undefined，引擎会标记缺失）
// ---------------------------------------------------------------------------
export interface Financials {
  stockCode: string;
  stockName: string;
  asOf: string; // 数据日期 YYYY-MM-DD
  source: string; // 数据来源描述

  industry?: string;

  // 成长性
  revenue?: number[]; // 近 N 年营收（亿元）
  revenueYears?: string[];
  netProfit?: number[]; // 净利润（亿元）

  // 现金流
  operatingCashFlow?: number[]; // 经营现金流（亿元）
  freeCashFlow?: number[]; // 自由现金流（亿元）
  capex?: number[]; // 资本开支（亿元）

  // 分红（近5年）
  dividends?: number[]; // 年度分红（亿元）
  dividendYears?: string[];

  // 资产负债
  totalAssets?: number; // 总资产（亿元）
  interestBearingDebt?: number; // 有息负债（亿元）
  equity?: number; // 净资产（亿元）

  // 盈利能力
  pretaxProfit?: number[]; // 税前利润（亿元）近3年
  investedCapital?: number; // 投入资本（亿元）
  roic?: number; // 投入资本税前回报率（若已算好）

  // 估值
  currentPrice?: number;
  marketCap?: number; // 总市值（亿元）
  peTTM?: number;
  pb?: number;
  valuationHistory?: { year: string; pe: number; pb?: number }[]; // 近5年估值

  // 行业
  industrySpace?: number; // 行业空间（亿元）
  marketShare?: number; // 公司份额（%）

  // 管理层
  controllerHoldingPct?: number; // 大股东占比（%）
  isControllerMajority?: boolean; // 是否为控股股东/实控人
  managerOutsideBusiness?: string; // 管理人在外经营的其他公司
  buyback?: string; // 近3年回购/增持/减持描述
  equityIncentive?: string; // 股权激励及条件

  // 护城河 / 竞争
  moat?: string; // 护城河文字描述
  pricingPower?: string; // 定价权描述
  intangibles?: string; // 未体现在市值的隐形资产
  customerSwitchCost?: string; // 客户转换成本

  // 自由文本：补充定性信息（竞品、风险、生意模式等）
  notes?: string;
}

// ---------------------------------------------------------------------------
// 基本面输出
// ---------------------------------------------------------------------------
export type StatementKind = 'fact' | 'analysis' | 'advice';

export interface Finding {
  label: string;
  kind: StatementKind;
  text: string;
  source?: string;
  asOf?: string;
  missing?: boolean; // 数据缺失，无法给出结论
}

export interface FundamentalSection {
  key: string;
  title: string;
  findings: Finding[];
}

export type CycleStage = '导入期' | '成长期' | '成熟期' | '衰退期';
export type Rating = '强烈关注' | '买入' | '持有' | '谨慎' | '回避';

export interface FundamentalReport {
  stockCode: string;
  stockName: string;
  asOf: string;
  generatedAt: string;
  sections: FundamentalSection[];
  cycle: { stage: CycleStage; reasoning: string };
  recommendation: { rating: Rating; summary: string; conditions: string[] };
  computed: {
    dividendPayoutRatio?: number; // 近5年分红合计/净利润合计
    interestBearingDebtRatio?: number; // 有息负债/总资产
    roic?: number; // 投入资本税前回报率
    industryShare?: number; // 公司份额(%)
    freeCashFlowQuality?: string; // 盈利质量描述
  };
}

// ---------------------------------------------------------------------------
// 情绪（K线）输出
// ---------------------------------------------------------------------------
export type Trend = 'up' | 'down' | 'sideways';
export type Alignment = 'bullish' | 'bearish' | 'none';
export type SignalType =
  | '大量'
  | '缺口'
  | '密集'
  | '乖离'
  | '2B'
  | '假突破'
  | '破底翻'
  | '回撤'
  | '多头排列'
  | '空头排列';

export type Direction = 'up' | 'down' | 'flat';

export interface DeductionForecast {
  period: 20 | 60 | 120;
  currentDirection: Direction;
  futureDirection: Direction;
  note: string;
}

export interface Signal {
  type: SignalType;
  strength: 'low' | 'medium' | 'high';
  text: string;
}

export interface SentimentReport {
  stockCode: string;
  asOf: string;
  generatedAt: string;
  trend: Trend;
  trendStrength: number; // 0-100
  ma: { ma20: number; ma60: number; ma120: number; ema20: number; lastClose: number };
  bias: { diff20: number; diff60: number; diff120: number }; // 乖离率(%)
  alignment: Alignment;
  deductions: DeductionForecast[];
  signals: Signal[];
  tradePlan: {
    action: 'buy' | 'sell' | 'wait';
    triggers: string[];
    stopLoss?: number;
    target?: number;
    riskReward?: number; // 盈亏比
  };
  narrative: string; // 预演文字
}

// ---------------------------------------------------------------------------
// 同步数据模型（local JSON / Supabase 共用）
// ---------------------------------------------------------------------------
export interface WatchlistItem {
  user_id: string;
  stock_code: string;
  stock_name: string;
  added_at: string;
  alert_config: {
    enabled: boolean;
    useSentiment: boolean;
    note?: string;
  };
}

export interface AnalysisRecord {
  id: string;
  user_id: string;
  stock_code: string;
  stock_name: string;
  type: 'fundamental' | 'sentiment';
  result: FundamentalReport | SentimentReport;
  created_at: string;
}

export interface PriceSnapshot {
  stock_code: string;
  price: number;
  ts: string;
}

export type ReminderType = 'ima_upload' | 'buy' | 'sell';
export type ReminderStatus = 'pending' | 'done' | 'dismissed';

export interface Reminder {
  id: string;
  user_id: string;
  type: ReminderType;
  ref_id?: string;
  status: ReminderStatus;
  title: string;
  body: string;
  payload: Record<string, unknown>;
  created_at: string;
  updated_at: string;
}

export interface User {
  id: string;
  name?: string;
  created_at: string;
}
