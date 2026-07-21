// ============================================================================
// 基本面分析引擎
// 输入标准化财务对象 -> 输出 9 维度结构化报告（事实/分析/建议严格区分）
// ============================================================================
import type { Financials, FundamentalReport, FundamentalSection, Finding, CycleStage, Rating } from '../types';
import {
  sum,
  avg,
  cagr,
  dividendPayoutRatio,
  interestBearingDebtRatio,
  roic,
  fcfQuality,
  pct,
  num
} from './ratios';

const f = (label: string, kind: Finding['kind'], text: string, extra?: Partial<Finding>): Finding => ({
  label,
  kind,
  text,
  ...extra
});

function missingFinding(label: string, what: string): Finding {
  return f(label, 'analysis', `数据不足：缺少「${what}」，暂无法得出可靠结论，建议补充后复核。`, { missing: true });
}

export function analyzeFundamental(input: Financials): FundamentalReport {
  const asOf = input.asOf;
  const source = input.source;

  // ---- 预计算指标 ----
  const revCagr = cagr(input.revenue);
  const profitCagr = cagr(input.netProfit);
  const payout = dividendPayoutRatio(input.dividends, input.netProfit);
  const debtRatio = interestBearingDebtRatio(input.interestBearingDebt, input.totalAssets);
  const roicVal = input.roic ?? roic(input.pretaxProfit, input.investedCapital);
  const fcfQ = fcfQuality(input.freeCashFlow, input.operatingCashFlow);

  const sections: FundamentalSection[] = [];

  // 1. 持续竞争力 ------------------------------------------------------------
  {
    const findings: Finding[] = [];
    const lowCost = input.notes?.includes('低成本') || input.notes?.includes('低价格');
    const innovate = input.notes?.includes('创新') || input.notes?.includes('研发');
    const monopoly = !!input.moat;
    findings.push(
      f(
        '低成本扩张',
        'analysis',
        lowCost
          ? '公司呈现以低成本/低价格驱动营收高增长的路径，属攻守兼备的性价比赛道。'
          : '当前资料未体现明显的低成本低价格扩张特征，需结合毛利率与同业对比判断。'
      )
    );
    findings.push(
      f(
        '创新引领',
        'analysis',
        innovate
          ? '公司通过持续创新建立竞争力，关注其生态/软件壁垒是否巩固用户黏性。'
          : '暂未见以持续创新为核心的竞争描述，需核实研发投入与产品迭代节奏。'
      )
    );
    findings.push(
      f(
        '特殊资源/垄断',
        input.moat ? 'fact' : 'analysis',
        input.moat ?? '未识别出品牌/秘方/稀缺资源类垄断属性，护城河可能来自规模或效率。',
        input.moat ? { source, asOf } : undefined
      )
    );
    sections.push({ key: 'moat_sustain', title: '1. 持续竞争力', findings });
  }

  // 2. 行业 ----------------------------------------------------------------
  {
    const findings: Finding[] = [];
    if (input.industry && input.industrySpace) {
      findings.push(
        f('行业空间', 'fact', `公司所属「${input.industry}」，行业空间约 ${input.industrySpace} 亿元。`, { source, asOf })
      );
    } else {
      findings.push(missingFinding('行业空间', '行业名称与行业空间'));
    }
    if (input.marketShare !== undefined) {
      findings.push(
        f('竞争格局', 'analysis', `公司市占率约 ${pct(input.marketShare, 1)}，需结合 CR3/CR5 判断是否已形成稳定几分天下格局及新进入者壁垒。`, { source, asOf })
      );
    } else {
      findings.push(missingFinding('竞争格局', '公司市场份额'));
    }
    const g = revCagr;
    findings.push(
      f(
        '下游需求',
        'analysis',
        g !== undefined
          ? `以营收 CAGR ${pct(g)} 近似反映下游需求景气，需区分量价贡献。`
          : '缺少历史营收序列，无法量化下游需求增长率。'
      )
    );
    sections.push({ key: 'industry', title: '2. 行业', findings });
  }

  // 3. 生意模式 ------------------------------------------------------------
  {
    const findings: Finding[] = [];
    findings.push(
      f(
        '赚钱方式',
        'analysis',
        input.notes?.includes('模式') || input.industry
          ? `公司处于${input.industry ?? '所属'}行业，需明确是通过产品价差、订阅/服务费还是平台抽成获利。`
          : '缺少生意模式定性描述，建议补充盈利链条说明。'
      )
    );
    if (input.operatingCashFlow && input.freeCashFlow) {
      findings.push(
        f('现金流质量', 'fact', `经营现金流近${input.operatingCashFlow.length}年合计 ${sum(input.operatingCashFlow)?.toFixed(1)} 亿，自由现金流合计 ${sum(input.freeCashFlow)?.toFixed(1)} 亿。${fcfQ ?? ''}`, {
          source,
          asOf
        })
      );
    } else {
      findings.push(missingFinding('现金流质量', '经营现金流与自由现金流'));
    }
    if (payout !== undefined) {
      findings.push(
        f('分红', 'fact', `近5年分红占净利润约 ${pct(payout)}（分红合计 ${sum(input.dividends)?.toFixed(1)} 亿 / 净利润合计 ${sum(input.netProfit)?.toFixed(1)} 亿）。`, { source, asOf })
      );
    } else {
      findings.push(missingFinding('分红', '近5年分红与净利润'));
    }
    findings.push(
      f('持续性', 'analysis', revCagr !== undefined && Math.abs(revCagr) < 0.3 ? '营收波动相对平缓，生意变化速度可控。' : '营收波动较大或数据不足，生意持续性需进一步跟踪。')
    );
    sections.push({ key: 'business_model', title: '3. 生意模式', findings });
  }

  // 4. 公司（买方/卖方视角） -----------------------------------------------
  {
    const findings: Finding[] = [];
    findings.push(
      f('买方视角', 'analysis', input.notes?.includes('客户') || input.notes?.includes('买方') ? input.notes : '需补充：客户购买该产品用于何种场景、最重视哪些指标（性能/成本/可靠/生态）。')
    );
    findings.push(
      f('卖方视角', 'analysis', input.moat ? `公司护城河（${input.moat}）正对应买方最重视的卖点，是保持优势的核心。` : '需补充：公司产品是否满足买方最重视指标、下一步迭代思路。')
    );
    sections.push({ key: 'company', title: '4. 公司', findings });
  }

  // 5. 竞争力（定价权/重置难度） -------------------------------------------
  {
    const findings: Finding[] = [];
    findings.push(
      f('定价权', 'analysis', input.pricingPower ?? (input.moat ? '拥有护城河通常伴随一定定价权，需以提价不丢份额验证。' : '未见明显定价权证据，价格可能随成本/竞争被动波动。'))
    );
    findings.push(
      f('重置难度', 'analysis', input.moat ? '具备品牌/资源/专利壁垒，巨额资本亦难以轻易复制。' : '若仅依赖资本与规模，重置门槛相对可控。')
    );
    findings.push(
      f(
        '低成本高增长',
        'analysis',
        cagr(input.netProfit) !== undefined && (cagr(input.netProfit) as number) > 0.15
          ? '利润高增，需区分是低成本扩张还是产品溢价带来的高质量增长。'
          : '未见高速增长特征。'
      )
    );
    findings.push(
      f('隐形资产', 'analysis', input.intangibles ?? '未识别未体现在市值的隐形资产（品牌心智、土地/牌照等低估资产）。')
    );
    sections.push({ key: 'competitiveness', title: '5. 竞争力', findings });
  }

  // 6. 风险 ----------------------------------------------------------------
  {
    const findings: Finding[] = [];
    findings.push(
      f('需求与替代品', 'analysis', input.notes?.includes('风险') || input.notes?.includes('替代') ? input.notes : '需补充：产品满足的需求、市场同类产品、客户选择的真实动因是否类似可口可乐/喜诗的人性选择。')
    );
    findings.push(
      f('转换成本', 'analysis', input.customerSwitchCost ?? '未评估客户更换产品的转换成本，高转换成本意味着需求更长久。')
    );
    sections.push({ key: 'risk', title: '6. 风险', findings });
  }

  // 7. 管理人 --------------------------------------------------------------
  {
    const findings: Finding[] = [];
    if (input.controllerHoldingPct !== undefined) {
      findings.push(f('大股东占比', 'fact', `大股东/实控人持股约 ${pct(input.controllerHoldingPct, 1)}。`, { source, asOf }));
    } else {
      findings.push(missingFinding('大股东占比', '大股东持股比例'));
    }
    findings.push(
      f('管理人专注度', 'analysis', input.isControllerMajority ? '实控人深度绑定公司，利益一致性高。' : input.managerOutsideBusiness ? `管理人在外另有经营：${input.managerOutsideBusiness}，需关注精力与利益冲突。` : '需补充管理人是否将本公司视为唯一利益。')
    );
    findings.push(
      f('增减持', 'fact', input.buyback ?? '缺少近3年回购/增持/减持记录。', { source, asOf })
    );
    findings.push(
      f('股权激励', 'analysis', input.equityIncentive ?? '未提供股权激励方案及业绩考核条件。')
    );
    sections.push({ key: 'management', title: '7. 管理人', findings });
  }

  // 8. 价格（估值） --------------------------------------------------------
  {
    const findings: Finding[] = [];
    if (input.valuationHistory && input.valuationHistory.length) {
      const pes = input.valuationHistory.map((v) => v.pe).filter((x) => Number.isFinite(x));
      const min = Math.min(...pes);
      const max = Math.max(...pes);
      const cur = input.peTTM ?? pes[pes.length - 1];
      findings.push(
        f('历史估值', 'fact', `近5年 PE 区间 ${min.toFixed(1)} ~ ${max.toFixed(1)}，当前 PE(TTM) ${cur?.toFixed(1) ?? '—'}。`, { source, asOf })
      );
      if (cur !== undefined) {
        const pos = (cur - min) / (max - min || 1);
        findings.push(
          f('估值高低（历史分位）', 'analysis', pos < 0.3 ? '处于历史估值低位区，安全边际相对充足。' : pos > 0.7 ? '处于历史估值高位区，短期偏贵需谨慎。' : '处于历史估值中枢附近。')
        );
      }
    } else {
      findings.push(missingFinding('历史估值', '近5年 PE/PB 历史'));
    }
    if (input.peTTM !== undefined && input.peTTM > 0) {
      // 与无风险利率比较：用 2.5% 近似十年国债，PE 倒数 vs 利率
      const earningsYield = 1 / input.peTTM;
      findings.push(
        f('与利率比较', 'analysis', earningsYield > 0.025 ? `盈利收益率约 ${pct(earningsYield)}，高于约 2.5% 的无风险利率，股权风险补偿为正。` : `盈利收益率约 ${pct(earningsYield)}，接近或低于无风险利率，估值吸引力不足。`)
      );
    }
    findings.push(
      f('成长性消化估值', 'advice', profitCagr !== undefined && profitCagr > 0.2 && (input.peTTM ?? 0) > 30 ? '短期估值偏贵，但若利润能维持高增，以未来现金流贴现看长期或相对便宜，建议用 PEG 校验。' : '结合未来利润增长评估：若增长平平，当前估值即为其合理锚。')
    );
    sections.push({ key: 'price', title: '8. 价格', findings });
  }

  // 9. 价值（空间/份额/ROIC） ----------------------------------------------
  {
    const findings: Finding[] = [];
    if (input.industrySpace && input.marketShare !== undefined) {
      const shareRev = (input.industrySpace * input.marketShare) / 100;
      findings.push(
        f('行业空间与份额', 'fact', `行业空间 ${input.industrySpace} 亿 × 份额 ${pct(input.marketShare, 1)} ≈ 公司对应收入空间 ${shareRev.toFixed(0)} 亿。`, { source, asOf })
      );
    } else {
      findings.push(missingFinding('行业空间与份额', '行业空间与公司份额'));
    }
    if (input.equity !== undefined) {
      findings.push(f('净资产（资产价值）', 'fact', `净资产约 ${input.equity} 亿元，是资产价值底线。`, { source, asOf }));
    }
    if (roicVal !== undefined) {
      findings.push(f('ROIC（盈利能力价值）', 'fact', `投入资本税前回报率约 ${pct(roicVal)}（税前利润均值 / 投入资本）。`, { source, asOf }));
    } else {
      findings.push(missingFinding('ROIC', '税前利润与投入资本'));
    }
    if (debtRatio !== undefined) {
      findings.push(f('有息负债率', 'fact', `有息负债率约 ${pct(debtRatio)}（有息负债 / 总资产）。`, { source, asOf }));
    }
    findings.push(
      f('成长的价值', 'analysis', revCagr !== undefined ? `营收 CAGR ${pct(revCagr)}，成长性是价值的重要增量，需与 ROIC 结合看是否为"创造价值的高增长"。` : '缺少历史序列，无法量化成长价值。')
    );
    sections.push({ key: 'value', title: '9. 价值', findings });
  }

  // ---- 周期判断 ----
  const cycle = judgeCycle(revCagr, profitCagr, roicVal, debtRatio);

  // ---- 投资建议 ----
  const recommendation = buildRecommendation({
    payout,
    debtRatio,
    roicVal,
    revCagr,
    peTTM: input.peTTM,
    valuationHistory: input.valuationHistory
  });

  return {
    stockCode: input.stockCode,
    stockName: input.stockName,
    asOf,
    generatedAt: new Date().toISOString(),
    sections,
    cycle,
    recommendation,
    computed: {
      dividendPayoutRatio: payout,
      interestBearingDebtRatio: debtRatio,
      roic: roicVal,
      industryShare: input.marketShare,
      freeCashFlowQuality: fcfQ
    }
  };
}

