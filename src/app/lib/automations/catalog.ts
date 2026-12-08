export type AutomationMarket = 'standard' | 'derived';
export type SignalSide = 'BUY' | 'SELL' | null;

export interface AutomationTemplate {
  id: string;
  name: string;
  category: 'Trend' | 'Momentum' | 'Reversal' | 'Breakout' | 'Volatility' | 'Risk';
  description: string;
  markets: AutomationMarket[];
  strategyId: string;
  complexity: 'Low' | 'Medium' | 'High';
}

const BOTH: AutomationMarket[] = ['standard', 'derived'];
const STANDARD: AutomationMarket[] = ['standard'];
const DERIVED: AutomationMarket[] = ['derived'];

export const AUTOMATION_TEMPLATES: AutomationTemplate[] = [
  { id: 'sma-crossover', name: 'SMA Crossover', category: 'Trend', description: 'Looks for a fast moving average crossing a slower moving average.', markets: BOTH, strategyId: 'sma-cross', complexity: 'Medium' },
  { id: 'ema-crossover', name: 'EMA Crossover', category: 'Trend', description: 'Uses responsive exponential averages to identify directional shifts.', markets: BOTH, strategyId: 'ema-cross', complexity: 'Medium' },
  { id: 'trend-rider', name: 'Trend Rider', category: 'Trend', description: 'Follows sustained directional movement with a moving-average confirmation.', markets: BOTH, strategyId: 'trend-follow', complexity: 'Medium' },
  { id: 'ma-pullback', name: 'Moving Average Pullback', category: 'Trend', description: 'Waits for price to pull back toward its trend average before a continuation signal.', markets: BOTH, strategyId: 'ma-pullback', complexity: 'Medium' },
  { id: 'ema-rsi-confirm', name: 'EMA + RSI Confirmation', category: 'Trend', description: 'Combines trend direction with momentum confirmation.', markets: BOTH, strategyId: 'ema-rsi', complexity: 'Medium' },
  { id: 'momentum-three', name: '3-Period Momentum', category: 'Momentum', description: 'Measures short-term price acceleration over recent observations.', markets: BOTH, strategyId: 'momentum-3', complexity: 'High' },
  { id: 'momentum-ten', name: '10-Period Momentum', category: 'Momentum', description: 'Looks for persistent directional movement across a wider sample.', markets: BOTH, strategyId: 'momentum-10', complexity: 'Medium' },
  { id: 'rsi-momentum', name: 'RSI Momentum', category: 'Momentum', description: 'Uses RSI strength zones to confirm bullish or bearish pressure.', markets: BOTH, strategyId: 'rsi-momentum', complexity: 'Medium' },
  { id: 'macd-pulse', name: 'MACD Pulse', category: 'Momentum', description: 'Compares short and long exponential averages with a signal line.', markets: BOTH, strategyId: 'macd', complexity: 'Medium' },
  { id: 'stochastic-turn', name: 'Stochastic Turn', category: 'Momentum', description: 'Identifies momentum turns near recent range extremes.', markets: BOTH, strategyId: 'stochastic', complexity: 'High' },
  { id: 'rsi-reversal', name: 'RSI Reversal', category: 'Reversal', description: 'Flags potential mean-reversion conditions at RSI extremes.', markets: BOTH, strategyId: 'rsi-reversal', complexity: 'High' },
  { id: 'bollinger-return', name: 'Bollinger Return', category: 'Reversal', description: 'Looks for price returning inside a recent volatility band.', markets: BOTH, strategyId: 'bollinger-return', complexity: 'Medium' },
  { id: 'zscore-revert', name: 'Mean Reversion Z-Score', category: 'Reversal', description: 'Measures how far price has moved from its recent average.', markets: BOTH, strategyId: 'zscore', complexity: 'High' },
  { id: 'range-fade', name: 'Range Fade', category: 'Reversal', description: 'Looks for rejection near the upper or lower edge of a recent range.', markets: BOTH, strategyId: 'range-fade', complexity: 'High' },
  { id: 'breakout-twenty', name: '20-Period Breakout', category: 'Breakout', description: 'Signals when price clears a recent high or low.', markets: BOTH, strategyId: 'breakout-20', complexity: 'High' },
  { id: 'donchian-break', name: 'Donchian Breakout', category: 'Breakout', description: 'Uses the prior channel high and low to detect a range escape.', markets: BOTH, strategyId: 'donchian', complexity: 'High' },
  { id: 'range-expansion', name: 'Range Expansion', category: 'Breakout', description: 'Looks for a wider-than-usual price move beyond the recent range.', markets: BOTH, strategyId: 'range-expansion', complexity: 'High' },
  { id: 'inside-range', name: 'Inside Range Break', category: 'Breakout', description: 'Waits for a compressed range to break in either direction.', markets: BOTH, strategyId: 'inside-break', complexity: 'High' },
  { id: 'bollinger-break', name: 'Bollinger Breakout', category: 'Breakout', description: 'Tracks price closing outside a recent standard-deviation band.', markets: BOTH, strategyId: 'bollinger-break', complexity: 'High' },
  { id: 'volatility-surge', name: 'Volatility Surge', category: 'Volatility', description: 'Detects a sharp expansion in recent price movement.', markets: BOTH, strategyId: 'vol-surge', complexity: 'High' },
  { id: 'quiet-market', name: 'Quiet Market Filter', category: 'Volatility', description: 'Signals only after a quiet period transitions into directional movement.', markets: BOTH, strategyId: 'quiet-break', complexity: 'Medium' },
  { id: 'volatility-filtered-trend', name: 'Volatility-Filtered Trend', category: 'Volatility', description: 'Requires trend alignment and a minimum movement threshold.', markets: BOTH, strategyId: 'vol-trend', complexity: 'Medium' },
  { id: 'vwap-bias', name: 'Average Price Bias', category: 'Risk', description: 'Compares price with its rolling average and waits for a directional cross.', markets: STANDARD, strategyId: 'average-cross', complexity: 'Low' },
  { id: 'synthetic-digit-watch', name: 'Synthetic Price Watch', category: 'Risk', description: 'Monitors synthetic-index price movement and signals directional changes; it does not predict digit outcomes.', markets: DERIVED, strategyId: 'digit-watch', complexity: 'High' },
];

