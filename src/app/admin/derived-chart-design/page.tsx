'use client';

import { useEffect, useState } from "react";
import { useUser } from "@/firebase";
import { authFetch } from "@/app/lib/auth-fetch";
import AuthedLayout from "@/components/layout/AuthedLayout";
import { Card } from "@/components/ui/card";
import { DERIVED_CHART_DESIGNS, DEFAULT_DERIVED_CHART_APPEARANCE } from "@/app/lib/derived-chart-appearance";
import type { DerivedChartDesignId } from "@/app/lib/derived-chart-appearance";
import { Check, Loader2, Monitor, RefreshCw, Save, Smartphone } from "lucide-react";

function ChartPreview({ designId }: { designId: DerivedChartDesignId }) {
  const design = DERIVED_CHART_DESIGNS[designId];
  const dark = design.theme === "dark";
  const grid = dark ? "#263746" : "#E8EDF4";
  const muted = dark ? "#A7B4C2" : "#777477";
  const candleData: [number, number, number, number, number][] = [
    [48, 108, 91, 121, 78], [83, 95, 104, 116, 82], [118, 103, 88, 112, 75],
    [153, 88, 77, 101, 65], [188, 82, 96, 108, 70], [223, 96, 74, 105, 62],
    [258, 72, 83, 97, 55], [293, 84, 66, 93, 54], [328, 65, 53, 78, 42],
    [363, 54, 70, 86, 45], [398, 68, 49, 80, 39],
  ];
  return (
    <div className={`overflow-hidden border ${dark ? "border-[#344454]" : "border-[#E7E3E0]"} ${design.surfaceClass}`}>
      <div className={`flex items-center justify-between border-b px-3 py-2 ${dark ? "border-[#344454]" : "border-[#E7E3E0]"}`}>
        <div><p className="text-[9px] font-bold tracking-wide" style={{ color: design.accent }}>VOLATILITY 75 INDEX</p><p className="mt-0.5 font-mono text-[13px] font-bold" style={{ color: dark ? "#F8F4EF" : "#191719" }}>42,681.24</p></div>
        <span className="text-[8px] font-semibold" style={{ color: "#F36B0B" }}>DESIGN PREVIEW</span>
      </div>
      <div className="p-2">
        <svg viewBox="0 0 450 150" role="img" aria-label={design.label + " chart design preview"} className="h-[150px] w-full">
          {[30,60,90,120].map(y=><g key={y}><line x1="20" x2="425" y1={y} y2={y} stroke={grid} strokeDasharray="3 5"/><text x="428" y={y+3} fill={muted} fontSize="7" textAnchor="end">{(43-y/10).toFixed(1)}k</text></g>)}
          {design.chartType === "line" ? <><polyline points={candleData.map(([x,o,c])=>x+","+c).join(" ")} fill="none" stroke={design.accent} strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round"/><path d={`M ${candleData.map(([x,,c])=>x+","+c).join(" L ")} L 398 138 L 48 138 Z`} fill={design.accent} opacity=".08"/></> :
            candleData.map(([x,o,c,h,l],i)=><g key={x}><line x1={x} x2={x} y1={h} y2={l} stroke={c>=o?"#F36B0B":"#D04444"} strokeWidth="1.5"/><rect x={x-5} y={Math.min(o,c)} width="10" height={Math.max(3,Math.abs(c-o))} fill={c>=o?"#F36B0B":"#D04444"}/></g>)}
          <line x1="20" x2="425" y1="74" y2="74" stroke={design.accent} strokeDasharray="4 3"/><text x="24" y="69" fill={design.accent} fontSize="8">LAST PRICE</text>
          <text x="20" y="147" fill={muted} fontSize="7">09:00</text><text x="210" y="147" fill={muted} fontSize="7">12:00</text><text x="410" y="147" fill={muted} fontSize="7" textAnchor="end">15:00</text>
        </svg>
      </div>
      <div className={`flex items-center justify-between border-t px-3 py-2 text-[8px] ${dark ? "border-[#344454]" : "border-[#E7E3E0]"}`} style={{ color: muted }}><span>{design.chartType === "line" ? "LINE · PRICE" : "CANDLESTICK · OHLC"}</span><span>Sample preview · not live prices</span></div>
    </div>
  );
}

