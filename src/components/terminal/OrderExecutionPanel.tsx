'use client';

/**
 * @fileOverview Institutional Order Execution Panel.
 * High-density form for Market, Limit, and Stop orders.
 * White theme overhaul.
 */

import React, { useState, useMemo } from 'react';
import OrderConfirmationDialog from './OrderConfirmationDialog';
import { Instrument } from '@/app/lib/instruments';
import { cn } from '@/app/lib/utils';
import { useTranslation } from '@/app/lib/i18n-context';
import { 
  ArrowUpDown, 
  Settings2,
  ShieldCheck,
  ChevronDown,
  X,
  Loader2
} from 'lucide-react';

interface OrderExecutionPanelProps {
  instrument: Instrument;
  lastTick: any;
  balance: number;
  accountMode: 'REAL' | 'DEMO';
  onExecute: (params: any) => any;
}

type OrderTab = 'ORDER' | 'DOM';
type OrderType = 'MARKET' | 'LIMIT' | 'STOP';
type Side = 'BUY' | 'SELL';

export default function OrderExecutionPanel({ 
  instrument, 
  lastTick, 
  balance, 
  accountMode,
  onExecute 
}: OrderExecutionPanelProps) {
  const { formatNumber } = useTranslation();
  const [activeTab, setActiveTab] = useState<OrderTab>('ORDER');
  const [side, setSide] = useState<Side>('BUY');
  const [orderType, setOrderType] = useState<OrderType>('MARKET');
  const [amount, setAmount] = useState<number>(100);
  const [limitPrice, setLimitPrice] = useState<string>('');
  
  const [useTP, setUseTP] = useState(false);
  const [tpPrice, setTpPrice] = useState('');
  const [useSL, setUseSL] = useState(false);
  const [slPrice, setSlPrice] = useState('');
  
  const [isProcessing, setIsProcessing] = useState(false);
  const [isConfirmOpen, setIsConfirmOpen] = useState(false);
  const [executionError, setExecutionError] = useState<string | null>(null);

  const price = lastTick?.price || 0;
  const bid = price - (price * 0.0001);
  const ask = price + (price * 0.0001);
  const spread = (ask - bid).toFixed(2);

  const handleExecute = () => {
    if (!Number.isFinite(amount) || amount <= 0 || amount > balance) {
      setExecutionError(amount > balance ? 'Your available balance is too low for this amount.' : 'Enter a valid order amount.');
      return;
    }
    if (orderType !== 'MARKET' && (!Number.isFinite(parseFloat(limitPrice)) || parseFloat(limitPrice) <= 0)) {
      setExecutionError('Enter a valid target price before continuing.');
      return;
    }
    setExecutionError(null);
    setIsConfirmOpen(true);
  };

  const confirmExecute = async () => {
    if (isProcessing) return;
    setIsProcessing(true);
    setExecutionError(null);
    try {
      const result = await onExecute({
        symbol: instrument.symbol,
        side,
        mode: orderType === 'MARKET' ? 'SPOT' : 'LIMIT',
        amount,
        entryPrice: orderType === 'MARKET' ? (side === 'BUY' ? ask : bid) : parseFloat(limitPrice),
        sl: useSL ? parseFloat(slPrice) : undefined,
        tp: useTP ? parseFloat(tpPrice) : undefined,
        isDemo: accountMode === 'DEMO'
      });
      if (result && result.ok === false) {
        setExecutionError(result.error || 'We could not place this order.');
      } else {
        setIsConfirmOpen(false);
      }
    } catch (error) {
      setExecutionError(error instanceof Error ? error.message : 'We could not place this order.');
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="h-full flex flex-col bg-white text-[#172B45] border-l border-[#DDE8DF]">
      {/* PANEL HEADER */}
      <div className="h-10 px-4 border-b border-[#DDE8DF] flex items-center justify-between shrink-0 bg-[#F0F8F2]">
        <div className="flex items-center space-x-2">
          <div className="w-5 h-5 bg-[#2D7D34] rounded-sm flex items-center justify-center">
            <span className="text-[8px] font-bold font-mono text-white">75</span>
          </div>
          <span className="text-[10px] font-bold uppercase tracking-widest">{instrument.symbol}</span>
        </div>
        <div className="flex items-center space-x-2">
          <button className="p-1 hover:text-[#2D7D34]"><ChevronDown className="w-3.5 h-3.5" /></button>
          <button className="p-1 hover:text-[#C43D3D]"><X className="w-3.5 h-3.5" /></button>
        </div>
      </div>

      {/* MODE TABS */}
      <div className="grid grid-cols-2 h-9 border-b border-[#DDE8DF] shrink-0">
        {(['ORDER', 'DOM'] as OrderTab[]).map(tab => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={cn(
              "text-[9px] font-bold uppercase tracking-widest transition-all",
              activeTab === tab ? "bg-white text-[#2D7D34] border-b-2 border-[#2D7D34]" : "text-[#788596] hover:bg-[#F0F8F2]"
            )}
          >
            {tab}
          </button>
        ))}
      </div>

      <div className="flex-grow overflow-y-auto no-scrollbar p-5 space-y-6">
        {/* QUOTE SECTION */}
        <div className="grid grid-cols-2 gap-px bg-[#DDE8DF] border border-[#DDE8DF] rounded-sm overflow-hidden shadow-sm">
          <div className="bg-white p-4 text-center">
            <span className="text-[8px] font-bold text-[#788596] uppercase block mb-1">Sell</span>
            <span className="text-sm font-mono font-bold text-[#C43D3D]">{bid.toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
          </div>
          <div className="bg-white p-4 text-center">
            <span className="text-[8px] font-bold text-[#788596] uppercase block mb-1">Buy</span>
            <span className="text-sm font-mono font-bold text-[#2D7D34]">{ask.toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
          </div>
        </div>
        <div className="text-center">
           <span className="text-[8px] font-bold text-[#788596] uppercase tracking-widest">Spread: {spread}</span>
        </div>

        {/* ORDER TYPE TABS */}
        <div className="flex border-b border-[#DDE8DF]">
           {(['MARKET', 'LIMIT', 'STOP'] as OrderType[]).map(type => (
             <button
              key={type}
              onClick={() => setOrderType(type)}
              className={cn(
                "flex-1 py-2 text-[9px] font-bold uppercase tracking-widest border-b-2 transition-all",
                orderType === type ? "border-[#2D7D34] text-[#2D7D34] bg-[#2D7D34]/5" : "border-transparent text-[#788596] hover:bg-[#F0F8F2]"
              )}
             >
               {type}
             </button>
           ))}
        </div>

        {/* ORDER FORM */}
        <div className="space-y-4">
          {orderType !== 'MARKET' && (
            <div className="space-y-1.5">
              <label className="text-[9px] font-bold text-[#788596] uppercase tracking-widest">Target Price</label>
              <div className="relative">
                <input 
                  type="number" 
                  value={limitPrice}
                  onChange={e => setLimitPrice(e.target.value)}
                  placeholder={price.toFixed(2)}
                  className="w-full bg-[#F0F8F2] border border-[#DDE8DF] p-3 text-xs font-mono font-bold outline-none focus:border-[#2D7D34]"
                />
                <button className="absolute right-3 top-1/2 -translate-y-1/2 text-[#788596]"><ArrowUpDown className="w-3 h-3" /></button>
              </div>
            </div>
          )}

          <div className="space-y-1.5">
            <div className="flex justify-between items-end">
              <label className="text-[9px] font-bold text-[#788596] uppercase tracking-widest">Trade Units</label>
              <span className="text-[8px] text-[#788596] uppercase">Max {balance.toFixed(0)} USD</span>
            </div>
            <div className="relative">
              <input 
                type="number" 
                value={amount}
                onChange={e => setAmount(parseFloat(e.target.value))}
                className="w-full bg-[#F0F8F2] border border-[#DDE8DF] p-3 text-xs font-mono font-bold outline-none focus:border-[#2D7D34]"
              />
              <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[9px] font-bold text-[#788596] uppercase">USD</span>
            </div>
          </div>

          {/* EXITS SECTION */}
          <div className="space-y-4 pt-4 border-t border-[#DDE8DF]">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold uppercase text-[#172B45] tracking-widest">Exits</span>
              <Settings2 className="w-3.5 h-3.5 text-[#788596]" />
            </div>

            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-[9px] font-bold uppercase text-[#788596]">Take Profit</span>
                <button 
                  onClick={() => setUseTP(!useTP)}
                  className={cn("w-6 h-3 rounded-full relative transition-all", useTP ? "bg-[#2D7D34]" : "bg-[#DDE8DF]")}
                >
                  <div className={cn("w-2 h-2 bg-white rounded-full absolute top-0.5 transition-all", useTP ? "right-0.5" : "left-0.5")}></div>
                </button>
              </div>
              {useTP && (
                <input 
                  type="number" 
                  value={tpPrice}
                  onChange={e => setTpPrice(e.target.value)}
                  placeholder="Target Price"
                  className="w-full bg-[#F0F8F2] border border-[#DDE8DF] p-2.5 text-[10px] font-mono outline-none"
                />
              )}

              <div className="flex items-center justify-between">
                <span className="text-[9px] font-bold uppercase text-[#788596]">Stop Loss</span>
                <button 
                  onClick={() => setUseSL(!useSL)}
                  className={cn("w-6 h-3 rounded-full relative transition-all", useSL ? "bg-[#C43D3D]" : "bg-[#DDE8DF]")}
                >
                  <div className={cn("w-2 h-2 bg-white rounded-full absolute top-0.5 transition-all", useSL ? "right-0.5" : "left-0.5")}></div>
                </button>
              </div>
              {useSL && (
                <input 
                  type="number" 
                  value={slPrice}
                  onChange={e => setSlPrice(e.target.value)}
                  placeholder="Exit Price"
                  className="w-full bg-[#F0F8F2] border border-[#DDE8DF] p-2.5 text-[10px] font-mono outline-none"
                />
              )}
            </div>
          </div>
        </div>

        {/* ORDER INFO */}
        <div className="pt-6 border-t border-[#DDE8DF] space-y-3">
          <span className="text-[9px] font-bold text-[#172B45] uppercase tracking-widest block">Order Info</span>
          <div className="space-y-2 text-[9px] font-bold uppercase text-[#788596]">
            <div className="flex justify-between"><span>Leverage</span><span className="text-[#172B45]">1000:1</span></div>
            <div className="flex justify-between"><span>Lot Size</span><span className="text-[#172B45]">1</span></div>
            <div className="flex justify-between"><span>Tick Value</span><span className="text-[#172B45]">0.0001 USD</span></div>
            <div className="flex justify-between"><span>Trade Value</span><span className="text-[#172B45]">{amount.toFixed(1)} USD</span></div>
          </div>
        </div>
      </div>

      {executionError && <p role="alert" className="mx-4 mb-2 rounded-lg border border-[#C43D3D]/30 bg-[#C43D3D]/5 p-3 text-xs font-semibold text-[#C43D3D]">{executionError}</p>}

      {/* EXECUTION BUTTON AREA */}
      <div className="p-4 bg-[#F0F8F2] border-t border-[#DDE8DF] space-y-3">
        <div className="flex gap-2 mb-2">
           <button
            data-trade-action="true"
            onClick={() => setSide('SELL')}
            className={cn(
              "flex-1 py-2 text-[10px] font-bold uppercase tracking-widest transition-all rounded-lg",
              side === 'SELL' ? "bg-[#C43D3D] text-white" : "border border-[#C43D3D] text-[#C43D3D] hover:bg-[#C43D3D]/5"
            )}
           >
             Sell
           </button>
           <button
            data-trade-action="true"
            onClick={() => setSide('BUY')}
            className={cn(
              "flex-1 py-2 text-[10px] font-bold uppercase tracking-widest transition-all rounded-lg",
              side === 'BUY' ? "bg-[#2D7D34] text-white" : "border border-[#2D7D34] text-[#2D7D34] hover:bg-[#2D7D34]/5"
            )}
           >
             Buy
           </button>
        </div>

        <button 
          onClick={handleExecute}
          disabled={isProcessing}
          className={cn(
            "w-full p-4 flex flex-col items-center justify-center space-y-1 transition-all active:scale-95 shadow-lg rounded-xl",
            side === 'BUY' ? "bg-[#2D7D34] text-white" : "bg-[#C43D3D] text-white",
            isProcessing && "opacity-50 pointer-events-none"
          )}
        >
          {isProcessing ? (
            <Loader2 className="w-5 h-5 animate-spin" />
          ) : (
            <>
              <span className="text-xs font-bold uppercase tracking-widest">{side}</span>
              <span className="text-[10px] font-mono font-bold opacity-90 truncate max-w-full">
                {amount} {instrument.symbol} @ {orderType === 'MARKET' ? (side === 'BUY' ? ask : bid).toFixed(2) : (parseFloat(limitPrice) || 0).toFixed(2)} {orderType}
              </span>
            </>
          )}
        </button>

        <div className="flex items-center justify-center gap-2 pt-1 opacity-50">
           <ShieldCheck className="w-3 h-3 text-[#2D7D34]" />
           <span className="text-[8px] font-bold uppercase tracking-widest text-[#788596]">Handshake Verified</span>
        </div>
      </div>
      <OrderConfirmationDialog
        open={isConfirmOpen}
        side={side}
        instrument={instrument.symbol}
        amount={`${formatNumber(amount, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
        orderType={`${orderType} order`}
        details={[
          { label: 'Estimated entry', value: (orderType === 'MARKET' ? (side === 'BUY' ? ask : bid) : parseFloat(limitPrice)).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 5 }) },
          { label: 'Account', value: accountMode === 'REAL' ? 'Live account' : 'Practice account' },
          ...(useSL && Number.isFinite(parseFloat(slPrice)) ? [{ label: 'Stop loss', value: parseFloat(slPrice).toLocaleString() }] : []),
          ...(useTP && Number.isFinite(parseFloat(tpPrice)) ? [{ label: 'Take profit', value: parseFloat(tpPrice).toLocaleString() }] : []),
        ]}
        isProcessing={isProcessing}
        onCancel={() => { if (!isProcessing) setIsConfirmOpen(false); }}
        onConfirm={() => { void confirmExecute(); }}
      />
    </div>
  );
}
