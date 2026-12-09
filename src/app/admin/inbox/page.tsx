'use client';

/**
 * @fileOverview Administrative Support Inbox.
 * Displays and manages user contact messages from Firestore.
 */

import AuthedLayout from "@/components/layout/AuthedLayout";
import { Card } from "@/components/ui/card";
import { Mail, Search, Clock, Trash2, CheckCircle2, ChevronRight, User } from "lucide-react";
import { useTranslation } from "@/app/lib/i18n-context";
import { useCollection, useFirestore, useUser } from "@/firebase";
import { collection, query, orderBy, limit } from "firebase/firestore";
import { useState, useMemo } from "react";
import { cn } from "@/app/lib/utils";
import AdminConfirmDialog from "@/components/admin/AdminConfirmDialog";
import { authFetch } from "@/app/lib/auth-fetch";

export default function AdminInbox() {
  const { t, formatDate } = useTranslation();
  const db = useFirestore();
  const { user } = useUser();
  const [selectedMsgId, setSelectedMsgId] = useState<string | null>(null);
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [actionError, setActionError] = useState("");

  const messagesQuery = useMemo(() => {
    if (!db) return null;
    return query(collection(db, "contact_messages"), orderBy("timestamp", "desc"), limit(50));
  }, [db]);

  const { data: messages, loading } = useCollection<any>(messagesQuery);

  const selectedMessage = messages?.find(m => m.id === selectedMsgId);

  const handleMarkRead = async (id: string) => {
    if (!db) return;
    setActionError("");
    try {
      const response = await authFetch(user, "/api/admin/inbox", { method: "PATCH", body: JSON.stringify({ id, status: "Read" }) });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || "The message could not be marked as read.");
    } catch (error) {
      setActionError(error instanceof Error ? error.message : "The message could not be marked as read.");
    }
  };

  const handleDelete = (id: string) => {
    if (!db || isDeleting) return;
    setPendingDeleteId(id);
  };

  const confirmDelete = async () => {
    if (!db || !pendingDeleteId || isDeleting) return;
    setIsDeleting(true);
    setActionError("");
    try {
      const response = await authFetch(user, "/api/admin/inbox", { method: "DELETE", body: JSON.stringify({ id: pendingDeleteId }) });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || "The support message could not be deleted.");
      if (selectedMsgId === pendingDeleteId) setSelectedMsgId(null);
      setPendingDeleteId(null);
    } catch (error) {
      setPendingDeleteId(null);
      setActionError(error instanceof Error ? error.message : "The support message could not be deleted.");
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <AuthedLayout 
      title="Support Inbox" 
      subtitle="Institutional inquiry management and user assistance"
    >
      <AdminConfirmDialog
        open={!!pendingDeleteId}
        title="Delete support message?"
        message="This permanently removes the selected inquiry from the support inbox. This action cannot be undone."
        confirmLabel="Delete message"
        tone="danger"
        busy={isDeleting}
        onCancel={() => setPendingDeleteId(null)}
        onConfirm={confirmDelete}
      />
      {actionError && <p role="alert" className="mb-4 border border-[#B42318]/30 bg-[#B42318]/5 p-3 text-sm text-[#B42318]">{actionError}</p>}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 h-[calc(100dvh-180px)]">
        
        {/* Message List Sidebar */}
        <Card className="bg-white border-[#DDE8DF] flex flex-col overflow-hidden shadow-sm">
          <div className="p-4 border-b border-[#DDE8DF] bg-[#F0F8F2]">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-[#788596]" />
              <input 
                type="text" 
                placeholder="Filter inquiries..." 
                className="w-full bg-white border border-[#DDE8DF] text-[10px] pl-9 pr-4 py-2 focus:outline-none"
              />
            </div>
          </div>
          
          <div className="flex-grow overflow-y-auto divide-y divide-[#DDE8DF] no-scrollbar">
            {loading ? (
              <div className="p-8 text-center text-[#788596] text-[10px] font-mono">Synchronizing Inbox...</div>
            ) : messages?.length === 0 ? (
              <div className="p-8 text-center text-[#788596] text-[10px]">Inbox clear. No active inquiries.</div>
            ) : messages?.map((msg: any) => (
              <button 
                key={msg.id}
                onClick={() => { setSelectedMsgId(msg.id); handleMarkRead(msg.id); }}
                className={cn(
                  "w-full text-left p-4 hover:bg-[#F0F8F2] transition-colors border-l-2",
                  selectedMsgId === msg.id ? "bg-[#F0F8F2] border-[#35B83A]" : "border-transparent",
                  msg.status === 'New' ? "bg-[#35B83A]/5" : ""
                )}
              >
                <div className="flex justify-between items-start mb-1">
                  <span className={cn("text-[10px] font-bold uppercase truncate max-w-[150px]", msg.status === 'New' ? "text-[#35B83A]" : "text-[#172B45]")}>
                    {msg.fullName}
                  </span>
                  <span className="text-[8px] font-mono text-[#788596]">
                    {msg.timestamp?.toDate ? msg.timestamp.toDate().toLocaleDateString() : '---'}
                  </span>
                </div>
                <p className="text-[11px] font-bold text-[#172B45] truncate">{msg.topic}</p>
                <p className="text-[10px] text-[#788596] truncate mt-1">{msg.message}</p>
              </button>
            ))}
          </div>
        </Card>

        {/* Message Content Area */}
        <Card className="lg:col-span-2 bg-white border-[#DDE8DF] flex flex-col overflow-hidden shadow-sm">
          {selectedMessage ? (
            <div className="flex flex-col h-full">
              <div className="p-6 border-b border-[#DDE8DF] bg-[#F0F8F2] flex justify-between items-center">
                <div>
                  <h3 className="text-sm font-bold uppercase tracking-tight text-[#172B45]">{selectedMessage.topic}</h3>
                  <div className="flex items-center space-x-3 text-[10px] text-[#788596] mt-1">
                    <span className="font-bold text-[#172B45]">{selectedMessage.fullName}</span>
                    <span>&bull;</span>
                    <span className="font-mono">{selectedMessage.email}</span>
                  </div>
                </div>
                <div className="flex items-center space-x-2">
                  <button 
                    onClick={() => handleDelete(selectedMessage.id)}
                    className="p-2 border border-[#DDE8DF] bg-white hover:text-[#C43D3D] transition-colors shadow-sm"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                  <a 
                    href={`mailto:${selectedMessage.email}?subject=Re: ${selectedMessage.topic}`}
                    className="px-4 py-2 bg-[#35B83A] text-white text-[10px] font-bold uppercase tracking-widest shadow-sm hover:bg-[#172B45] transition-colors"
                  >
                    Reply
                  </a>
                </div>
              </div>

              <div className="p-8 flex-grow overflow-y-auto no-scrollbar">
                <div className="max-w-3xl space-y-6">
                  <div className="flex items-start space-x-4">
                    <div className="w-8 h-8 rounded-full bg-[#172B45] text-white flex items-center justify-center font-bold text-[10px]">
                      {selectedMessage.fullName.charAt(0)}
                    </div>
                    <div className="flex-grow">
                      <div className="bg-[#F0F8F2] border border-[#DDE8DF] p-6 text-xs leading-relaxed text-[#172B45] whitespace-pre-wrap">
                        {selectedMessage.message}
                      </div>
                      <div className="mt-2 text-[9px] text-[#788596] flex items-center space-x-2">
                        <Clock className="w-3 h-3" />
                        <span>Transmitted: {selectedMessage.timestamp?.toDate ? formatDate(selectedMessage.timestamp.toDate()) : '---'}</span>
                        <span>&bull;</span>
                        <span className="uppercase">User ID: {selectedMessage.userId}</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
              
              <div className="p-4 border-t border-[#DDE8DF] bg-[#F0F8F2] flex items-center justify-between">
                <span className="text-[10px] font-bold uppercase text-[#788596]">Inquiry Reference: {selectedMessage.id.toUpperCase()}</span>
                <span className={cn(
                  "px-2 py-0.5 border text-[8px] font-bold uppercase tracking-widest",
                  selectedMessage.status === 'New' ? "border-[#35B83A] text-[#35B83A]" : "border-[#35B83A] text-[#35B83A]"
                )}>
                  {selectedMessage.status}
                </span>
              </div>
            </div>
          ) : (
            <div className="h-full flex flex-col items-center justify-center text-center p-12 space-y-4">
              <Mail className="w-12 h-12 text-[#DDE8DF]" />
              <div>
                <h3 className="text-sm font-bold uppercase text-[#172B45]">No message selected</h3>
                <p className="text-[10px] text-[#788596] uppercase tracking-wider mt-1">Select an inquiry from the list to view full telemetry</p>
              </div>
            </div>
          )}
        </Card>

      </div>
    </AuthedLayout>
  );
}
