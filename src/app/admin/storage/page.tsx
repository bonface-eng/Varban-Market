'use client';

/**
 * @fileOverview Admin Storage Node (R2 Manager).
 * Hardened against undefined data structures and filter crashes.
 */

import { useState, useEffect, useMemo } from "react";
import { authFetch } from "@/app/lib/auth-fetch";
import AuthedLayout from "@/components/layout/AuthedLayout";
import { Card } from "@/components/ui/card";
import { 
  Folder, 
  File, 
  Search, 
  Edit3, 
  Trash2, 
  ChevronRight, 
  ArrowLeft, 
  Loader2, 
  MoreVertical, 
  Eye, 
  Download,
  X,
  Check,
  User,
  ExternalLink,
  Database
} from "lucide-react";
import { useCollection, useFirestore, useUser } from "@/firebase";
import { collection, query, where, limit } from "firebase/firestore";
import { cn } from "@/app/lib/utils";
import AdminConfirmDialog from "@/components/admin/AdminConfirmDialog";

interface R2Item {
  name: string;
  prefix?: string;
  key?: string;
  type: 'folder' | 'file';
  size?: number;
  lastModified?: string;
}

export default function AdminStorageManager() {
  const db = useFirestore();
  const { user, loading: authLoading } = useUser();
  const [currentPrefix, setCurrentPrefix] = useState("");
  const [items, setItems] = useState<{ folders: R2Item[], files: R2Item[] }>({ folders: [], files: [] });
  const [isLoading, setIsLoading] = useState(true);
  const [nextToken, setNextToken] = useState<string | null>(null);
  const [storageError, setStorageError] = useState("");
  const [bucketName, setBucketName] = useState("Loading bucket…");
  const [storageHealth, setStorageHealth] = useState<{ ok: boolean; message: string } | null>(null);
  const [isTestingStorage, setIsTestingStorage] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  
  const [userSearch, setUserSearch] = useState("");
  const usersRef = useMemo(() => (db ? collection(db, "users") : null), [db]);
  const { data: users } = useCollection<any>(usersRef ? query(usersRef, limit(10)) : null);
  
  const filteredUsers = useMemo(() => {
    if (!userSearch.trim() || !users) return [];
    return (users || []).filter(u => 
      (u.profile?.fullName || "").toLowerCase().includes(userSearch.toLowerCase()) ||
      (u.profile?.email || "").toLowerCase().includes(userSearch.toLowerCase())
    );
  }, [users, userSearch]);

  const [renamingItem, setRenamingItem] = useState<{ item: R2Item, newName: string } | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<R2Item | null>(null);

  const loadListing = async (prefix: string, continuationToken?: string) => {
    setIsLoading(true);
    setStorageError("");
    try {
      const resp = await authFetch(user, '/api/storage/list', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prefix, ...(continuationToken ? { continuationToken } : {}) })
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data?.error || "Storage could not be reached.");
      if (!data || !Array.isArray(data.folders) || !Array.isArray(data.files)) {
        throw new Error("Storage returned an unexpected response.");
      }
      if (typeof data.bucketName === "string" && data.bucketName.trim()) setBucketName(data.bucketName);
      setItems(current => continuationToken
        ? { folders: [...current.folders, ...data.folders], files: [...current.files, ...data.files] }
        : { folders: data.folders, files: data.files });
      setNextToken(typeof data.nextToken === "string" ? data.nextToken : null);
    } catch (err) {
      console.error("Storage Handshake Failure:", err);
      setStorageError(err instanceof Error ? err.message : "Storage could not be reached.");
      if (!continuationToken) setItems({ folders: [], files: [] });
      setNextToken(null);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      setIsLoading(false);
      setStorageError("Your administrator session has expired. Sign in again, then reopen Storage Management.");
      return;
    }
    void loadListing(currentPrefix);
  }, [currentPrefix, user?.uid, authLoading]);

  const testStorageConnection = async () => {
    if (isTestingStorage || !user) return;
    setIsTestingStorage(true);
    setStorageHealth(null);
    try {
      const response = await authFetch(user, "/api/storage/health", { method: "POST" });
      const body = await response.json();
      if (!response.ok || body?.success !== true) throw new Error(body?.error || "Storage test failed.");
      setStorageHealth({ ok: true, message: body.message || "Upload, read-back and cleanup passed." });
    } catch (error) {
      setStorageHealth({ ok: false, message: error instanceof Error ? error.message : "Storage test failed." });
    } finally {
      setIsTestingStorage(false);
    }
  };

  const handleRename = async () => {
    if (!renamingItem || isProcessing) return;
    setIsProcessing(true);

    const oldPath = renamingItem.item.prefix || renamingItem.item.key || "";
    const pathParts = oldPath.split('/');
    pathParts.pop(); 
    if (renamingItem.item.type === 'folder') pathParts.pop(); 

    const newPathBase = pathParts.join('/');
    const newPath = renamingItem.item.type === 'folder' 
      ? (newPathBase ? `${newPathBase}/${renamingItem.newName}/` : `${renamingItem.newName}/`)
      : (newPathBase ? `${newPathBase}/${renamingItem.newName}` : renamingItem.newName);

    try {
      const resp = await authFetch(user, '/api/storage/rename', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          oldPath,
          newPath,
          isFolder: renamingItem.item.type === 'folder'
        })
      });
      const body = await resp.json().catch(() => ({}));
      if (!resp.ok) throw new Error(body.error || "The item could not be renamed.");
      setRenamingItem(null);
      await loadListing(currentPrefix);
    } catch (e) {
      setStorageError(e instanceof Error ? e.message : "The item could not be renamed.");
    } finally {
      setIsProcessing(false);
    }
  };

  const handleDelete = (item: R2Item) => {
    if (isProcessing) return;
    setPendingDelete(item);
  };

  const confirmDelete = async () => {
    if (!pendingDelete || isProcessing) return;
    const item = pendingDelete;
    setIsProcessing(true);
    try {
      const resp = await authFetch(user, '/api/storage/delete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          path: item.prefix || item.key,
          isFolder: item.type === 'folder'
        })
      });
      const body = await resp.json().catch(() => ({}));
      if (!resp.ok) throw new Error(body.error || "The item could not be deleted.");
      setPendingDelete(null);
      await loadListing(currentPrefix);
    } catch (e) {
      setPendingDelete(null);
      setStorageError(e instanceof Error ? e.message : "The item could not be deleted.");
    } finally {
      setIsProcessing(false);
    }
  };

  const jumpToUser = (userId: string) => {
    setCurrentPrefix(`users/${userId}/`);
    setUserSearch("");
  };

  const breadcrumbs = useMemo(() => {
    const parts = currentPrefix.split('/').filter(Boolean);
    const result = [{ name: 'root', path: '' }];
    let acc = '';
    parts.forEach(p => {
      acc += `${p}/`;
      result.push({ name: p, path: acc });
    });
    return result;
  }, [currentPrefix]);

  return (
    <AuthedLayout title="Storage Node" subtitle="Root access to decentralized R2 infrastructure">
      <AdminConfirmDialog
        open={!!pendingDelete}
        title={pendingDelete?.type === "folder" ? "Delete storage folder?" : "Delete storage file?"}
        message={pendingDelete ? `Permanently delete ${pendingDelete.name}? ${pendingDelete.type === "folder" ? "All objects inside this folder will be removed." : "The stored object will be removed."} This action cannot be undone.` : ""}
        confirmLabel={pendingDelete?.type === "folder" ? "Delete folder" : "Delete file"}
        tone="danger"
        busy={isProcessing}
        onCancel={() => setPendingDelete(null)}
        onConfirm={confirmDelete}
      />
      <div className="space-y-6 max-w-6xl mx-auto">
        {storageError && <div role="alert" className="rounded-xl border border-[#FECACA] bg-[#FFF7F7] px-4 py-3 text-sm text-[#991B1B]">{storageError}</div>}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <Card className="p-4 bg-white border-[#DDE8DF] shadow-sm lg:col-span-2 flex items-center gap-4">
            <Search className="w-4 h-4 text-[#788596]" />
            <input 
              placeholder="Filter current view..." 
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              className="flex-grow text-xs outline-none bg-transparent"
            />
          </Card>
          
          <div className="relative">
            <Card className="p-4 bg-white border-[#DDE8DF] shadow-sm flex items-center gap-4">
              <User className="w-4 h-4 text-[#35B83A]" />
              <input 
                placeholder="Search user directory..." 
                value={userSearch}
                onChange={e => setUserSearch(e.target.value)}
                className="flex-grow text-xs outline-none bg-transparent"
              />
            </Card>
            {filteredUsers.length > 0 && (
              <div className="absolute top-full left-0 right-0 mt-1 bg-white border border-[#DDE8DF] shadow-xl z-[50] divide-y divide-[#F0F8F2]">
                {filteredUsers.map(u => (
                  <button 
                    key={u.id}
                    onClick={() => jumpToUser(u.id)}
                    className="w-full text-left p-3 hover:bg-[#F0F8F2] transition-colors flex items-center justify-between group"
                  >
                    <div>
                      <span className="text-[10px] font-bold uppercase block">{u.profile?.fullName || u.email}</span>
                      <span className="text-[8px] text-[#788596] font-mono">{u.email}</span>
                    </div>
                    <ChevronRight className="w-3 h-3 text-[#DDE8DF] group-hover:text-[#35B83A]" />
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="bg-[#F0F8F2] border border-[#DDE8DF] p-3 flex items-center justify-between">
          <div className="flex items-center space-x-1 overflow-x-auto no-scrollbar">
            {breadcrumbs.map((bc, idx) => (
              <div key={bc.path} className="flex items-center shrink-0">
                <button 
                  onClick={() => setCurrentPrefix(bc.path)}
                  className={cn(
                    "text-[10px] font-bold uppercase tracking-widest px-2 py-1 transition-colors",
                    idx === breadcrumbs.length - 1 ? "text-[#172B45]" : "text-[#788596] hover:text-[#35B83A]"
                  )}
                >
                  {bc.name}
                </button>
                {idx < breadcrumbs.length - 1 && <span className="text-[#788596] text-[10px]">/</span>}
              </div>
            ))}
          </div>
          <div className="flex items-center gap-2">
             <span className="hidden sm:inline rounded-lg border border-[#DDE8DF] bg-white px-3 py-2 text-[10px] font-semibold text-[#263445]">
                Bucket: {bucketName}
             </span>
             <button type="button" onClick={testStorageConnection} disabled={isTestingStorage}
               className="min-h-9 rounded-lg border border-[#DDE8DF] bg-white px-3 py-2 text-[10px] font-semibold text-[#263445] transition hover:bg-[#F7FBF7] disabled:opacity-50">
               {isTestingStorage ? "Testing…" : "Test upload"}
             </button>
             {isProcessing && <Loader2 className="w-3.5 h-3.5 animate-spin text-[#35B83A]" />}
          </div>
        </div>
        {storageHealth && (
          <div role={storageHealth.ok ? "status" : "alert"} className={cn("rounded-xl border px-4 py-3 text-xs", storageHealth.ok ? "border-[#DDE8DF] bg-[#F7FBF7] text-[#263445]" : "border-[#FECACA] bg-[#FFF7F7] text-[#991B1B]")}>
            {storageHealth.message}
          </div>
        )}

        <Card className="bg-white border-[#DDE8DF] overflow-hidden shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[800px]">
              <thead>
                <tr className="bg-[#F0F8F2] border-b border-[#DDE8DF]">
                  <th className="p-4 text-[9px] font-bold text-[#788596] uppercase tracking-wider">Object Domain</th>
                  <th className="p-4 text-[9px] font-bold text-[#788596] uppercase tracking-wider">Storage Key</th>
                  <th className="p-4 text-[9px] font-bold text-[#788596] uppercase tracking-wider">Allocated Size</th>
                  <th className="p-4 text-[9px] font-bold text-[#788596] uppercase tracking-wider text-center">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#DDE8DF] text-xs">
                {isLoading ? (
                  <tr><td colSpan={4} className="p-16 text-center text-[#788596] animate-pulse font-mono uppercase tracking-[0.2em] text-[10px]">Synchronizing R2 Node...</td></tr>
                ) : (
                  <>
                    {(items.folders || []).filter(f => (f.name || "").toLowerCase().includes(searchQuery.toLowerCase())).map(folder => (
                      <tr key={folder.prefix} className="hover:bg-[#F0F8F2] transition-colors group">
                        <td className="p-4 flex items-center space-x-3">
                          <Folder className="w-4 h-4 text-[#35B83A]" />
                          <button 
                            onClick={() => setCurrentPrefix(folder.prefix || "")}
                            className="font-bold text-[#172B45] hover:underline uppercase tracking-tight"
                          >
                            {folder.name}
                          </button>
                        </td>
                        <td className="p-4 font-mono text-[10px] text-[#788596] truncate max-w-[200px]">{folder.prefix}</td>
                        <td className="p-4 text-[#788596] uppercase text-[10px]">Directory</td>
                        <td className="p-4">
                          <div className="flex items-center justify-center space-x-2">
                            <button 
                              onClick={() => setRenamingItem({ item: folder, newName: folder.name })}
                              className="p-1.5 border border-[#DDE8DF] bg-white hover:text-[#35B83A] transition-colors"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                            <button 
                              onClick={() => handleDelete(folder)}
                              className="p-1.5 border border-[#DDE8DF] bg-white hover:text-[#C43D3D] transition-colors"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                    {(items.files || []).filter(f => (f.name || "").toLowerCase().includes(searchQuery.toLowerCase())).map(file => (
                      <tr key={file.key} className="hover:bg-[#F0F8F2] transition-colors group">
                        <td className="p-4 flex items-center space-x-3">
                          <File className="w-4 h-4 text-[#788596]" />
                          <span className="font-bold text-[#172B45] truncate max-w-[150px]">{file.name}</span>
                        </td>
                        <td className="p-4 font-mono text-[10px] text-[#788596] truncate max-w-[200px]">{file.key}</td>
                        <td className="p-4 text-[#788596] font-mono text-[10px]">
                          {file.size ? `${(file.size / 1024).toFixed(1)} KB` : "0 KB"}
                        </td>
                        <td className="p-4">
                          <div className="flex items-center justify-center space-x-2">
                            <button 
                              onClick={async () => {
                                setStorageError("");
                                try {
                                  const resp = await authFetch(user, '/api/storage/view-url', {
                                    method: 'POST',
                                    headers: { 'Content-Type': 'application/json' },
                                    body: JSON.stringify({ storageKey: file.key })
                                  });
                                  const body = await resp.json();
                                  if (!resp.ok || !body.viewUrl) throw new Error(body.error || "This file could not be opened.");
                                  window.open(body.viewUrl, '_blank', 'noopener,noreferrer');
                                } catch (error) {
                                  setStorageError(error instanceof Error ? error.message : "This file could not be opened.");
                                }
                              }}
                              className="p-1.5 border border-[#DDE8DF] bg-white hover:text-[#35B83A] transition-colors"
                            >
                              <Eye className="w-3.5 h-3.5" />
                            </button>
                            <button 
                              onClick={() => setRenamingItem({ item: file, newName: file.name })}
                              className="p-1.5 border border-[#DDE8DF] bg-white hover:text-[#35B83A] transition-colors"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                            <button 
                              onClick={() => handleDelete(file)}
                              className="p-1.5 border border-[#DDE8DF] bg-white hover:text-[#C43D3D] transition-colors"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </>
                )}
              </tbody>
            </table>
          </div>
        </Card>
        {nextToken && (
          <div className="flex justify-center">
            <button type="button" onClick={() => loadListing(currentPrefix, nextToken)} disabled={isLoading}
              className="min-h-11 rounded-lg border border-[#DDE8DF] bg-white px-5 py-2.5 text-sm font-semibold text-[#263445] transition hover:bg-[#F7FBF7] disabled:opacity-50">
              {isLoading ? "Loading…" : "Load more files"}
            </button>
          </div>
        )}

        {renamingItem && (
          <div className="fixed inset-0 z-[400] flex items-center justify-center p-4 bg-[#172B45]/40 backdrop-blur-sm animate-in fade-in duration-200">
            <Card className="w-full max-w-md bg-white border-[#DDE8DF] shadow-2xl relative p-6 space-y-6">
              <div className="flex justify-between items-center border-b border-[#F0F8F2] pb-4">
                <h3 className="text-xs font-bold uppercase tracking-widest text-[#172B45]">
                  Rename {renamingItem.item.type}
                </h3>
                <button onClick={() => setRenamingItem(null)}><X className="w-4 h-4 text-[#788596]" /></button>
              </div>
              
              <div className="space-y-4">
                <div>
                  <label className="text-[9px] font-bold text-[#788596] uppercase tracking-widest block mb-1">New Entry Name</label>
                  <input 
                    value={renamingItem.newName}
                    onChange={e => setRenamingItem({ ...renamingItem, newName: e.target.value })}
                    className="w-full p-3 border border-[#DDE8DF] text-xs font-bold outline-none focus:border-[#35B83A]"
                    autoFocus
                  />
                </div>
              </div>

              <div className="flex gap-2">
                <button 
                  onClick={() => setRenamingItem(null)}
                  className="flex-1 py-3 border border-[#DDE8DF] text-[10px] font-bold uppercase tracking-widest"
                >
                  Cancel
                </button>
                <button 
                  onClick={handleRename}
                  disabled={isProcessing}
                  className="flex-1 py-3 bg-[#172B45] text-white text-[10px] font-bold uppercase tracking-widest hover:bg-[#35B83A] transition-all"
                >
                  {isProcessing ? "Synchronizing..." : "Apply Rename"}
                </button>
              </div>
            </Card>
          </div>
        )}
      </div>
    </AuthedLayout>
  );
}
