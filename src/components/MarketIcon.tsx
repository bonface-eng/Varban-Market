'use client';

/**
 * @fileOverview Institutional Market Icon Resolver.
 * Dynamically renders Forex flags, Crypto logos, and Stock brand icons.
 * Matches TradingView's signature style with overlapping flags and circular logos.
 */

import React, { useEffect, useState } from 'react';
import { cn } from '@/app/lib/utils';
import { Activity, Landmark, Droplets, ChartNoAxesCombined, Globe2, Building2, Cpu, Factory, Gauge, TrendingUp, Layers, Mountain, Network, Flag, Sun } from 'lucide-react';

interface MarketIconProps {
  symbol: string;
  className?: string;
  size?: 'sm' | 'md' | 'lg';
}

export const MarketIcon: React.FC<MarketIconProps> = ({ symbol, className, size = 'md' }) => {
  const [img1Error, setImg1Error] = useState(false);
  const [img2Error, setImg2Error] = useState(false);

  // Normalize symbol (e.g., BTC/USD -> [BTC, USD])
  const parts = symbol.includes('/') 
    ? symbol.split('/') 
    : (symbol.length === 6 ? [symbol.substring(0, 3), symbol.substring(3)] : [symbol, '']);
    
  const base = parts[0].toUpperCase();
  const quote = parts[1]?.toUpperCase();

  // Clear a previous image failure when the selected instrument changes.
  useEffect(() => {
    setImg1Error(false);
    setImg2Error(false);
  }, [base, quote]);

  const dimensions = {
    sm: 'w-5 h-5',
    md: 'w-8 h-8',
    lg: 'w-12 h-12'
  };

  // ISO 4217 currency codes mapped explicitly to ISO 3166-1 flag codes.
  // Shared currencies use their commonly recognised issuing-region flag
  // (EUR uses the EU flag; XOF/XAF use representative issuing-region flags).
  const currencyFlagCodes: Record<string, string> = {
    AED: 'ae', AFN: 'af', ALL: 'al', AMD: 'am', ANG: 'cw', AOA: 'ao',
    ARS: 'ar', AUD: 'au', AWG: 'aw', AZN: 'az', BAM: 'ba', BBD: 'bb',
    BDT: 'bd', BGN: 'bg', BHD: 'bh', BIF: 'bi', BMD: 'bm', BND: 'bn',
    BOB: 'bo', BRL: 'br', BSD: 'bs', BTN: 'bt', BWP: 'bw', BYN: 'by',
    BZD: 'bz', CAD: 'ca', CDF: 'cd', CHF: 'ch', CLP: 'cl', CNY: 'cn',
    COP: 'co', CRC: 'cr', CUP: 'cu', CVE: 'cv', CZK: 'cz', DJF: 'dj',
    DKK: 'dk', DOP: 'do', DZD: 'dz', EGP: 'eg', ERN: 'er', ETB: 'et',
    EUR: 'eu', FJD: 'fj', GBP: 'gb', GEL: 'ge', GHS: 'gh', GMD: 'gm',
    GNF: 'gn', GTQ: 'gt', HKD: 'hk', HNL: 'hn', HTG: 'ht', HUF: 'hu',
    IDR: 'id', ILS: 'il', INR: 'in', IQD: 'iq', IRR: 'ir', ISK: 'is',
    JMD: 'jm', JOD: 'jo', JPY: 'jp', KES: 'ke', KGS: 'kg', KHR: 'kh',
    KMF: 'km', KRW: 'kr', KWD: 'kw', KZT: 'kz', LAK: 'la', LBP: 'lb',
    LKR: 'lk', LRD: 'lr', LSL: 'ls', LYD: 'ly', MAD: 'ma', MDL: 'md',
    MGA: 'mg', MKD: 'mk', MMK: 'mm', MNT: 'mn', MOP: 'mo', MRU: 'mr',
    MUR: 'mu', MVR: 'mv', MWK: 'mw', MXN: 'mx', MYR: 'my', MZN: 'mz',
    NAD: 'na', NGN: 'ng', NIO: 'ni', NOK: 'no', NPR: 'np', NZD: 'nz',
    OMR: 'om', PAB: 'pa', PEN: 'pe', PGK: 'pg', PHP: 'ph', PKR: 'pk',
    PLN: 'pl', PYG: 'py', QAR: 'qa', RON: 'ro', RSD: 'rs', RUB: 'ru',
    RWF: 'rw', SAR: 'sa', SBD: 'sb', SCR: 'sc', SDG: 'sd', SEK: 'se',
    SGD: 'sg', SLE: 'sl', SOS: 'so', SRD: 'sr', SSP: 'ss', STN: 'st',
    SVC: 'sv', SZL: 'sz', THB: 'th', TJS: 'tj', TMT: 'tm', TND: 'tn',
    TOP: 'to', TRY: 'tr', TTD: 'tt', TWD: 'tw', TZS: 'tz', UAH: 'ua',
    UGX: 'ug', USD: 'us', UYU: 'uy', UZS: 'uz', VES: 've', VND: 'vn',
    VUV: 'vu', WST: 'ws', XAF: 'cm', XCD: 'ag', XOF: 'sn', XPF: 'pf',
    YER: 'ye', ZAR: 'za', ZMW: 'zm', ZWG: 'zw', CNH: 'cn'
  };

  const getFlagCode = (curr: string): string | undefined => currencyFlagCodes[curr];

  // 1. COMMODITIES (GOLD, SILVER, OIL)
  if (base === 'XAU' || base === 'GOLD') {
    return (
      <div className={cn(dimensions[size], "rounded-full bg-gradient-to-br from-[#FFD700] via-[#C9A227] to-[#B8860B] flex items-center justify-center text-white text-[7px] md:text-[9px] font-bold border border-white/20 shadow-sm shrink-0", className)}>
        AU
      </div>
    );
  }

  if (base === 'XAG' || base === 'SILV') {
    return (
      <div className={cn(dimensions[size], "rounded-full bg-gradient-to-br from-[#E2E8F0] via-[#94A3B8] to-[#475569] flex items-center justify-center text-white text-[7px] md:text-[9px] font-bold border border-white/20 shadow-sm shrink-0", className)}>
        AG
      </div>
    );
  }

  if (base === 'WTI' || base === 'OIL' || base === 'BRENT') {
    return (
      <div className={cn(dimensions[size], "rounded-full bg-[#1A1A1A] flex items-center justify-center text-white shadow-sm border border-[#E4E4E4] shrink-0", className)}>
        <Droplets className={cn(size === 'lg' ? 'w-6 h-6' : 'w-4 h-4', "text-[#0055FF] fill-[#0055FF]/20")} />
      </div>
    );
  }

  // 2. ORIGINAL GLOBAL INDEX MARKS. These are Varban-designed glyphs,
  // not exchange trademarks or copied index-provider artwork.
  const indexMarks: Record<string, { label: string; Icon: React.ElementType; tone: string }> = {
    US30: { label: '30', Icon: Landmark, tone: 'text-slate-800 bg-slate-100' },
    DJI: { label: 'DJ', Icon: Landmark, tone: 'text-slate-800 bg-slate-100' },
    NAS100: { label: 'NQ', Icon: Cpu, tone: 'text-blue-800 bg-blue-50' },
    NAS: { label: 'NQ', Icon: Cpu, tone: 'text-blue-800 bg-blue-50' },
    QQQ: { label: 'QQ', Icon: Cpu, tone: 'text-blue-800 bg-blue-50' },
    US500: { label: '500', Icon: ChartNoAxesCombined, tone: 'text-indigo-800 bg-indigo-50' },
    SPX: { label: 'SP', Icon: ChartNoAxesCombined, tone: 'text-indigo-800 bg-indigo-50' },
    SPY: { label: 'SP', Icon: ChartNoAxesCombined, tone: 'text-indigo-800 bg-indigo-50' },
    US2000: { label: '2K', Icon: Layers, tone: 'text-violet-800 bg-violet-50' },
    UK100: { label: 'UK', Icon: Flag, tone: 'text-red-800 bg-red-50' },
    GER40: { label: 'DE', Icon: Factory, tone: 'text-amber-800 bg-amber-50' },
    FRA40: { label: 'FR', Icon: Building2, tone: 'text-sky-800 bg-sky-50' },
    EU50: { label: 'EU', Icon: Globe2, tone: 'text-blue-800 bg-blue-50' },
    JP225: { label: 'JP', Icon: Activity, tone: 'text-rose-800 bg-rose-50' },
    HK50: { label: 'HK', Icon: Network, tone: 'text-orange-800 bg-orange-50' },
    AUS200: { label: 'AU', Icon: Mountain, tone: 'text-emerald-800 bg-emerald-50' },
    CHINA50: { label: 'CN', Icon: Sun, tone: 'text-red-800 bg-red-50' },
    INDIA50: { label: 'IN', Icon: TrendingUp, tone: 'text-orange-800 bg-orange-50' },
    SG20: { label: 'SG', Icon: Gauge, tone: 'text-teal-800 bg-teal-50' },
  };
  const indexMark = indexMarks[base];
  if (indexMark) {
    const IndexGlyph = indexMark.Icon;
    return (
      <div aria-label={`${base} index mark`} title={`${base} index`} className={cn(dimensions[size], "rounded-full border border-white flex flex-col items-center justify-center shadow-sm shrink-0", indexMark.tone, className)}>
        <IndexGlyph className={cn(size === 'lg' ? 'w-5 h-5' : size === 'md' ? 'w-3.5 h-3.5' : 'w-2.5 h-2.5')} />
        <span className="text-[5px] md:text-[6px] font-black leading-none">{indexMark.label}</span>
      </div>
    );
  }

  // 3. CRYPTO (Official Logos via CDN)
  const cryptoSymbols = ['BTC', 'ETH', 'SOL', 'XRP', 'LTC', 'BNB', 'ADA', 'USDT', 'USDC', 'DOGE', 'AVAX', 'LINK', 'DOT', 'TRX', 'BCH', 'XLM', 'UNI', 'ETC', 'ATOM', 'NEAR', 'AAVE', 'FIL', 'ICP', 'HBAR', 'ALGO', 'VET', 'SUI', 'TON', 'ARB', 'OP'];
  const officialCryptoSlugs: Record<string, string> = {
    BTC: 'bitcoin', ETH: 'ethereum', SOL: 'solana', XRP: 'ripple', LTC: 'litecoin',
    BNB: 'binance', ADA: 'cardano', USDT: 'tether', USDC: 'usd-coin', DOGE: 'dogecoin',
    AVAX: 'avalanche', LINK: 'chainlink', DOT: 'polkadot', TRX: 'tron', BCH: 'bitcoincash',
    XLM: 'stellar', UNI: 'uniswap', ETC: 'ethereumclassic', ATOM: 'cosmos', NEAR: 'near',
    AAVE: 'aave', FIL: 'filecoin', ICP: 'internetcomputer', HBAR: 'hedera', ALGO: 'algorand',
    VET: 'vechain', SUI: 'sui', TON: 'ton', ARB: 'arbitrum', OP: 'optimism',
  };
  if (cryptoSymbols.includes(base)) {
    return (
      <div className={cn(dimensions[size], "rounded-full border border-[#E4E4E4] bg-white p-0.5 shadow-sm overflow-hidden flex items-center justify-center shrink-0", className)}>
        <img 
          src={`https://cdn.jsdelivr.net/npm/simple-icons@v13/icons/${officialCryptoSlugs[base]}.svg`}
          alt={base}
          className="w-full h-full object-cover"
          onError={(e) => {
            (e.target as HTMLImageElement).style.display = 'none';
          }}
        />
      </div>
    );
  }

  // 4. STOCK BRANDS (Circular logos)
  const stockMap: Record<string, string> = {
    'AAPL': 'apple',
    'TSLA': 'tesla',
    'NVDA': 'nvidia',
    'AMZN': 'amazon',
    'MSFT': 'microsoft',
    'GOOGL': 'google',
    'META': 'meta'
  };

  if (stockMap[base]) {
    return (
      <div className={cn(dimensions[size], "rounded-full border border-[#E4E4E4] bg-white flex items-center justify-center p-1.5 shadow-sm shrink-0", className)}>
        <img 
          src={`https://cdn.simpleicons.org/${stockMap[base]}`}
          alt={base}
          className="w-full h-full object-contain grayscale opacity-80"
        />
      </div>
    );
  }

  // 5. FOREX FLAGS (TradingView signature Overlapping Style)
  if (quote && quote.length === 3) {
    const iconSizeClass = size === 'lg' ? 'w-8 h-8' : size === 'md' ? 'w-6 h-6' : 'w-4 h-4';
    return (
      <div className={cn("relative flex items-center shrink-0", dimensions[size], className)}>
        {/* Base Currency Flag (Top Left) */}
        <div className={cn(
          iconSizeClass, 
          "absolute top-0 left-0 rounded-full border border-white shadow-sm overflow-hidden bg-[#F7F7F5] flex items-center justify-center z-20"
        )}>
          {!img1Error && getFlagCode(base) ? (
            <img
              src={`https://flagcdn.com/w80/${getFlagCode(base)}.png`}
              alt={`${base} flag`}
              loading="lazy"
              decoding="async"
              className="w-full h-full object-cover"
              onError={() => setImg1Error(true)}
            />
          ) : (
            <span className="text-[6px] font-bold text-[#6B7280]">{base.substring(0, 2)}</span>
          )}
        </div>
        {/* Quote Currency Flag (Bottom Right) */}
        <div className={cn(
          iconSizeClass, 
          "absolute bottom-0 right-0 rounded-full border border-white shadow-sm overflow-hidden bg-[#F7F7F5] flex items-center justify-center z-10"
        )}>
          {!img2Error && getFlagCode(quote) ? (
            <img
              src={`https://flagcdn.com/w80/${getFlagCode(quote)}.png`}
              alt={`${quote} flag`}
              loading="lazy"
              decoding="async"
              className="w-full h-full object-cover opacity-80"
              onError={() => setImg2Error(true)}
            />
          ) : (
            <span className="text-[6px] font-bold text-[#6B7280]">{quote.substring(0, 2)}</span>
          )}
        </div>
      </div>
    );
  }

  // FINAL FALLBACK
  return (
    <div className={cn(dimensions[size], "rounded-full bg-[#0A0A0A] text-white flex items-center justify-center text-[8px] md:text-[10px] font-mono font-bold shadow-sm shrink-0 uppercase", className)}>
      {base.substring(0, 2)}
    </div>
  );
};