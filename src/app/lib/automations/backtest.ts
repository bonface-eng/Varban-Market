import { evaluateAutomation } from './catalog';

export interface BacktestBar {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume?: number;
}
export interface BacktestOptions {
  strategyId: string;
  bars: BacktestBar[];
  initialBalance?: number;
  stake?: number;
  stopLossPercent?: number;
  takeProfitPercent?: number;
  spreadPercent?: number;
  slippagePercent?: number;
  feePercent?: number;
  martingaleEnabled?: boolean;
  martingaleMultiplier?: number;
  maxMartingaleSteps?: number;
  maxStake?: number;
  maxDailyLoss?: number;
}
export interface BacktestTrade {
  entryTime: number;
  exitTime: number;
  side: 'BUY' | 'SELL';
  entry: number;
  exit: number;
  stake: number;
  pnl: number;
  reason: 'stop-loss' | 'take-profit' | 'signal-reversal' | 'end-of-data';
  martingaleStep: number;
}
export interface BacktestResult {
  initialBalance: number;
  finalBalance: number;
  netProfit: number;
  returnPercent: number;
  benchmarkReturnPercent: number;
  outperformancePercent: number;
  winRate: number;
  profitFactor: number;
  maxDrawdownPercent: number;
  maxConsecutiveLosses: number;
  tradeCount: number;
  wins: number;
  losses: number;
  averageWin: number;
  averageLoss: number;
  trades: BacktestTrade[];
  equity: Array<{ time: number; balance: number }>;
  warnings: string[];
  data: { firstTime: number | null; lastTime: number | null; candleCount: number; missingIntervals: number };
}

const finitePositive = (v: number) => Number.isFinite(v) && v > 0;
const clampPercent = (v: number | undefined) => Math.max(0, Math.min(50, Number(v || 0)));
const utcDay = (time: number) => new Date(time * 1000).toISOString().slice(0, 10);