export default function AdminDerivedChartDesignPage() {
  const { user, loading: authLoading } = useUser();
  const [enabled, setEnabled] = useState(DEFAULT_DERIVED_CHART_APPEARANCE.enabled);
  const [designId, setDesignId] = useState<DerivedChartDesignId>(DEFAULT_DERIVED_CHART_APPEARANCE.designId);
  const [published, setPublished] = useState({ enabled: DEFAULT_DERIVED_CHART_APPEARANCE.enabled, designId: DEFAULT_DERIVED_CHART_APPEARANCE.designId });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [previewMode, setPreviewMode] = useState<"desktop" | "mobile">("desktop");

  const load = async () => {
    if (!user) return;
    setLoading(true); setError("");
    try {
      const response = await authFetch(user, "/api/admin/derived-chart-appearance");
      const data = await response.json();
      if (!response.ok) throw new Error(data?.error || "Chart settings could not be loaded.");
      const next = { enabled: data.enabled === true, designId: (data.designId in DERIVED_CHART_DESIGNS ? data.designId : DEFAULT_DERIVED_CHART_APPEARANCE.designId) as DerivedChartDesignId };
      setEnabled(next.enabled); setDesignId(next.designId); setPublished(next);
    } catch (err) { setError(err instanceof Error ? err.message : "Chart settings could not be loaded."); }
    finally { setLoading(false); }
  };

  useEffect(() => {
    if (authLoading) return;
    if (user) void load();
    else { setLoading(false); setError("Sign in with an administrator account and complete PIN verification."); }
  }, [user?.uid, authLoading]);

  const publish = async () => {
    if (!user || saving) return;
    setSaving(true); setError(""); setNotice("");
    try {
      const response = await authFetch(user, "/api/admin/derived-chart-appearance", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ enabled, designId }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data?.error || "Chart design could not be published.");
      setPublished({ enabled: data.enabled === true, designId: data.designId });
      setNotice("Derived chart design published. The trader terminal will use this design the next time the terminal loads.");
    } catch (err) { setError(err instanceof Error ? err.message : "Chart design could not be published."); }
    finally { setSaving(false); }
  };

  const dirty = enabled !== published.enabled || designId !== published.designId;
  const selected = DERIVED_CHART_DESIGNS[designId];

  return (
    <AuthedLayout title="Derived Chart Designs" subtitle="Select, preview and publish the chart presentation used across the Derived terminal">
      <div className="mx-auto max-w-7xl space-y-5 pb-12">
        <Card className="border-[#E7E3E0] bg-white p-5 shadow-sm sm:p-6">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div><p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#777477]">Terminal presentation control</p><h2 className="mt-2 text-base font-semibold text-[#191719]">Derived chart design switch</h2><p className="mt-1 max-w-2xl text-sm leading-6 text-[#777477]">Preview a design before publishing it. This controls chart appearance only; Deriv public market data, quotes, order execution, balances and settlement remain unchanged.</p></div>
            <label className="flex min-h-11 shrink-0 items-center gap-3 border border-[#E7E3E0] px-4 py-2 text-sm font-semibold text-[#191719]"><input type="checkbox" checked={enabled} onChange={e=>setEnabled(e.target.checked)} className="h-4 w-4 accent-[#191719]"/>Enable selected design</label>
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-3 border-t border-[#E7EFE8] pt-4 text-xs">
            <span className={`inline-flex items-center gap-2 font-semibold ${published.enabled ? "text-[#067647]" : "text-[#777477]"}`}><span className={`h-2 w-2 rounded-full ${published.enabled ? "bg-[#12B76A]" : "bg-[#777477]"}`}/>{published.enabled ? "Custom chart design active" : "Default chart presentation active"}</span>
            <span className="text-[#777477]">·</span><span className="text-[#777477]">Published: {DERIVED_CHART_DESIGNS[published.designId].label}</span>
          </div>
        </Card>

        {error && <p role="alert" className="border border-[#FDA29B] bg-[#FEF3F2] p-3 text-sm text-[#B42318]">{error}</p>}
        {notice && <p role="status" className="border border-[#ABEFC6] bg-[#EAF7EB] p-3 text-sm text-[#067647]">{notice}</p>}

        <section className="grid gap-4 lg:grid-cols-3">
          {(Object.keys(DERIVED_CHART_DESIGNS) as DerivedChartDesignId[]).map(id => {
            const item = DERIVED_CHART_DESIGNS[id];
            return <button type="button" key={id} onClick={()=>{setDesignId(id);setNotice("");}} aria-pressed={designId===id} className={`min-w-0 border p-3 text-left transition-colors ${designId===id ? "border-[#F36B0B] ring-1 ring-[#F36B0B]" : "border-[#E7E3E0] hover:border-[#777477]"}`}>
              <div className="mb-3 flex items-start justify-between gap-2"><div><h3 className="text-sm font-semibold text-[#191719]">{item.label}</h3><p className="mt-1 text-xs leading-5 text-[#777477]">{item.description}</p></div>{designId===id&&<Check className="h-4 w-4 shrink-0 text-[#F36B0B]"/>}</div>
              <ChartPreview designId={id}/>
            </button>;
          })}
        </section>

        <Card className="border-[#E7E3E0] bg-white p-4 shadow-sm sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E7EFE8] pb-4">
            <div><p className="text-[10px] font-bold uppercase tracking-wider text-[#777477]">Admin preview</p><h2 className="mt-1 text-sm font-semibold text-[#191719]">{selected.label}</h2><p className="mt-1 text-xs text-[#777477]">Review the selected presentation at desktop and mobile proportions before publishing.</p></div>
            <div className="flex border border-[#E7E3E0] p-1"><button type="button" onClick={()=>setPreviewMode("desktop")} aria-pressed={previewMode==="desktop"} className={`flex min-h-9 items-center gap-2 px-3 text-xs font-semibold ${previewMode==="desktop"?"bg-[#191719] text-white":"text-[#191719]"}`}><Monitor className="h-3.5 w-3.5"/>Desktop</button><button type="button" onClick={()=>setPreviewMode("mobile")} aria-pressed={previewMode==="mobile"} className={`flex min-h-9 items-center gap-2 px-3 text-xs font-semibold ${previewMode==="mobile"?"bg-[#191719] text-white":"text-[#191719]"}`}><Smartphone className="h-3.5 w-3.5"/>Mobile</button></div>
          </div>
          <div className="flex justify-center bg-[#F8F4EF] p-3 sm:p-6">
            <div className={previewMode==="mobile" ? "w-full max-w-[340px]" : "w-full max-w-5xl"}><ChartPreview designId={designId}/></div>
          </div>
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-[#777477]">{dirty ? "Unpublished changes — trader charts are not affected until you publish." : "Preview matches the currently published design."}</p>
            <div className="flex gap-2"><button type="button" onClick={()=>{setEnabled(published.enabled);setDesignId(published.designId);setNotice("");}} disabled={!dirty||saving} className="min-h-10 border border-[#E7E3E0] px-4 text-xs font-semibold text-[#191719] disabled:opacity-50">Discard</button><button type="button" onClick={()=>void publish()} disabled={!dirty||saving||loading} className="inline-flex min-h-10 items-center gap-2 bg-[#191719] px-4 text-xs font-semibold text-white disabled:opacity-50">{saving?<Loader2 className="h-4 w-4 animate-spin"/>:<Save className="h-4 w-4"/>}{saving?"Publishing…":"Publish design"}</button></div>
          </div>
        </Card>
        {loading && <p className="flex items-center gap-2 text-xs text-[#777477]"><RefreshCw className="h-3.5 w-3.5 animate-spin"/>Loading published chart settings…</p>}
      </div>
    </AuthedLayout>
  );
}
