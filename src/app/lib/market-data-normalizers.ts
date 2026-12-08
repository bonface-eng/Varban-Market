export interface NormalizedOHLC {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
}

export function parseAlphaFxSeries(payload: any): NormalizedOHLC[] {
  const key = Object.keys(payload || {}).find(name => name.startsWith('Time Series FX'));
  if (!key || !payload[key] || typeof payload[key] !== 'object') return [];
  return Object.entries(payload[key]).map(([date, row]: [string, any]) => {
    const iso = date.includes(' ') ? date.replace(' ', 'T') + 'Z' : date + 'T00:00:00Z';
    return {
      time: Math.floor(new Date(iso).getTime() / 1000),
      open: Number(row['1. open']), high: Number(row['2. high']),
      low: Number(row['3. low']), close: Number(row['4. close']),
    };
  }).filter(bar => Number.isFinite(bar.time) && [bar.open, bar.high, bar.low, bar.close].every(value => Number.isFinite(value) && value > 0)
    && bar.high >= Math.max(bar.open, bar.close) && bar.low <= Math.min(bar.open, bar.close) && bar.low <= bar.high)
    .sort((a, b) => a.time - b.time);
}

export function parseAlphaWtiLatest(payload: any): { date: string; price: number } | null {
  const rows = Array.isArray(payload?.data) ? payload.data : [];
  const row = rows.find((item: any) => item?.date && Number.isFinite(Number(item.value)) && Number(item.value) > 0);
  return row ? { date: String(row.date), price: Number(row.value) } : null;
}