export function runAutomationBacktest(options: BacktestOptions): BacktestResult {
  const rawBars = Array.isArray(options.bars) ? options.bars : [];
  const seen = new Set<number>();
  const bars = rawBars.filter(b => {
    if (!b || !Number.isFinite(b.time) || !finitePositive(b.open) || !finitePositive(b.high) ||
      !finitePositive(b.low) || !finitePositive(b.close)) return false;
    if (b.high < Math.max(b.open, b.close) || b.low > Math.min(b.open, b.close) || b.low > b.high) return false;
    if (seen.has(b.time)) return false;
    seen.add(b.time);
    return true;
  }).sort((a, b) => a.time - b.time);

  const initialBalance = Math.max(0, Number(options.initialBalance ?? 10000));
  const baseStake = Math.max(0, Number(options.stake ?? 10));
  const maxStake = Math.max(0, Number(options.maxStake ?? baseStake));
  const sl = clampPercent(options.stopLossPercent);
  const tp = clampPercent(options.takeProfitPercent);
  const spread = clampPercent(options.spreadPercent);
  const slippage = clampPercent(options.slippagePercent);
  const fee = clampPercent(options.feePercent);
  const martingaleEnabled = Boolean(options.martingaleEnabled);
  const multiplier = Math.max(1, Math.min(5, Number(options.martingaleMultiplier ?? 2)));
  const maxSteps = Math.max(0, Math.min(10, Math.floor(Number(options.maxMartingaleSteps ?? 3))));
  const maxDailyLoss = Math.max(0, Number(options.maxDailyLoss ?? 0));
  const warnings: string[] = [];
  if (bars.length < 30) warnings.push('At least 30 valid OHLC candles are recommended; this sample may be too small.');
  if (bars.length !== rawBars.length) warnings.push('Invalid or duplicate OHLC candles were excluded.');
  if (sl === 0 && tp === 0) warnings.push('No stop loss or take profit is configured; exits use signal reversal or end of data.');
  if (martingaleEnabled) warnings.push('Martingale increases exposure after losses and can accelerate drawdown. This is a simulation only.');
  if (maxDailyLoss > 0) warnings.push(`New entries stop for the UTC day when realized losses reach ${maxDailyLoss.toFixed(2)}.`);
  if (bars.length > 2) {
    const deltas = bars.slice(1).map((bar, index) => bar.time - bars[index].time).filter(delta => delta > 0);
    const step = deltas.length ? deltas.sort((a, b) => a - b)[Math.floor(deltas.length / 2)] : 0;
    const missingIntervals = step > 0 ? bars.slice(1).reduce((sum, bar, index) => sum + Math.max(0, Math.round((bar.time - bars[index].time) / step) - 1), 0) : 0;
    if (missingIntervals) warnings.push(`The historical series contains approximately ${missingIntervals} missing candle intervals.`);
  }

  let balance = initialBalance;
  let peak = initialBalance;
  let maxDrawdown = 0;
  let martingaleStep = 0;
  let nextStake = baseStake;
  let currentDay = '';
  let dailyLoss = 0;
  let currentLossStreak = 0;
  let maxConsecutiveLosses = 0;
  let position: { side: 'BUY' | 'SELL'; entry: number; entryTime: number; stake: number; step: number } | null = null;
  const trades: BacktestTrade[] = [];
  const equity: Array<{ time: number; balance: number }> = [{ time: bars[0]?.time ?? 0, balance }];

  const closePosition = (bar: BacktestBar, rawExit: number, reason: BacktestTrade['reason']) => {
    if (!position) return;
    const direction = position.side === 'BUY' ? 1 : -1;
    const exit = rawExit * (1 - direction * (spread + slippage) / 100);
    const gross = position.stake * direction * (exit - position.entry) / position.entry;
    const costs = position.stake * fee / 100;
    const pnl = Math.max(-position.stake, gross - costs);
    balance += pnl;
    dailyLoss += Math.max(0, -pnl);
    if (pnl < 0) {
      currentLossStreak += 1;
      maxConsecutiveLosses = Math.max(maxConsecutiveLosses, currentLossStreak);
    } else {
      currentLossStreak = 0;
    }
    trades.push({
      entryTime: position.entryTime, exitTime: bar.time, side: position.side,
      entry: position.entry, exit, stake: position.stake, pnl, reason, martingaleStep: position.step,
    });
    if (pnl < 0 && martingaleEnabled && martingaleStep < maxSteps) {
      martingaleStep += 1;
      nextStake = Math.min(maxStake, baseStake * multiplier ** martingaleStep);
    } else {
      martingaleStep = 0;
      nextStake = baseStake;
    }
    position = null;
  };

  for (let i = 25; i < bars.length - 1; i++) {
    const bar = bars[i];
    const day = utcDay(bar.time);
    if (day !== currentDay) { currentDay = day; dailyLoss = 0; }

    if (position) {
      const stop = sl > 0 ? position.entry * (position.side === 'BUY' ? 1 - sl / 100 : 1 + sl / 100) : null;
      const target = tp > 0 ? position.entry * (position.side === 'BUY' ? 1 + tp / 100 : 1 - tp / 100) : null;
      const stopHit = stop !== null && (position.side === 'BUY' ? bar.low <= stop : bar.high >= stop);
      const targetHit = target !== null && (position.side === 'BUY' ? bar.high >= target : bar.low <= target);
      // If both levels are touched in one candle, assume the stop is hit first.
      if (stopHit) {
        const gapFill = position.side === 'BUY' ? Math.min(stop!, bar.open) : Math.max(stop!, bar.open);
        closePosition(bar, gapFill, 'stop-loss');
      } else if (targetHit) {
        const gapFill = position.side === 'BUY' ? Math.max(target!, bar.open) : Math.min(target!, bar.open);
        closePosition(bar, gapFill, 'take-profit');
      }
    }

    if (position) {
      const signal = evaluateAutomation(options.strategyId, bars.slice(0, i + 1).map(item => item.close));
      if (signal && signal !== position.side) closePosition(bar, bar.close, 'signal-reversal');
    }

    if (!position && (!maxDailyLoss || dailyLoss < maxDailyLoss)) {
      const closes = bars.slice(0, i + 1).map(item => item.close);
      const signal = evaluateAutomation(options.strategyId, closes);
      if (signal) {
        const next = bars[i + 1];
        const stake = Math.min(nextStake, maxStake, balance);
        if (stake > 0 && stake >= Math.min(baseStake, maxStake)) {
          const direction = signal === 'BUY' ? 1 : -1;
          const entry = next.open * (1 + direction * (spread + slippage) / 100);
          position = { side: signal, entry, entryTime: next.time, stake, step: martingaleStep };
        }
      }
    }

    const unrealized = position
      ? position.stake * (position.side === 'BUY' ? 1 : -1) * (bar.close - position.entry) / position.entry
      : 0;
    const markedEquity = balance + unrealized;
    peak = Math.max(peak, markedEquity);
    if (peak > 0) maxDrawdown = Math.max(maxDrawdown, (peak - markedEquity) / peak * 100);
    equity.push({ time: bar.time, balance: markedEquity });
  }

  if (position && bars.length) closePosition(bars[bars.length - 1], bars[bars.length - 1].close, 'end-of-data');
  if (bars.length) equity.push({ time: bars[bars.length - 1].time, balance });
  const benchmarkStart = bars[26]?.open;
  const benchmarkReturnPercent = bars.length > 26 && finitePositive(benchmarkStart)
    ? ((bars[bars.length - 1].close - benchmarkStart) / benchmarkStart) * 100 : 0;
  const wins = trades.filter(t => t.pnl > 0);
  const losses = trades.filter(t => t.pnl < 0);
  const grossWins = wins.reduce((sum, t) => sum + t.pnl, 0);
  const grossLosses = Math.abs(losses.reduce((sum, t) => sum + t.pnl, 0));
  const returnPercent = initialBalance > 0 ? ((balance - initialBalance) / initialBalance) * 100 : 0;
  return {
    initialBalance, finalBalance: balance, netProfit: balance - initialBalance, returnPercent,
    benchmarkReturnPercent, outperformancePercent: returnPercent - benchmarkReturnPercent,
    winRate: trades.length ? wins.length / trades.length * 100 : 0,
    profitFactor: grossLosses > 0 ? grossWins / grossLosses : grossWins > 0 ? Infinity : 0,
    maxDrawdownPercent: maxDrawdown, maxConsecutiveLosses, tradeCount: trades.length,
    wins: wins.length, losses: losses.length,
    averageWin: wins.length ? grossWins / wins.length : 0,
    averageLoss: losses.length ? losses.reduce((sum, t) => sum + t.pnl, 0) / losses.length : 0,
    trades, equity, warnings,
    data: { firstTime: bars[0]?.time ?? null, lastTime: bars[bars.length - 1]?.time ?? null, candleCount: bars.length, missingIntervals: bars.length > 2 ? warnings.some(w => w.includes('missing candle')) ? Number(warnings.find(w => w.includes('missing candle'))?.match(/approximately (\d+)/)?.[1] || 0) : 0 : 0 },
  };
}