export interface AutomationPricePoint { price: number; at?: number; }

function mean(values: number[]) { return values.reduce((sum, value) => sum + value, 0) / Math.max(1, values.length); }
function ema(values: number[], period: number) {
  if (!values.length) return 0;
  const alpha = 2 / (period + 1);
  return values.slice(1).reduce((value, price) => value + alpha * (price - value), values[0]);
}
function rsi(values: number[], period = 14) {
  const sample = values.slice(-(period + 1));
  let gains = 0;
  let losses = 0;
  for (let i = 1; i < sample.length; i++) {
    const change = sample[i] - sample[i - 1];
    gains += Math.max(0, change);
    losses += Math.max(0, -change);
  }
  if (losses === 0) return gains > 0 ? 100 : 50;
  return 100 - 100 / (1 + gains / losses);
}
function deviation(values: number[]) {
  const avg = mean(values);
  return Math.sqrt(mean(values.map(v => (v - avg) ** 2)));
}
function sign(value: number, threshold = 0) {
  return value > threshold ? 'BUY' : value < -threshold ? 'SELL' : null;
}

export function evaluateAutomation(strategyId: string, input: number[]): SignalSide {
  const prices = input.filter(v => Number.isFinite(v) && v > 0).slice(-80);
  if (prices.length < 22) return null;
  const current = prices[prices.length - 1];
  const previous = prices[prices.length - 2];
  const recent = prices.slice(-20);
  const prior = prices.slice(-21, -1);
  const avg8 = mean(prices.slice(-8));
  const avg20 = mean(recent);
  const fast = ema(prices.slice(-40), 8);
  const slow = ema(prices.slice(-40), 21);
  const previousFast = ema(prices.slice(-41, -1), 8);
  const previousSlow = ema(prices.slice(-41, -1), 21);
  const momentum3 = current - prices[prices.length - 4];
  const momentum10 = current - prices[prices.length - 11];
  const r = rsi(prices);
  const sigma = deviation(recent);
  const upper = avg20 + 2 * sigma;
  const lower = avg20 - 2 * sigma;
  const prevAvg = mean(prices.slice(-21, -1));
  const prevSigma = deviation(prior);
  const rangeHigh = Math.max(...prior);
  const rangeLow = Math.min(...prior);
  const move = current - previous;
  const volatilityRatio = sigma / Math.max(Math.abs(avg20), 1e-9);

  switch (strategyId) {
    case 'sma-cross': {
      const fastPrevious = mean(prices.slice(-9, -1));
      const slowPrevious = mean(prices.slice(-21, -1));
      return avg8 > avg20 && fastPrevious <= slowPrevious ? 'BUY' : avg8 < avg20 && fastPrevious >= slowPrevious ? 'SELL' : null;
    }
    case 'ema-cross': return fast > slow && previousFast <= previousSlow ? 'BUY' : fast < slow && previousFast >= previousSlow ? 'SELL' : null;
    case 'trend-follow': return fast > slow && current > avg8 ? 'BUY' : fast < slow && current < avg8 ? 'SELL' : null;
    case 'ma-pullback': return fast > slow && previous < avg8 && current > avg8 ? 'BUY' : fast < slow && previous > avg8 && current < avg8 ? 'SELL' : null;
    case 'ema-rsi': return fast > slow && r > 55 ? 'BUY' : fast < slow && r < 45 ? 'SELL' : null;
    case 'momentum-3': return sign(momentum3, sigma * 0.08);
    case 'momentum-10': return sign(momentum10, sigma * 0.2);
    case 'rsi-momentum': return r > 58 ? 'BUY' : r < 42 ? 'SELL' : null;
    case 'macd': {
      const macdNow = ema(prices, 12) - ema(prices, 26);
      const macdPrev = ema(prices.slice(0, -1), 12) - ema(prices.slice(0, -1), 26);
      return macdNow > 0 && macdPrev <= 0 ? 'BUY' : macdNow < 0 && macdPrev >= 0 ? 'SELL' : null;
    }
    case 'stochastic': {
      const high = Math.max(...recent), low = Math.min(...recent);
      const k = high === low ? 50 : ((current - low) / (high - low)) * 100;
      const prevK = high === low ? 50 : ((previous - low) / (high - low)) * 100;
      return prevK < 20 && k >= 20 ? 'BUY' : prevK > 80 && k <= 80 ? 'SELL' : null;
    }
    case 'rsi-reversal': return r < 28 ? 'BUY' : r > 72 ? 'SELL' : null;
    case 'bollinger-return': return previous < lower && current >= lower ? 'BUY' : previous > upper && current <= upper ? 'SELL' : null;
    case 'zscore': {
      const z = sigma === 0 ? 0 : (current - avg20) / sigma;
      return z < -1.8 ? 'BUY' : z > 1.8 ? 'SELL' : null;
    }
    case 'range-fade': return current <= rangeLow + sigma * 0.15 && move > 0 ? 'BUY' : current >= rangeHigh - sigma * 0.15 && move < 0 ? 'SELL' : null;
    case 'breakout-20':
    case 'donchian': return current > rangeHigh ? 'BUY' : current < rangeLow ? 'SELL' : null;
    case 'range-expansion': return current > rangeHigh && move > sigma * 0.15 ? 'BUY' : current < rangeLow && move < -sigma * 0.15 ? 'SELL' : null;
    case 'inside-break': {
      const compressed = deviation(prices.slice(-6, -1)) < sigma * 0.55;
      return compressed && current > Math.max(...prices.slice(-6, -1)) ? 'BUY' : compressed && current < Math.min(...prices.slice(-6, -1)) ? 'SELL' : null;
    }
    case 'bollinger-break': return current > upper ? 'BUY' : current < lower ? 'SELL' : null;
    case 'vol-surge': return Math.abs(move) > sigma * 0.7 ? sign(move) : null;
    case 'quiet-break': {
      const quiet = deviation(prices.slice(-12, -4)) < sigma * 0.45;
      return quiet && current > Math.max(...prices.slice(-4, -1)) ? 'BUY' : quiet && current < Math.min(...prices.slice(-4, -1)) ? 'SELL' : null;
    }
    case 'vol-trend': return volatilityRatio > 0.00005 && fast > slow && sign(momentum3) === 'BUY' ? 'BUY' : volatilityRatio > 0.00005 && fast < slow && sign(momentum3) === 'SELL' ? 'SELL' : null;
    case 'average-cross': return current > avg20 && previous <= prevAvg ? 'BUY' : current < avg20 && previous >= prevAvg ? 'SELL' : null;
    case 'digit-watch': return sign(current - previous, 0);
    default: return null;
  }
}
