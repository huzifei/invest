import { useEffect, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useParams, useNavigate } from 'react-router-dom';
import { api } from '../api/client';
import { useUser } from '../store/useUser';
import { FactBadge, RatingBadge } from '../components/badges';
import type { Financials, FundamentalReport as FR } from '../types';

function nums(s: string): number[] | undefined {
  const a = s.split(',').map((x) => parseFloat(x.trim())).filter((x) => Number.isFinite(x));
  return a.length ? a : undefined;
}
function join(a?: number[]): string {
  return a ? a.join(', ') : '';
}

const empty = {
  stockName: '',
  asOf: new Date().getFullYear() + '-12-31',
  industry: '',
  industrySpace: '',
  marketShare: '',
  revenue: '',
  netProfit: '',
  ocf: '',
  fcf: '',
  dividends: '',
  totalAssets: '',
  debt: '',
  equity: '',
  pretax: '',
  invested: '',
  price: '',
  mcap: '',
  pe: '',
  pb: '',
  peHistory: '',
  holder: '',
  isHolder: false,
  moat: '',
  pricing: '',
  intangibles: '',
  switchCost: '',
  mgr: '',
  buyback: '',
  incentive: '',
  notes: ''
};

export default function FundamentalReport() {
  const { code = '' } = useParams();
  const nav = useNavigate();
  const { userId } = useUser();
  const qc = useQueryClient();
  const [f, setF] = useState({ ...empty, code });
  const [report, setReport] = useState<FR | null>(null);
  const [recordId, setRecordId] = useState<string | null>(null);
  const [imaMsg, setImaMsg] = useState('');

  const sampleQ = useQuery({ queryKey: ['fin', code], queryFn: () => api.financials(code), enabled: !!code });

  useEffect(() => {
    const s = sampleQ.data?.financials;
    if (s) {
      setF({
        ...empty,
        code,
        stockName: s.stockName || '',
        asOf: s.asOf || empty.asOf,
        industry: s.industry || '',
        industrySpace: s.industrySpace?.toString() || '',
        marketShare: s.marketShare?.toString() || '',
        revenue: join(s.revenue),
        netProfit: join(s.netProfit),
        ocf: join(s.operatingCashFlow),
        fcf: join(s.freeCashFlow),
        dividends: join(s.dividends),
        totalAssets: s.totalAssets?.toString() || '',
        debt: s.interestBearingDebt?.toString() || '',
        equity: s.equity?.toString() || '',
        pretax: join(s.pretaxProfit),
        invested: s.investedCapital?.toString() || '',
        price: s.currentPrice?.toString() || '',
        mcap: s.marketCap?.toString() || '',
        pe: s.peTTM?.toString() || '',
        pb: s.pb?.toString() || '',
        peHistory: join(s.valuationHistory?.map((v) => v.pe)),
        holder: s.controllerHoldingPct?.toString() || '',
        isHolder: !!s.isControllerMajority,
        moat: s.moat || '',
        pricing: s.pricingPower || '',
        intangibles: s.intangibles || '',
        switchCost: s.customerSwitchCost || '',
        mgr: s.managerOutsideBusiness || '',
        buyback: s.buyback || '',
        incentive: s.equityIncentive || '',
        notes: s.notes || ''
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sampleQ.data, code]);

  const analyze = useMutation({
    mutationFn: () => {
      const fin: Financials = {
        stockCode: code,
        stockName: f.stockName || code,
        asOf: f.asOf,
        source: '用户录入' + (sampleQ.data?.source === 'sample' ? '（样例预填）' : ''),
        industry: f.industry || undefined,
        industrySpace: nums(f.industrySpace)?.[0],
        marketShare: nums(f.marketShare)?.[0],
        revenue: nums(f.revenue),
        netProfit: nums(f.netProfit),
        operatingCashFlow: nums(f.ocf),
        freeCashFlow: nums(f.fcf),
        dividends: nums(f.dividends),
        totalAssets: nums(f.totalAssets)?.[0],
        interestBearingDebt: nums(f.debt)?.[0],
        equity: nums(f.equity)?.[0],
        pretaxProfit: nums(f.pretax),
        investedCapital: nums(f.invested)?.[0],
        currentPrice: nums(f.price)?.[0],
        marketCap: nums(f.mcap)?.[0],
        peTTM: nums(f.pe)?.[0],
        pb: nums(f.pb)?.[0],
        valuationHistory: nums(f.peHistory)?.map((pe, i) => ({ year: `${2020 + i}`, pe })),
        controllerHoldingPct: nums(f.holder)?.[0],
        isControllerMajority: f.isHolder,
        managerOutsideBusiness: f.mgr || undefined,
        buyback: f.buyback || undefined,
        equityIncentive: f.incentive || undefined,
        moat: f.moat || undefined,
        pricingPower: f.pricing || undefined,
        intangibles: f.intangibles || undefined,
        customerSwitchCost: f.switchCost || undefined,
        notes: f.notes || undefined
      };
      return api.analyzeFundamental(fin, userId);
    },
    onSuccess: (d) => {
      setReport(d.report);
      setRecordId(d.recordId);
      setImaMsg('');
      qc.invalidateQueries({ queryKey: ['an', userId] });
      qc.invalidateQueries({ queryKey: ['rm', userId] });
    }
  });

  const upload = useMutation({
    mutationFn: () => api.uploadIma(recordId!, userId),
    onSuccess: (r) => setImaMsg(`IMA：${r.message}`)
  });

  const set = (k: keyof typeof f, v: string | boolean) => setF((p) => ({ ...p, [k]: v }));

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <button className="text-sm text-slate-400" onClick={() => nav(-1)}>← 返回</button>
        <div className="font-semibold text-slate-100">{code} 基本面分析</div>
        <button className="btn btn-primary text-xs" disabled={analyze.isPending} onClick={() => analyze.mutate()}>
          {analyze.isPending ? '分析中…' : report ? '重新分析' : '生成分析'}
        </button>
      </div>

      {!report && (
        <div className="card space-y-3">
          <div className="text-xs text-slate-400">
            {sampleQ.data?.source === 'sample' ? '已用样例财务预填，可修改后分析；缺失字段将标注「数据不足」' : '未找到样例，请录入关键财务数据（可只填部分）'}
          </div>
          <div className="grid grid-cols-2 gap-2">
            <Field label="名称" value={f.stockName} onChange={(v) => set('stockName', v)} />
            <Field label="数据日期" value={f.asOf} onChange={(v) => set('asOf', v)} />
            <Field label="行业" value={f.industry} onChange={(v) => set('industry', v)} />
            <Field label="行业空间(亿)" value={f.industrySpace} onChange={(v) => set('industrySpace', v)} />
            <Field label="公司份额(%)" value={f.marketShare} onChange={(v) => set('marketShare', v)} />
            <Field label="当前价" value={f.price} onChange={(v) => set('price', v)} />
            <Field label="总市值(亿)" value={f.mcap} onChange={(v) => set('mcap', v)} />
            <Field label="PE(TTM)" value={f.pe} onChange={(v) => set('pe', v)} />
            <Field label="PB" value={f.pb} onChange={(v) => set('pb', v)} />
            <Field label="总资产(亿)" value={f.totalAssets} onChange={(v) => set('totalAssets', v)} />
            <Field label="有息负债(亿)" value={f.debt} onChange={(v) => set('debt', v)} />
            <Field label="净资产(亿)" value={f.equity} onChange={(v) => set('equity', v)} />
            <Field label="投入资本(亿)" value={f.invested} onChange={(v) => set('invested', v)} />
            <Field label="大股东占比(%)" value={f.holder} onChange={(v) => set('holder', v)} />
            <Field label="营收近5年(亿,逗号)" value={f.revenue} onChange={(v) => set('revenue', v)} span />
            <Field label="净利润近5年(亿,逗号)" value={f.netProfit} onChange={(v) => set('netProfit', v)} span />
            <Field label="经营现金流近5年(亿,逗号)" value={f.ocf} onChange={(v) => set('ocf', v)} span />
            <Field label="自由现金流近5年(亿,逗号)" value={f.fcf} onChange={(v) => set('fcf', v)} span />
            <Field label="分红近5年(亿,逗号)" value={f.dividends} onChange={(v) => set('dividends', v)} span />
            <Field label="税前利润近3年(亿,逗号)" value={f.pretax} onChange={(v) => set('pretax', v)} span />
            <Field label="估值历史PE近5年(逗号)" value={f.peHistory} onChange={(v) => set('peHistory', v)} span />
            <Field label="护城河/垄断" value={f.moat} onChange={(v) => set('moat', v)} span />
            <Field label="定价权" value={f.pricing} onChange={(v) => set('pricing', v)} span />
            <Field label="隐形资产" value={f.intangibles} onChange={(v) => set('intangibles', v)} span />
            <Field label="客户转换成本" value={f.switchCost} onChange={(v) => set('switchCost', v)} span />
            <Field label="管理层在外经营" value={f.mgr} onChange={(v) => set('mgr', v)} span />
            <Field label="近3年增减持" value={f.buyback} onChange={(v) => set('buyback', v)} span />
            <Field label="股权激励及条件" value={f.incentive} onChange={(v) => set('incentive', v)} span />
          </div>
          <label className="flex items-center gap-2 text-xs text-slate-300">
            <input type="checkbox" checked={f.isHolder} onChange={(e) => set('isHolder', e.target.checked)} />
            实控人/大股东为同一主体，利益一致
          </label>
          <div>
            <div className="label">补充说明（竞品/风险/生意模式等）</div>
            <textarea className="input" rows={3} value={f.notes} onChange={(e) => set('notes', e.target.value)} />
          </div>
        </div>
      )}

      {report && (
        <>
          <div className="card flex items-center justify-between">
            <div>
              <div className="text-sm text-slate-400">投资建议</div>
              <div className="mt-1">
                <RatingBadge rating={report.recommendation.rating} />
              </div>
            </div>
            <div className="text-right">
              <div className="text-sm text-slate-400">周期判断</div>
              <div className="mt-1 text-slate-100 font-medium">{report.cycle.stage}</div>
            </div>
          </div>

          <div className="card text-sm text-slate-300">{report.recommendation.summary}</div>

          <div className="card grid grid-cols-2 gap-2 text-sm">
            <Metric label="近5年分红率" v={pct(report.computed.dividendPayoutRatio)} />
            <Metric label="有息负债率" v={pct(report.computed.interestBearingDebtRatio)} />
            <Metric label="ROIC" v={pct(report.computed.roic)} />
            <Metric label="行业份额" v={pct(report.computed.industryShare)} />
          </div>

          {report.sections.map((s) => (
            <div key={s.key} className="card space-y-2">
              <div className="text-sm font-semibold text-slate-100">{s.title}</div>
              {s.findings.map((fd, i) => (
                <div key={i} className={`text-sm ${fd.missing ? 'text-amber-300/80 italic' : 'text-slate-300'}`}>
                  <FactBadge kind={fd.kind} /> <span className="font-medium text-slate-200">{fd.label}：</span>
                  {fd.text}
                </div>
              ))}
            </div>
          ))}

          <div className="card text-xs text-slate-400">周期判断依据：{report.cycle.reasoning}</div>

          <div className="card space-y-2">
            <button className="btn btn-primary w-full" disabled={!recordId || upload.isPending} onClick={() => upload.mutate()}>
              {upload.isPending ? '上传中…' : '上传分析到 IMA 资料库'}
            </button>
            {imaMsg && <div className="text-xs text-slate-400">{imaMsg}</div>}
          </div>

          <button className="btn btn-ghost w-full text-xs" onClick={() => setReport(null)}>
            返回修改录入数据
          </button>
        </>
      )}
    </div>
  );
}

function Field({ label, value, onChange, span }: { label: string; value: string; onChange: (v: string) => void; span?: boolean }) {
  return (
    <div className={span ? 'col-span-2' : ''}>
      <label className="label">{label}</label>
      <input className="input" value={value} onChange={(e) => onChange(e.target.value)} />
    </div>
  );
}

function Metric({ label, v }: { label: string; v: string }) {
  return (
    <div>
      <div className="text-xs text-slate-400">{label}</div>
      <div className="text-slate-100 font-medium">{v}</div>
    </div>
  );
}

function pct(x?: number): string {
  if (x === undefined || !Number.isFinite(x)) return '—';
  return `${(x * 100).toFixed(1)}%`;
}
