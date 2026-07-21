// 引擎自检：构造样例数据，运行两个引擎并断言关键输出。运行：npm run test:engines
import { analyzeFundamental } from './fundamental';
import { analyzeSentiment } from './sentiment';
import type { Candle, Financials } from '../types';

function assert(cond: boolean, msg: string) {
  if (!cond) {
    console.error('❌ FAIL:', msg);
    process.exit(1);
  }
  console.log('✅', msg);
}

// ---- 基本面样例 ----
const fin: Financials = {
  stockCode: '600519',
  stockName: '贵州茅台',
  asOf: '2024-12-31',
  source: '样例数据（模拟）',
  industry: '白酒',
  revenue: [1095, 1241, 1477, 1644, 1741],
  revenueYears: ['2020', '2021', '2022', '2023', '2024'],
  netProfit: [467, 525, 627, 747, 862],
  operatingCashFlow: [516, 640, 757, 966, 1024],
  freeCashFlow: [450, 580, 690, 880, 940],
  capex: [20, 22, 25, 30, 35],
  dividends: [213, 240, 276, 388, 450],
  dividendYears: ['2020', '2021', '2022', '2023', '2024'],
  totalAssets: 2989,
  interestBearingDebt: 0,
  equity: 2330,
  pretaxProfit: [746, 843, 1015, 1208, 1390],
  investedCapital: 2400,
  currentPrice: 1500,
  marketCap: 18840,
  peTTM: 22,
  pb: 8.1,
  valuationHistory: [
    { year: '2020', pe: 48 },
    { year: '2021', pe: 52 },
    { year: '2022', pe: 38 },
    { year: '2023', pe: 30 },
    { year: '2024', pe: 22 }
  ],
  industrySpace: 7500,
  marketShare: 18,
  controllerHoldingPct: 54,
  isControllerMajority: true,
  managerOutsideBusiness: '无',
  buyback: '近3年无减持，2024年大股东增持约0.02%',
  equityIncentive: '2022年限制性股票激励，考核净利润年化增长≥15%',
  moat: '品牌壁垒+稀缺产能（地理标志+产能瓶颈），别人难以复制',
  pricingPower: '具备强定价权，提价不显著影响销量',
  intangibles: '品牌心智价值未完全体现在财报，老酒储藏资产被低估',
  customerSwitchCost: '社交属性强，宴请/礼赠场景转换成本极高',
  notes: '低成本高毛利；创新不足但品牌护城河深；客户为社交需求的人性选择，需求长久'
};

const fr = analyzeFundamental(fin);
assert(fr.sections.length === 9, '基本面报告包含 9 个维度');
assert(fr.computed.dividendPayoutRatio !== undefined && fr.computed.dividendPayoutRatio! > 0.4, '分红率计算合理(>40%)');
assert(fr.computed.roic !== undefined && fr.computed.roic! > 0.4, 'ROIC 计算合理(>40%)');
assert(fr.computed.interestBearingDebtRatio === 0, '有息负债率为0');
assert(['强烈关注', '买入', '持有', '谨慎', '回避'].includes(fr.recommendation.rating), '投资建议评级有效');
assert(fr.sections.every((s) => s.findings.every((f) => f.kind === 'fact' || f.kind === 'analysis' || f.kind === 'advice')), '结论均带事实/分析/建议标记');
console.log('   评级:', fr.recommendation.rating, '| 周期:', fr.cycle.stage);

// ---- 情绪样例：构造一段先跌后涨、含密集成交区的日线 ----
function gen(trend: 'up' | 'down' | 'range', n = 160): Candle[] {
  const out: Candle[] = [];
  let price = 100;
  const start = new Date('2024-01-02');
  for (let i = 0; i < n; i++) {
    const d = new Date(start);
    d.setDate(start.getDate() + i);
    if (d.getDay() === 0 || d.getDay() === 6) continue;
    let drift = 0;
    if (trend === 'up') drift = 0.4;
    else if (trend === 'down') drift = -0.4;
    else drift = Math.sin(i / 8) * 0.3;
    const open = price;
    const close = Math.max(5, price + drift + (Math.random() - 0.5) * 1.5);
    const high = Math.max(open, close) + Math.random() * 1.2;
    const low = Math.min(open, close) - Math.random() * 1.2;
    out.push({ date: d.toISOString().slice(0, 10), open: +open.toFixed(2), close: +close.toFixed(2), high: +high.toFixed(2), low: +low.toFixed(2), volume: Math.round(1e6 + Math.random() * 5e6) });
    price = close;
  }
  return out;
}

const candles = gen('up', 220);
const sr = analyzeSentiment(candles, '600519');
assert(sr.ma.ma120 > 0, 'MA120 已计算(数据≥120)');
assert(sr.deductions.length === 3, '抵扣价预演含 20/60/120 三条');
assert(['up', 'down', 'sideways'].includes(sr.trend), '趋势有效');
assert(sr.tradePlan.action === 'buy' || sr.tradePlan.action === 'wait' || sr.tradePlan.action === 'sell', '交易计划有效');
console.log('   趋势:', sr.trend, '| 排列:', sr.alignment, '| 强度:', sr.trendStrength, '| 信号:', sr.signals.map((s) => s.type).join(','));

console.log('\n🎉 引擎自检全部通过');
