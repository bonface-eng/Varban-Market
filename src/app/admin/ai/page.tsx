'use client';

/**
 * @fileOverview AI Command Center (Admin).
 * View all conversations, settings, and handle Human Takeover.
 */

import React, { useState, useMemo, useEffect } from 'react';
import AuthedLayout from "@/components/layout/AuthedLayout";
import { Card } from "@/components/ui/card";
import { 
  Sparkles, 
  MessageSquare, 
  User, 
  Power, 
  Settings, 
  ShieldCheck, 
  Search, 
  Loader2, 
  ArrowRight,
  Send,
  Lock,
  Pause,
  Play
} from "lucide-react";
import { useFirestore, useUser, useCollection, useDoc } from "@/firebase";
import { 
  collection, 
  query, 
  orderBy, 
  limit, 
  doc, 
  updateDoc, 
  serverTimestamp, 
  setDoc,
  writeBatch
} from "firebase/firestore";
import { cn } from "@/app/lib/utils";
import { useTranslation } from "@/app/lib/i18n-context";
import { authFetch } from "@/app/lib/auth-fetch";

interface Conversation {
  id: string;
  userId: string;
  userName: string;
  lastMessage: string;
  status: 'ai' | 'human' | 'closed';
  updatedAt: any;
}

export default function AdminAICenter() {
  const db = useFirestore();
  const { user: admin } = useUser();
  const { formatDate } = useTranslation();
  
  const [activeTab, setActiveTab] = useState<'CHATS' | 'SETTINGS'>('CHATS');
  const [selectedConvId, setSelectedConvId] = useState<string | null>(null);
  const [adminReply, setAdminReply] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [isTogglingTakeover, setIsTogglingTakeover] = useState(false);
  const [isSavingConfig, setIsSavingConfig] = useState(false);
  const [actionNotice, setActionNotice] = useState<{ kind: "success" | "error"; text: string } | null>(null);

  // 1. Conversations List
  const convsQuery = useMemo(() => {
    if (!db) return null;
    return query(collection(db, "conversations"), orderBy("updatedAt", "desc"), limit(20));
  }, [db]);
  const { data: conversations, loading: convsLoading } = useCollection<Conversation>(convsQuery);

  // 2. Active Chat Messages
  const messagesQuery = useMemo(() => {
    if (!db || !selectedConvId) return null;
    return query(collection(db, `conversations/${selectedConvId}/messages`), orderBy("timestamp", "asc"), limit(50));
  }, [db, selectedConvId]);
  const { data: messages } = useCollection<any>(messagesQuery);

  // 3. AI Config
  const { data: aiConfig, loading: configLoading } = useDoc<any>(db, "settings/ai_config");
  const [configForm, setForm] = useState({
    systemPrompt: "",
    enabled: true
  });

  useEffect(() => {
    if (aiConfig) {
      setForm({
        systemPrompt: aiConfig.systemPrompt || "",
        enabled: aiConfig.enabled ?? true
      });
    }
  }, [aiConfig]);

  const selectedConv = conversations.find(c => c.id === selectedConvId);

  const recordAdminAction = async (actionType: string, details: string) => {
    if (!admin) return false;
    try {
      const response = await authFetch(admin, "/api/admin/audit-log", {
        method: "POST",
        body: JSON.stringify({ category: "ai", actionType, details }),
      });
      return response.ok;
    } catch {
      return false;
    }
  };

  const handleSendAdminMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    const content = adminReply.trim();
    if (!content || !selectedConvId || !db || !admin || isSending) return;

    setIsSending(true);
    setActionNotice(null);
    try {
      const messageRef = doc(collection(db, "conversations/" + selectedConvId + "/messages"));
      const conversationRef = doc(db, "conversations", selectedConvId);
      const batch = writeBatch(db);
      batch.set(messageRef, {
        role: "model",
        content,
        timestamp: serverTimestamp(),
        isAdmin: true,
        adminEmail: admin.email,
      });
      batch.update(conversationRef, { lastMessage: content, updatedAt: serverTimestamp() });
      await batch.commit();
      setAdminReply("");
      const audited = await recordAdminAction("AI_MANUAL_REPLY_SENT", "Conversation " + selectedConvId + "; message length " + content.length);
      setActionNotice({ kind: "success", text: audited ? "Manual reply sent." : "Manual reply sent, but its audit event could not be recorded. Contact support before further changes." });
    } catch (error) {
      console.error("Transmission Error:", error);
      setActionNotice({ kind: "error", text: error instanceof Error ? error.message : "The reply could not be sent. No message was committed." });
    } finally {
      setIsSending(false);
    }
  };

  const handleToggleTakeover = async () => {
    if (!selectedConvId || !db || !selectedConv || isTogglingTakeover) return;
    const newStatus = selectedConv.status === "human" ? "ai" : "human";
    setIsTogglingTakeover(true);
    setActionNotice(null);
    try {
      await updateDoc(doc(db, "conversations", selectedConvId), { status: newStatus });
      const audited = await recordAdminAction(newStatus === "human" ? "AI_HUMAN_TAKEOVER_ENABLED" : "AI_HUMAN_TAKEOVER_RELEASED", "Conversation " + selectedConvId);
      setActionNotice({ kind: "success", text: audited ? (newStatus === "human" ? "Human takeover enabled." : "AI mode resumed.") : "Conversation mode changed, but its audit event could not be recorded." });
    } catch (error) {
      console.error("AI takeover update failed:", error);
      setActionNotice({ kind: "error", text: error instanceof Error ? error.message : "Conversation mode could not be changed." });
    } finally {
      setIsTogglingTakeover(false);
    }
  };

  const handleSaveConfig = async () => {
    if (!db || configLoading || isSavingConfig || !configForm.systemPrompt.trim()) return;
    setIsSavingConfig(true);
    setActionNotice(null);
    try {
      await setDoc(doc(db, "settings", "ai_config"), configForm, { merge: true });
      const audited = await recordAdminAction("AI_ENGINE_CONFIG_UPDATED", "Enabled: " + configForm.enabled + "; system prompt length: " + configForm.systemPrompt.length);
      setActionNotice({ kind: "success", text: audited ? "AI configuration saved." : "AI configuration saved, but its audit event could not be recorded." });
    } catch (error) {
      console.error("AI configuration save failed:", error);
      setActionNotice({ kind: "error", text: error instanceof Error ? error.message : "AI configuration could not be saved." });
    } finally {
      setIsSavingConfig(false);
    }
  };

  return (
    <AuthedLayout 
      title="AI Command Center" 
      subtitle="Oversight for generative intelligence and trader assistance"
    >
      <div className="space-y-6 h-[calc(100dvh-180px)] flex flex-col">
        {actionNotice && <p role={actionNotice.kind === "error" ? "alert" : "status"} aria-live="polite" className={cn("border px-4 py-3 text-xs font-semibold", actionNotice.kind === "error" ? "border-[#C43D3D]/30 bg-[#C43D3D]/5 text-[#C43D3D]" : "border-[#35B83A]/30 bg-[#35B83A]/5 text-[#35B83A]")}>{actionNotice.text}</p>}
        {/* Navigation */}
        <div className="flex border-b border-[#DDE8DF] bg-white shrink-0">
          <button 
            onClick={() => setActiveTab('CHATS')}
            className={cn(
              "px-8 py-4 text-[10px] font-bold uppercase tracking-widest border-b-2 transition-all",
              activeTab === 'CHATS' ? "border-[#35B83A] text-[#35B83A] bg-[#35B83A]/5" : "border-transparent text-[#788596] hover:bg-[#F0F8F2]"
            )}
          >
            Live Conversations
          </button>
          <button 
            onClick={() => setActiveTab('SETTINGS')}
            className={cn(
              "px-8 py-4 text-[10px] font-bold uppercase tracking-widest border-b-2 transition-all",
              activeTab === 'SETTINGS' ? "border-[#35B83A] text-[#35B83A] bg-[#35B83A]/5" : "border-transparent text-[#788596] hover:bg-[#F0F8F2]"
            )}
          >
            AI Engine Settings
          </button>
        </div>

        <div className="flex-grow min-h-0">
          {activeTab === 'CHATS' ? (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 h-full">
              {/* Sidebar: Conv List */}
              <Card className="lg:col-span-4 bg-white border-[#DDE8DF] flex flex-col overflow-hidden shadow-sm">
                <div className="p-4 border-b border-[#F0F8F2] bg-[#F0F8F2]">
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-[#788596]" />
                    <input placeholder="Filter traders..." className="w-full pl-9 py-2 text-[10px] uppercase font-bold border border-[#DDE8DF] bg-white outline-none focus:border-[#35B83A]" />
                  </div>
                </div>
                <div className="flex-grow overflow-y-auto no-scrollbar divide-y divide-[#F0F8F2]">
                  {convsLoading ? (
                    <div className="p-10 text-center"><Loader2 className="w-6 h-6 animate-spin mx-auto text-[#35B83A]" /></div>
                  ) : conversations.length === 0 ? (
                    <div className="p-10 text-center text-[10px] font-bold uppercase text-[#DDE8DF]">No active sessions</div>
                  ) : conversations.map(c => (
                    <button 
                      key={c.id} 
                      onClick={() => setSelectedConvId(c.id)}
                      className={cn(
                        "w-full text-left p-5 transition-all group flex items-start gap-4",
                        selectedConvId === c.id ? "bg-[#35B83A]/5 border-l-4 border-l-[#35B83A]" : "border-l-4 border-l-transparent hover:bg-[#F0F8F2]"
                      )}
                    >
                      <div className="w-10 h-10 rounded-full bg-[#172B45] text-white flex items-center justify-center font-bold text-xs shrink-0">
                        {c.userName.charAt(0)}
                      </div>
                      <div className="flex-grow min-w-0">
                        <div className="flex justify-between items-center mb-1">
                          <span className="text-[10px] font-bold uppercase text-[#172B45] truncate">{c.userName}</span>
                          <span className={cn(
                            "px-1.5 py-0.5 border text-[8px] font-bold uppercase",
                            c.status === 'human' ? "bg-[#C43D3D] text-white border-[#C43D3D]" : "bg-[#35B83A]/10 text-[#35B83A] border-[#35B83A]"
                          )}>
                            {c.status}
                          </span>
                        </div>
                        <p className="text-[11px] text-[#788596] truncate">{c.lastMessage}</p>
                        <span className="text-[8px] text-[#DDE8DF] font-mono block mt-1">{c.updatedAt?.toDate ? formatDate(c.updatedAt.toDate()) : 'Active'}</span>
                      </div>
                    </button>
                  ))}
                </div>
              </Card>

              {/* Main: Chat View */}
              <Card className="lg:col-span-8 bg-white border-[#DDE8DF] flex flex-col overflow-hidden shadow-sm relative">
                {selectedConv ? (
                  <>
                    <div className="p-5 border-b border-[#DDE8DF] bg-[#F0F8F2] flex justify-between items-center">
                      <div className="flex items-center gap-3">
                         <div className="w-8 h-8 rounded-full bg-[#35B83A] text-white flex items-center justify-center font-bold text-[10px]">
                            {selectedConv.userName.charAt(0)}
                         </div>
                         <div>
                            <h4 className="text-[11px] font-bold uppercase text-[#172B45] tracking-tight">{selectedConv.userName}</h4>
                            <span className="text-[8px] text-[#788596] uppercase tracking-widest font-mono">UID: {selectedConv.userId.slice(0,10)}</span>
                         </div>
                      </div>
                      
                      <button 
                        onClick={handleToggleTakeover}
                        disabled={isTogglingTakeover}
                        className={cn(
                          "px-4 py-2 text-[9px] font-bold uppercase tracking-widest flex items-center gap-2 border transition-all",
                          selectedConv.status === 'human' 
                            ? "bg-[#35B83A] text-white border-[#35B83A]" 
                            : "bg-white text-[#C43D3D] border-[#C43D3D] hover:bg-[#C43D3D] hover:text-white"
                        )}
                      >
                        {selectedConv.status === 'human' ? <Play className="w-3 h-3" /> : <Pause className="w-3 h-3" />}
                        <span>{selectedConv.status === 'human' ? "Resume AI Mode" : "Takeover Session"}</span>
                      </button>
                    </div>

                    <div className="flex-grow overflow-y-auto p-6 space-y-4 no-scrollbar bg-[#F0F8F2]/30">
                      {messages?.map((msg: any) => (
                        <div key={msg.id} className={cn(
                          "max-w-[85%] p-4 text-[11px] leading-relaxed border shadow-sm",
                          msg.role === 'user' 
                            ? "ml-auto bg-white border-[#DDE8DF] text-[#172B45]" 
                            : "mr-auto bg-[#35B83A] text-white border-[#35B83A]"
                        )}>
                          {msg.content}
                          {msg.isAdmin && (
                            <div className="mt-2 pt-2 border-t border-white/20 text-[8px] font-bold uppercase opacity-80 flex justify-between">
                              <span>Manual Response</span>
                              <span>{msg.adminEmail}</span>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>

                    <div className="p-4 border-t border-[#DDE8DF] bg-white">
                      <form onSubmit={handleSendAdminMessage} className="relative">
                        <input 
                          disabled={selectedConv.status !== 'human'}
                          value={adminReply}
                          onChange={e => setAdminReply(e.target.value)}
                          placeholder={selectedConv.status === 'human' ? "Type manual response..." : "Human Mode required for manual response"}
                          className="w-full p-4 pr-12 border-2 border-[#172B45] text-xs font-bold outline-none focus:border-[#35B83A] disabled:opacity-20 disabled:grayscale"
                        />
                        <button 
                          disabled={!adminReply.trim() || isSending || selectedConv.status !== 'human'}
                          className="absolute right-4 top-1/2 -translate-y-1/2 text-[#35B83A] disabled:opacity-20"
                        >
                          <Send className="w-5 h-5" />
                        </button>
                      </form>
                    </div>
                  </>
                ) : (
                  <div className="h-full flex flex-col items-center justify-center space-y-4 opacity-30 grayscale p-12 text-center">
                     <MessageSquare className="w-16 h-16 text-[#35B83A]" />
                     <div className="space-y-1">
                        <h4 className="text-sm font-bold uppercase tracking-widest text-[#172B45]">Select Conversation</h4>
                        <p className="text-[10px] text-[#788596] max-w-xs mx-auto">Monitor live trader telemetry and handle handovers from this command bridge.</p>
                     </div>
                  </div>
                )}
              </Card>
            </div>
          ) : (
            <div className="max-w-3xl mx-auto space-y-6">
              <Card className="p-8 bg-white border-[#DDE8DF] shadow-sm space-y-8">
                <div className="flex items-center gap-3 border-b border-[#F0F8F2] pb-4">
                  <Settings className="w-5 h-5 text-[#35B83A]" />
                  <h3 className="text-xs font-bold uppercase tracking-widest text-[#172B45]">Universal Engine Personality</h3>
                </div>

                <div className="space-y-4">
                  <div className="flex items-center justify-between p-4 bg-[#F0F8F2] border border-[#DDE8DF]">
                    <div>
                      <span className="text-[10px] font-bold uppercase block text-[#172B45]">AI Node Status</span>
                      <p className="text-[9px] text-[#788596]">Enable or disable the Varban Assistant globally.</p>
                    </div>
                    <button 
                      onClick={() => setForm({...configForm, enabled: !configForm.enabled})}
                      disabled={configLoading || isSavingConfig}
                      className={cn(
                        "p-2 border transition-all",
                        configForm.enabled ? "bg-[#35B83A] text-white border-[#35B83A]" : "bg-[#788596] text-white border-[#788596]"
                      )}
                    >
                      <Power className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="space-y-2">
                    <label className="text-[9px] font-bold text-[#788596] uppercase tracking-widest block">Core System Prompt</label>
                    <textarea 
                      rows={10}
                      value={configForm.systemPrompt}
                      onChange={e => setForm({...configForm, systemPrompt: e.target.value})}
                      className="w-full p-4 border border-[#DDE8DF] bg-[#F0F8F2] text-[11px] font-medium leading-relaxed outline-none focus:border-[#35B83A]"
                      placeholder="You are the Varban Markets AI Assistant..."
                    />
                  </div>
                </div>

                <button 
                  onClick={handleSaveConfig}
                  disabled={configLoading || isSavingConfig || !configForm.systemPrompt.trim()}
                  className="w-full py-4 bg-[#172B45] text-white text-[10px] font-bold uppercase tracking-[0.3em] hover:bg-[#35B83A] transition-all"
                >
                  {isSavingConfig ? "Saving..." : configLoading ? "Loading settings..." : "Synchronize Engine State"}
                </button>
              </Card>

              <div className="p-6 bg-[#35B83A]/5 border border-[#35B83A]/20 flex items-start gap-4">
                 <ShieldCheck className="w-6 h-6 text-[#35B83A] shrink-0" />
                 <p className="text-[10px] text-[#788596] leading-relaxed uppercase font-bold">
                   Platform intelligence configurations are logged in the cryptographic audit ledger. Changes to the system prompt will propagate to new user turns instantly.
                 </p>
              </div>
            </div>
          )}
        </div>
      </div>
    </AuthedLayout>
  );
}