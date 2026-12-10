"use client";
import { useEffect, useMemo, useState } from "react";
import AuthedLayout from "@/components/layout/AuthedLayout";
import { useUser } from "@/firebase";
import { authFetch } from "@/app/lib/auth-fetch";
import { Mail, Send, Search, Users, Loader2 } from "lucide-react";
type Recipient = { uid: string; email: string; name: string; role: string };
export default function AdminEmailCenterPage() {
  const { user } = useUser();
  const [recipients,setRecipients] = useState<Recipient[]>([]);
  const [selected,setSelected] = useState<string[]>([]);
  const [subject,setSubject] = useState("");
  const [message,setMessage] = useState("");
  const [search,setSearch] = useState("");
  const [loading,setLoading] = useState(true);
  const [sending,setSending] = useState(false);
  const [notice,setNotice] = useState("");
  const [error,setError] = useState("");
  useEffect(()=>{ if(!user){setLoading(false);return;} let active=true; (async()=>{try{const r=await authFetch(user,"/api/admin/email-center",{cache:"no-store"});const d=await r.json();if(!r.ok)throw new Error(d.error||"Could not load recipients.");if(active)setRecipients(Array.isArray(d.recipients)?d.recipients:[]);}catch(e){if(active)setError(e instanceof Error?e.message:"Could not load recipients.");}finally{if(active)setLoading(false);}})();return()=>{active=false;};},[user]);
  const visible=useMemo(()=>recipients.filter(r=>(r.name+" "+r.email+" "+r.role).toLowerCase().includes(search.toLowerCase())),[recipients,search]);
  const toggleGroup=(role:string)=>{const ids=recipients.filter(r=>role==="all"||(role==="staff"?r.role.toLowerCase()!=="trader":r.role.toLowerCase()==="trader")).map(r=>r.uid);setSelected(old=>{const all=ids.every(id=>old.includes(id));return all?old.filter(id=>!ids.includes(id)):[...new Set([...old,...ids])];});};
  const send=async()=>{if(!user||sending)return;setSending(true);setNotice("");setError("");try{const r=await authFetch(user,"/api/admin/email-center",{method:"POST",body:JSON.stringify({recipientIds:selected,subject,message})});const d=await r.json();if(!r.ok)throw new Error(d.error||"Email delivery failed.");setNotice("Email delivery completed: "+d.sent+" sent, "+d.failed+" failed.");if(d.failed===0){setSubject("");setMessage("");setSelected([]);}}catch(e){setError(e instanceof Error?e.message:"Email delivery failed.");}finally{setSending(false);}};
  return <AuthedLayout title="Email Centre" subtitle="Transactional communications and controlled audience messaging"><div className="mx-auto max-w-6xl space-y-5">
    <div className="grid gap-3 sm:grid-cols-3">{[{label:"All accounts",role:"all"},{label:"Staff & administrators",role:"staff"},{label:"Clients",role:"clients"}].map(x=><button key={x.role} onClick={()=>toggleGroup(x.role)} className="border border-[#E7E3E0] bg-white p-4 text-left hover:border-[#191719]"><Users className="mb-2 h-4 w-4"/><span className="block text-xs font-bold">{x.label}</span><span className="text-[10px] text-[#777477]">Select or deselect group</span></button>)}</div>
    <div className="grid gap-5 lg:grid-cols-[1.1fr_.9fr]">
      <section className="border border-[#E7E3E0] bg-white p-4 sm:p-5">
        <div className="mb-4 flex items-center justify-between"><h2 className="text-sm font-bold">Recipients</h2><span className="text-xs text-[#777477]">{selected.length} selected</span></div>
        <div className="relative mb-3"><Search className="absolute left-3 top-3 h-4 w-4 text-[#777477]"/><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search name, email or role" className="w-full border border-[#E7E3E0] py-2.5 pl-9 pr-3 text-xs"/></div>
        <div className="max-h-[440px] space-y-1 overflow-y-auto">
          {loading ? <p className="p-5 text-xs text-[#777477]">Loading recipient directory…</p> : visible.length ? visible.map(r => <label key={r.uid} className="flex cursor-pointer items-center gap-3 border-b border-[#F0F0F0] px-2 py-3"><input type="checkbox" checked={selected.includes(r.uid)} onChange={e=>setSelected(old=>e.target.checked?[...old,r.uid]:old.filter(id=>id!==r.uid))} className="h-4 w-4"/><span className="min-w-0 flex-1"><span className="block truncate text-xs font-semibold">{r.name}</span><span className="block truncate text-[10px] text-[#777477]">{r.email}</span></span><span className="text-[9px] uppercase text-[#777477]">{r.role}</span></label>) : <p className="p-5 text-xs text-[#777477]">No matching accounts.</p>}
        </div>
      </section>
      <section className="h-fit space-y-4 border border-[#E7E3E0] bg-white p-4 sm:p-5"><div className="flex items-center gap-2"><Mail className="h-4 w-4"/><h2 className="text-sm font-bold">Compose email</h2></div><label className="block"><span className="mb-1 block text-[10px] font-bold uppercase text-[#777477]">Subject</span><input value={subject} onChange={e=>setSubject(e.target.value)} maxLength={180} className="w-full border border-[#E7E3E0] p-3 text-xs" placeholder="Important account update"/></label><label className="block"><span className="mb-1 block text-[10px] font-bold uppercase text-[#777477]">Message</span><textarea value={message} onChange={e=>setMessage(e.target.value)} maxLength={10000} rows={10} className="w-full resize-y border border-[#E7E3E0] p-3 text-xs leading-relaxed" placeholder="Write your message…"/></label><p className="text-[10px] leading-relaxed text-[#777477]">Each recipient receives a separate email. Recipient addresses are not exposed to other recipients. Maximum 100 accounts per send. Larger audiences must be sent in separate campaigns.</p>{error&&<p role="alert" className="border border-red-200 bg-red-50 p-3 text-xs text-red-700">{error}</p>}{notice&&<p role="status" className="border border-green-200 bg-green-50 p-3 text-xs text-green-800">{notice}</p>}<button disabled={sending||selected.length===0||selected.length>100||!subject.trim()||!message.trim()} onClick={send} className="flex min-h-12 w-full items-center justify-center gap-2 bg-[#191719] px-4 text-xs font-bold uppercase tracking-wider text-white disabled:opacity-40">{sending?<Loader2 className="h-4 w-4 animate-spin"/>:<Send className="h-4 w-4"/>}{sending?"Sending…":"Send to "+selected.length+" recipient(s)"}</button></section>
    </div>
  </div></AuthedLayout>;
}
