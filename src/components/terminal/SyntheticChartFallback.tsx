'use client';
import React, { useMemo, useState } from 'react';
import { Tick, SyntheticFeedStatus } from '@/app/lib/synthetic/use-synthetic-feed';
import { Instrument } from '@/app/lib/instruments';
import { cn } from '@/app/lib/utils';
import { useTheme } from '@/app/lib/theme-context';
import { Activity, Loader2 } from 'lucide-react';

export interface ContractLine { id: string; price: number; label: string; color: string; }
interface SyntheticChartProps { activeInst: Instrument; ticks: Tick[]; lastTick: Tick | null; loading: boolean; contractLines?: ContractLine[]; onSelectMarket?: (inst: Instrument) => void; feedStatus?: SyntheticFeedStatus; compact?: boolean; showRangeSelector?: boolean; initialRange?: '50'|'100'|'250'|'all'; }
const W=1000, H=360, P={top:24,right:88,bottom:34,left:18};

export default function SyntheticChart({activeInst,ticks,lastTick,loading,contractLines=[],onSelectMarket,feedStatus='connecting',compact=false,showRangeSelector=true,initialRange='100'}:SyntheticChartProps) {
 const [range,setRange]=useState<'50'|'100'|'250'|'all'>(initialRange);
 const { resolvedTheme } = useTheme();
 const isDark = resolvedTheme === 'dark';
 const model=useMemo(()=>{
  const ordered=(ticks||[]).filter(t=>Number.isFinite(t.time)&&Number.isFinite(t.price)&&t.price>0).sort((a,b)=>a.tick-b.tick);
  const selected=range==='all'?ordered:ordered.slice(-Number(range));
  if(!selected.length)return null;
  const values=selected.map(t=>t.price),min=Math.min(...values),max=Math.max(...values);
  const spread=Math.max(max-min,Math.abs(max)*0.00015,0.00001),low=min-spread*.14,high=max+spread*.14;
  const pw=W-P.left-P.right,ph=H-P.top-P.bottom;
  const points=selected.map((t,i)=>({x:P.left+(selected.length===1?pw:i/(selected.length-1)*pw),y:P.top+(high-t.price)/(high-low)*ph,price:t.price,time:t.time}));
  const line=points.map((p,i)=>`${i?'L':'M'} ${p.x.toFixed(2)} ${p.y.toFixed(2)}`).join(' ');
  const area=points.length?`${line} L ${points[points.length-1].x} ${H-P.bottom} L ${points[0].x} ${H-P.bottom} Z`:'';
  const first=points[0],last=points[points.length-1],change=last.price-first.price;
  const fmt=(v:number)=>{const d=new Date(v);return Number.isNaN(d.getTime())?'—':d.toLocaleTimeString([],{hour:'2-digit',minute:'2-digit',second:'2-digit'});};
  return {points,line,area,first,last,min,max,low,high,change,pct:first.price?change/first.price*100:0,levels:Array.from({length:5},(_,i)=>high-(high-low)*i/4),start:fmt(first.time),end:fmt(last.time)};
 },[ticks,range]);
 const y=(price:number)=>model?P.top+(model.high-price)/(model.high-model.low)*(H-P.top-P.bottom):0;
 const positive=(model?.change??0)>=0,price=lastTick?.price??model?.last.price??null;
 return <div className={cn("flex h-full min-h-0 w-full flex-col overflow-hidden bg-white text-[#191719]", !compact && "min-h-[260px]")}>
  <div className={cn("flex shrink-0 items-center justify-between gap-2 border-b border-[#EAF0F7]", compact ? "px-2 py-1.5" : "flex-wrap px-4 py-3 gap-3")}>
   <div className="flex min-w-0 items-center gap-3">
    {!compact && (
      <div className="w-8 h-8 rounded-full bg-[#2D7D34] flex items-center justify-center shrink-0 shadow-sm">
        <span className="text-[10px] font-bold text-white font-mono">{activeInst.symbol.replace(/\D/g, '') || '10'}</span>
      </div>
    )}
    <div className="min-w-0">
      <div className="flex items-center gap-2">
        <h2 className="truncate text-xs font-bold uppercase tracking-widest text-[#2D7D34]">{activeInst.name}</h2>
        <span className={cn('rounded-full px-2 py-0.5 text-[9px] font-bold',loading?'bg-[#FFFAEB] text-[#B54708]':ticks.length?'bg-[#EAF7EB] text-[#2D7D34]':'bg-[#FEF3F2] text-[#B42318]')}>
          {ticks.length && feedStatus==='connected'?'LIVE':loading?'CONNECTING':feedStatus==='unavailable'?'SIGN IN TO CONNECT':feedStatus==='stale'?'RECONNECTING':'STARTING FEED'}
        </span>
      </div>
      {!compact && <p className="mt-0.5 text-[10px] text-[#2D7D34] font-bold uppercase tracking-widest">Synthetic Node v4.2</p>}
    </div>
   </div>
   <div className="flex items-center gap-3">{model&&!compact&&<div className="hidden text-right sm:block"><p className="font-mono text-sm font-bold">{model.last.price.toFixed(2)}</p><p className={cn('text-[10px] font-semibold',positive?'text-[#2D7D34]':'text-[#C43D3D]')}>{positive?'+':''}{model.change.toFixed(2)} ({model.pct.toFixed(2)}%)</p></div>}{showRangeSelector && <div className="flex rounded-lg border border-[#E4EAF4] bg-[#F8FAFD] p-0.5" aria-label="Chart range">{(['50','100','250','all'] as const).map(v=><button key={v} type="button" onClick={()=>setRange(v)} className={cn('rounded-md px-2 py-1.5 text-[9px] font-semibold',range===v?'bg-white text-[#2D7D34] shadow-sm':'text-[#777477] hover:text-[#191719]')}>{v==='all'?'ALL':v}</button>)}</div>}</div>
  </div>
  <div className="relative min-h-0 flex-1 px-2 py-2">{model?<svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" role="img" aria-label={`Built-in live line chart for ${activeInst.name}`} className="h-full w-full overflow-visible">
   <defs><linearGradient id="varban-derived-fill" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stopColor="#2D7D34" stopOpacity=".18"/><stop offset="100%" stopColor="#2D7D34" stopOpacity=".01"/></linearGradient></defs>
   {model.levels.map((v,i)=><g key={i}><line x1={P.left} x2={W-P.right} y1={y(v)} y2={y(v)} stroke={isDark ? '#1E3044' : '#EAF0F7'} strokeDasharray="4 6"/><text x={W-P.right+10} y={y(v)+4} fill={isDark ? '#8FA3B8' : '#777477'} fontSize="11" fontFamily="monospace">{v.toFixed(2)}</text></g>)}
   {contractLines.map(l=><g key={l.id}><line x1={P.left} x2={W-P.right} y1={y(l.price)} y2={y(l.price)} stroke={l.color||'#D97706'} strokeDasharray="5 4" strokeWidth="1.5"/><text x={P.left+6} y={y(l.price)-6} fill={l.color||'#D97706'} fontSize="10">{l.label}</text></g>)}
   <path d={model.area} fill="url(#varban-derived-fill)"/><path d={model.line} fill="none" stroke="#F36B0B" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke"/>
   <line x1={model.last.x} x2={W-P.right} y1={model.last.y} y2={model.last.y} stroke="#F36B0B" strokeDasharray="3 4" opacity=".6"/><circle cx={model.last.x} cy={model.last.y} r="5" fill={isDark ? '#101B28' : 'white'} stroke="#F36B0B" strokeWidth="3" vectorEffect="non-scaling-stroke"/>
   <text x={P.left} y={H-8} fill={isDark ? '#8FA3B8' : '#777477'} fontSize="11">{model.start}</text><text x={W-P.right} y={H-8} textAnchor="end" fill={isDark ? '#8FA3B8' : '#777477'} fontSize="11">{model.end}</text>
   {price!==null&&<g><rect x={W-P.right+4} y={Math.max(P.top,Math.min(H-P.bottom-22,model.last.y-11))} width="78" height="22" rx="5" fill="#2D7D34"/><text x={W-P.right+43} y={Math.max(P.top+15,Math.min(H-P.bottom-7,model.last.y+4))} fill="white" textAnchor="middle" fontSize="11" fontWeight="bold">{price.toFixed(2)}</text></g>}
  </svg>:<div className="flex h-full min-h-[220px] flex-col items-center justify-center px-6 text-center">{loading?<Loader2 className="mb-3 h-7 w-7 animate-spin text-[#2D7D34]"/>:<Activity className="mb-3 h-7 w-7 text-[#777477]"/>}<p className="text-sm font-semibold text-[#191719]">{loading?'Connecting to the synthetic engine':feedStatus==='unavailable'?'Sign in to connect to the market feed':feedStatus==='stale'?'Reconnecting to the synthetic engine':'Starting the synthetic price algorithm'}</p><p className="mt-1 max-w-xs text-[11px] leading-5 text-[#777477]">The server calculates shared market ticks and the chart will populate as soon as the feed responds.</p></div>}</div>
  {!compact && <div className="flex items-center justify-between border-t border-[#F8F4EF] px-4 py-2 text-[9px] text-[#777477]"><span>VARBAN · BUILT-IN PRICE CHART</span><span>{ticks.length} price updates</span></div>}
 </div>;
}
