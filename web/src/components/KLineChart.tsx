import { useEffect, useRef } from 'react';
import * as echarts from 'echarts';
import type { Candle } from '../types';
import { sma } from '../engines/ratios';

interface Props {
  candles: Candle[];
  height?: number;
}

function toLine(values: (number | null)[]): (number | string)[] {
  return values.map((v) => (v === null ? '-' : +v.toFixed(2)));
}

export default function KLineChart({ candles, height = 420 }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const chartRef = useRef<echarts.ECharts | null>(null);

  useEffect(() => {
    if (!ref.current) return;
    if (!chartRef.current) chartRef.current = echarts.init(ref.current, 'dark');
    const chart = chartRef.current;

    const closes = candles.map((c) => c.close);
    const dates = candles.map((c) => c.date);
    const ohlc = candles.map((c) => [c.open, c.close, c.low, c.high]);
    const vols = candles.map((c) => c.volume);
    const ma20 = toLine(sma(closes, 20));
    const ma60 = toLine(sma(closes, 60));
    const ma120 = toLine(sma(closes, 120));

    const option: any = {
      backgroundColor: 'transparent',
      animation: false,
      tooltip: { trigger: 'axis', axisPointer: { type: 'cross' } },
      legend: { data: ['MA20', 'MA60', 'MA120'], top: 0, textStyle: { color: '#94a3b8' } },
      axisPointer: { link: [{ xAxisIndex: 'all' }] },
      grid: [
        { left: 50, right: 16, top: 36, height: '62%' },
        { left: 50, right: 16, top: '74%', height: '16%' }
      ],
      xAxis: [
        { type: 'category', data: dates, boundaryGap: true, axisLine: { lineStyle: { color: '#475569' } }, axisLabel: { show: false } },
        { type: 'category', gridIndex: 1, data: dates, axisLine: { lineStyle: { color: '#475569' } }, axisLabel: { color: '#64748b', fontSize: 10 } }
      ],
      yAxis: [
        { scale: true, position: 'left', splitLine: { lineStyle: { color: '#1e293b' } }, axisLabel: { color: '#64748b' } },
        { gridIndex: 1, scale: true, splitNumber: 2, axisLabel: { show: false }, splitLine: { show: false } }
      ],
      dataZoom: [
        { type: 'inside', xAxisIndex: [0, 1], start: 55, end: 100 },
        { type: 'slider', xAxisIndex: [0, 1], bottom: 4, height: 14, start: 55, end: 100, borderColor: '#334155', textStyle: { color: '#64748b' } }
      ],
      series: [
        {
          name: 'K线',
          type: 'candlestick',
          data: ohlc,
          itemStyle: { color: '#ef4444', color0: '#22c55e', borderColor: '#ef4444', borderColor0: '#22c55e' }
        },
        { name: 'MA20', type: 'line', data: ma20, smooth: true, showSymbol: false, lineStyle: { width: 1, color: '#38bdf8' } },
        { name: 'MA60', type: 'line', data: ma60, smooth: true, showSymbol: false, lineStyle: { width: 1, color: '#f59e0b' } },
        { name: 'MA120', type: 'line', data: ma120, smooth: true, showSymbol: false, lineStyle: { width: 1, color: '#a78bfa' } },
        {
          name: '成交量',
          type: 'bar',
          xAxisIndex: 1,
          yAxisIndex: 1,
          data: vols,
          itemStyle: { color: '#334155' }
        }
      ]
    };
    chart.setOption(option, true);
    chart.resize();
    return () => {
      // 不在此 dispose，复用实例
    };
  }, [candles]);

  useEffect(() => {
    const onResize = () => chartRef.current?.resize();
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  return <div ref={ref} style={{ width: '100%', height }} />;
}