function judgeCycle(
  revCagr?: number,
  profitCagr?: number,
  roicVal?: number,
  debtRatio?: number
): { stage: CycleStage; reasoning: string } {
  const growth = revCagr ?? profitCagr;
  if (growth === undefined) {
    return { stage: '成熟期', reasoning: '缺少成长数据，暂按稳健成熟生意看待，需补充历史序列复核。' };
  }
  if (growth > 0.25 && (roicVal === undefined || roicVal > 0.12)) {
    return { stage: '成长期', reasoning: `营收/利润 CAGR 约 ${pct(growth)} 且 ROIC 健康，处于高速成长期，攻守兼备但需防估值过高。` };
  }
  if (growth > 0.08) {
    return { stage: '成熟期', reasoning: `增长约 ${pct(growth)}，生意模式稳定，处于成熟期，重点看分红与估值安全边际。` };
  }
  if (growth <= 0) {
    return { stage: '衰退期', reasoning: `增长为负（${pct(growth)}），需警惕需求萎缩或份额流失，属衰退期特征。` };
  }
  return { stage: '导入期', reasoning: `增长温和（${pct(growth)}），可能处于导入期或成熟早期，需结合行业渗透率判断。` };
}

function buildRecommendation(args: {
  payout?: number;
  debtRatio?: number;
  roicVal?: number;
  revCagr?: number;
  peTTM?: number;
  valuationHistory?: { year: string; pe: number }[];
}): { rating: Rating; summary: string; conditions: string[] } {
  let score = 0;
  const conditions: string[] = [];
  if (args.roicVal !== undefined) {
    if (args.roicVal > 0.12) score += 2;
    else if (args.roicVal > 0.06) score += 1;
    else score -= 1;
  }
  if (args.debtRatio !== undefined) {
    if (args.debtRatio < 0.3) score += 1;
    else if (args.debtRatio > 0.6) score -= 2;
  }
  if (args.payout !== undefined && args.payout > 0.3) score += 1;
  if (args.revCagr !== undefined && args.revCagr > 0.15) score += 1;

  // 估值分位
  let valPos: number | undefined;
  if (args.valuationHistory && args.valuationHistory.length && args.peTTM) {
    const pes = args.valuationHistory.map((v) => v.pe).filter((x) => Number.isFinite(x));
    const min = Math.min(...pes);
    const max = Math.max(...pes);
    valPos = (args.peTTM - min) / (max - min || 1);
  } else if (args.peTTM !== undefined) {
    if (args.peTTM < 15) valPos = 0.2;
    else if (args.peTTM > 40) valPos = 0.8;
    else valPos = 0.5;
  }
  if (valPos !== undefined) {
    if (valPos < 0.3) score += 2;
    else if (valPos > 0.7) score -= 2;
  }

  let rating: Rating;
  if (score >= 5) rating = '强烈关注';
  else if (score >= 3) rating = '买入';
  else if (score >= 0) rating = '持有';
  else if (score >= -2) rating = '谨慎';
  else rating = '回避';

  const summary =
    `综合 ROIC、负债、分红、成长与估值分位，评分 ${score}（满分约8），建议「${rating}」。` +
    (valPos !== undefined ? `当前估值处于历史${valPos < 0.3 ? '低位' : valPos > 0.7 ? '高位' : '中枢'}。` : '');

  if (args.roicVal === undefined) conditions.push('补充 ROIC/投入资本数据以确认盈利能力价值');
  if (valPos === undefined) conditions.push('补充近5年估值历史以定位估值分位');
  if (score < 3) conditions.push('等待更好安全边际或基本面改善信号再介入');
  if (rating === '强烈关注' || rating === '买入') conditions.push('结合市场情绪（K线）择时，避免在密集套牢区追高');
  conditions.push('分析完成后建议将资料、分析表、报告与评审结论上传至 IMA 资料库');

  return { rating, summary, conditions };
}
