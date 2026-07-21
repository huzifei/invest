// ============================================================================
// Mock 数据源：断网/接口失败时的兜底。K线由种子随机生成（确定性，可复现）；
// 财务样例库覆盖少量知名个股，便于演示完整 9 维度分析。
// ============================================================================
import type { Candle, Financials } from '../../types';

function mulberry32(seed: number) {
  return function () {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function seedFromCode(code: string): number {
  let s = 0;
  for (const ch of code) s = (s * 31 + ch.charCodeAt(0)) | 0;
  return s >>> 0;
}

/** 生成确定性日线（跳过周末），含一段横盘密集区以触发密集成交信号 */
export function generateCandles(code: string, days = 240): Candle[] {
  const rnd = mulberry32(seedFromCode(code));
  const out: Candle[] = [];
  let price = 30 + rnd() * 80;
  const start = new Date('2023-01-02');
  let i = 0;
  while (out.length < days) {
    const d = new Date(start);
    d.setDate(start.getDate() + i);
    i++;
    const dow = d.getDay();
    if (dow === 0 || dow === 6) continue;
    const t = out.length;
    // 前 1/3 温和上涨，中段横盘（密集区），后段放量上行
    let drift: number;
    if (t < days * 0.33) drift = 0.35;
    else if (t < days * 0.55) drift = (rnd() - 0.5) * 0.25; // 横盘
    else drift = 0.5;
    const volBase = t >= days * 0.55 ? 2.2 : 1;
    const open = price;
    const close = Math.max(3, price + drift + (rnd() - 0.5) * 1.6);
    const high = Math.max(open, close) + rnd() * 1.4;
    const low = Math.min(open, close) - rnd() * 1.4;
    out.push({
      date: d.toISOString().slice(0, 10),
      open: +open.toFixed(2),
      close: +close.toFixed(2),
      high: +high.toFixed(2),
      low: +low.toFixed(2),
      volume: Math.round((1e6 + rnd() * 5e6) * volBase)
    });
    price = close;
  }
  return out;
}

/** 样例财务库（标注为模拟数据，仅用于演示） */
export const SAMPLE_FINANCIALS: Record<string, Financials> = {
  '600519': {
    stockCode: '600519',
    stockName: '贵州茅台',
    asOf: '2024-12-31',
    source: '样例数据（模拟，非真实财报）',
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
    currentPrice: 1480,
    marketCap: 18500,
    peTTM: 21,
    pb: 7.9,
    valuationHistory: [
      { year: '2020', pe: 48 },
      { year: '2021', pe: 52 },
      { year: '2022', pe: 38 },
      { year: '2023', pe: 30 },
      { year: '2024', pe: 21 }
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
  },
  '300750': {
    stockCode: '300750',
    stockName: '宁德时代',
    asOf: '2024-12-31',
    source: '样例数据（模拟，非真实财报）',
    industry: '动力电池',
    revenue: [1304, 2103, 3286, 3620, 4010],
    revenueYears: ['2020', '2021', '2022', '2023', '2024'],
    netProfit: [55, 159, 307, 441, 510],
    operatingCashFlow: [100, 280, 400, 580, 620],
    freeCashFlow: [-50, 80, 150, 300, 350],
    capex: [130, 250, 300, 320, 340],
    dividends: [10, 20, 60, 90, 110],
    dividendYears: ['2020', '2021', '2022', '2023', '2024'],
    totalAssets: 7200,
    interestBearingDebt: 1800,
    equity: 2200,
    pretaxProfit: [70, 200, 380, 540, 620],
    investedCapital: 5400,
    currentPrice: 250,
    marketCap: 11000,
    peTTM: 22,
    pb: 5,
    valuationHistory: [
      { year: '2020', pe: 120 },
      { year: '2021', pe: 130 },
      { year: '2022', pe: 40 },
      { year: '2023', pe: 18 },
      { year: '2024', pe: 22 }
    ],
    industrySpace: 12000,
    marketShare: 37,
    controllerHoldingPct: 24,
    isControllerMajority: true,
    managerOutsideBusiness: '无',
    buyback: '2023-2024年多次回购，累计回购约0.8%',
    equityIncentive: '多期员工持股计划，考核营收与研发指标',
    moat: '规模+技术+客户绑定（与车企合资建厂），技术迭代快',
    pricingPower: '规模领先但价格随锂价波动，定价权中等',
    intangibles: '研发投入形成的专利壁垒与车企长协未完全体现',
    customerSwitchCost: '与车企深度绑定（合资/长协），转换成本较高',
    notes: '通过持续创新引领竞争力；行业格局几分天下，新进入者门槛高；下游需求高增长'
  },
  '002594': {
    stockCode: '002594',
    stockName: '比亚迪',
    asOf: '2024-12-31',
    source: '样例数据（模拟，非真实财报）',
    industry: '新能源汽车',
    revenue: [1566, 2161, 4241, 6023, 7700],
    revenueYears: ['2020', '2021', '2022', '2023', '2024'],
    netProfit: [42, 30, 166, 300, 400],
    operatingCashFlow: [120, 180, 460, 900, 1100],
    freeCashFlow: [20, -50, 200, 500, 700],
    capex: [200, 300, 500, 700, 800],
    dividends: [8, 10, 20, 35, 50],
    dividendYears: ['2020', '2021', '2022', '2023', '2024'],
    totalAssets: 7800,
    interestBearingDebt: 2200,
    equity: 1900,
    pretaxProfit: [60, 45, 220, 380, 500],
    investedCapital: 6000,
    currentPrice: 260,
    marketCap: 7600,
    peTTM: 19,
    pb: 4,
    valuationHistory: [
      { year: '2020', pe: 100 },
      { year: '2021', pe: 220 },
      { year: '2022', pe: 45 },
      { year: '2023', pe: 22 },
      { year: '2024', pe: 19 }
    ],
    industrySpace: 30000,
    marketShare: 15,
    controllerHoldingPct: 28,
    isControllerMajority: true,
    managerOutsideBusiness: '无',
    buyback: '近3年无大股东减持',
    equityIncentive: '2022年股权激励，考核整车销量与利润率',
    moat: '垂直整合（电池+芯片+整车）+ 规模成本优势',
    pricingPower: '以低成本低价格推动高增长，定价权来自效率',
    intangibles: '整车平台化能力与供应链垂直整合未完全体现',
    customerSwitchCost: '品牌与渠道积累，转换成本中等',
    notes: '通过生产低成本、销售低价格推动营收高增长；同时持续创新；行业格局未定'
  }
};

export function getSampleFinancials(code: string): Financials | null {
  return SAMPLE_FINANCIALS[code] ?? null;
}
