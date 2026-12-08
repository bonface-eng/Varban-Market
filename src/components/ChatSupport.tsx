'use client';

/**
 * Shared Varban Assistant workspace and floating assistant.
 * Desktop and mobile use the same controls and conversation implementation.
 */

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import Link from 'next/link';
import { cn } from '@/app/lib/utils';
import {
  UserRound, Paperclip, Send, X, MoreHorizontal, Sparkles, Quote, ChevronDown, ChevronUp,
  Image as ImageIcon,
} from 'lucide-react';
import { supportChat } from '@/ai/flows/support-chat-flow';
import { getChatbotCopy } from '@/app/lib/chatbot-copy';
import { useTranslation } from '@/app/lib/i18n-context';
import { marketingCopy as m } from '@/app/lib/marketing-copy';
import { useUser, useFirestore, useDoc, useCollection } from '@/firebase';
import {
  doc, setDoc, addDoc, collection, serverTimestamp, query, orderBy, limit,
} from 'firebase/firestore';

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const GUEST_CHAT_STORAGE_KEY = 'varban_guest_chat_v1';
const GUEST_CHAT_IDLE_TIMEOUT_MS = 30 * 60 * 1000;
type GuestChatSession = { lastActivity: number; messages: any[] };
function ChatSupportPanel({ isFullPage }: { isFullPage: boolean }) {
  const { t, locale } = useTranslation();
  const copy = (key: string) => m(locale, key);
  const chat = (key: Parameters<typeof getChatbotCopy>[1]) => getChatbotCopy(locale, key);
  const { user } = useUser();
  const db = useFirestore();
  const [isOpen, setIsOpen] = useState(isFullPage);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [selectedImage, setSelectedImage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState('');
  const [humanNotice, setHumanNotice] = useState('');
  const [personalize, setPersonalize] = useState(true);
  const [quotedText, setQuotedText] = useState('');
  const [expandedMessages, setExpandedMessages] = useState<Record<string, boolean>>({});
  const [guestMessages, setGuestMessages] = useState<any[]>([]);
  const [guestSessionReady, setGuestSessionReady] = useState(false);
  const [showMore, setShowMore] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const endOfMessagesRef = useRef<HTMLDivElement>(null);
  const currentUserRef = useRef(user);

  useEffect(() => { currentUserRef.current = user; }, [user?.uid]);

  const sessionId = useMemo(() => user?.uid ? `sess_${user.uid}` : null, [user?.uid]);
  const { data: convData } = useDoc<any>(db, sessionId ? `conversations/${sessionId}` : null);
  const messagesQuery = useMemo(() => {
    if (!db || !sessionId) return null;
    return query(collection(db, `conversations/${sessionId}/messages`), orderBy('timestamp', 'asc'), limit(100));
  }, [db, sessionId]);
  const { data: remoteMessages, loading: messagesLoading } = useCollection<any>(messagesQuery);
  const ownsConversation = Boolean(user?.uid && convData?.userId === user.uid);
  const messages = user ? (ownsConversation ? (remoteMessages ?? []) : []) : guestMessages;
  const isHumanMode = Boolean(user && ownsConversation && convData?.status === 'human');

  // Guest conversations are isolated in this tab's session storage and expire
  // after 30 minutes without activity. They are never read from Firestore.
  useEffect(() => {
    if (user?.uid) {
      setGuestMessages([]);
      setGuestSessionReady(true);
      try { window.sessionStorage.removeItem(GUEST_CHAT_STORAGE_KEY); } catch { /* storage may be unavailable */ }
      return;
    }
    try {
      const raw = window.sessionStorage.getItem(GUEST_CHAT_STORAGE_KEY);
      if (raw) {
        const saved = JSON.parse(raw) as GuestChatSession;
        if (Array.isArray(saved.messages) && Date.now() - saved.lastActivity < GUEST_CHAT_IDLE_TIMEOUT_MS) {
          setGuestMessages(saved.messages);
        } else {
          window.sessionStorage.removeItem(GUEST_CHAT_STORAGE_KEY);
          setGuestMessages([]);
        }
      } else {
        setGuestMessages([]);
      }
    } catch {
      setGuestMessages([]);
      try { window.sessionStorage.removeItem(GUEST_CHAT_STORAGE_KEY); } catch { /* storage may be unavailable */ }
    }
    setGuestSessionReady(true);
  }, [user?.uid]);

  useEffect(() => {
    if (user?.uid || !guestMessages.length) return;
    let timeout: ReturnType<typeof setTimeout> | undefined;
    try {
      const raw = window.sessionStorage.getItem(GUEST_CHAT_STORAGE_KEY);
      const saved = raw ? JSON.parse(raw) as GuestChatSession : null;
      const remaining = saved ? GUEST_CHAT_IDLE_TIMEOUT_MS - (Date.now() - saved.lastActivity) : 0;
      if (remaining <= 0) {
        setGuestMessages([]);
        window.sessionStorage.removeItem(GUEST_CHAT_STORAGE_KEY);
      } else {
        timeout = setTimeout(() => {
          setGuestMessages([]);
          try { window.sessionStorage.removeItem(GUEST_CHAT_STORAGE_KEY); } catch { /* storage may be unavailable */ }
        }, remaining);
      }
    } catch { setGuestMessages([]); }
    return () => { if (timeout) clearTimeout(timeout); };
  }, [guestMessages, user?.uid]);

  useEffect(() => {
    if (isOpen) endOfMessagesRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [isOpen, messages.length, isLoading]);

  useEffect(() => {
    if (isOpen) setErrorMessage('');
  }, [isOpen]);

  const handleImageUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setErrorMessage(chat('invalidImage'));
      event.target.value = '';
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      setErrorMessage(chat('largeImage'));
      event.target.value = '';
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setSelectedImage(typeof reader.result === 'string' ? reader.result : null);
      setErrorMessage('');
    };
    reader.onerror = () => setErrorMessage(chat('imageRead'));
    reader.readAsDataURL(file);
    event.target.value = '';
  };

  const handleQuoteSelection = (event: React.MouseEvent<HTMLDivElement>) => {
    const target = event.target as HTMLElement;
    if (!target.closest('[data-ai-message-text]')) return;
    const selection = window.getSelection()?.toString().trim();
    if (selection) setQuotedText(selection.slice(0, 1200));
  };

  const handleSend = async (event: React.FormEvent) => {
    event.preventDefault();
    const currentInput = input.trim();
    const currentImage = selectedImage;
    if ((!currentInput && !currentImage) || isLoading || !guestSessionReady) return;
    if (user && (!db || !sessionId)) return;
    const messageToSend = quotedText
      ? `Context from the conversation: “${quotedText}”\n\nMy question: ${currentInput || 'Please explain this further.'}`
      : currentInput;

    setIsLoading(true);
    setErrorMessage('');
    setHumanNotice('');
    let userMessageSaved = false;
    try {
      const messagePreview = currentInput || chat('imageAttachment');
      if (user && db && sessionId) await setDoc(doc(db, 'conversations', sessionId), {
        userId: user.uid,
        userName: user.displayName || user.email?.split('@')[0] || 'Trader',
        lastMessage: messagePreview,
        updatedAt: serverTimestamp(),
        status: convData?.status || 'ai',
      }, { merge: true });

      if (user && db && sessionId) {
        await addDoc(collection(db, `conversations/${sessionId}/messages`), {
          role: 'user', content: messageToSend || chat('imageOnly'), hasImage: Boolean(currentImage), timestamp: serverTimestamp(),
        });
      } else {
        const guestUserMessage = { id: `guest-${Date.now()}-user`, role: 'user', content: messageToSend || chat('imageOnly'), hasImage: Boolean(currentImage), timestamp: Date.now() };
        const nextGuestMessages = [...guestMessages, guestUserMessage];
        setGuestMessages(nextGuestMessages);
        try { window.sessionStorage.setItem(GUEST_CHAT_STORAGE_KEY, JSON.stringify({ lastActivity: Date.now(), messages: nextGuestMessages } satisfies GuestChatSession)); } catch { /* guest chat remains available in memory */ }
      }
      userMessageSaved = true;
      setInput('');
      setSelectedImage(null);
      setQuotedText('');

      if (user && isHumanMode) {
        setHumanNotice(chat('humanNotice'));
        return;
      }

      const history = (personalize ? messages.slice(-24) : []).map((message: any) => ({
        role: message.role === 'user' ? 'user' as const : 'model' as const,
        content: String(message.content || ''),
      }));
      const response = await supportChat({
        message: messageToSend || chat('analyzeImage'),
        locale,
        history,
        photoDataUri: currentImage || undefined,
        ...(user ? { userId: user.uid, userEmail: user.email || '' } : {}),
      });
      const safeResponse = typeof response === 'string' && response.trim() ? response.trim() : t('chat.error');
      if (user && db && sessionId) {
        await addDoc(collection(db, `conversations/${sessionId}/messages`), { role: 'model', content: safeResponse, timestamp: serverTimestamp() });
        await setDoc(doc(db, 'conversations', sessionId), { lastMessage: safeResponse, updatedAt: serverTimestamp() }, { merge: true });
      } else if (!currentUserRef.current) {
        setGuestMessages(current => {
          const next = [...current, { id: `guest-${Date.now()}-model`, role: 'model', content: safeResponse, timestamp: Date.now() }];
          try { window.sessionStorage.setItem(GUEST_CHAT_STORAGE_KEY, JSON.stringify({ lastActivity: Date.now(), messages: next } satisfies GuestChatSession)); } catch { /* guest chat remains available in memory */ }
          return next;
        });
      }
    } catch (error) {
      console.error('Varban Assistant message failed:', error);
      setErrorMessage(userMessageSaved ? chat('savedReplyFailed') : chat('sendFailed'));
      if (!userMessageSaved) setInput(currentInput);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <>
      {!isFullPage && !isOpen && (
        <button
          type="button"
          onClick={() => setIsOpen(true)}
          aria-label={chat('launch')}
          aria-expanded={isOpen}
          aria-controls="varban-chat-popup"
          title={chat('launch')}
          className="fixed bottom-[calc(env(safe-area-inset-bottom)+1.25rem)] right-4 z-[150] flex h-14 w-14 items-center justify-center rounded-full border border-white bg-white shadow-[0_6px_20px_rgba(15,23,42,.14)] transition hover:scale-[1.04] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0055FF] focus-visible:ring-offset-2 sm:bottom-6 sm:right-6 sm:h-[62px] sm:w-[62px]"
        >
          <img src="https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcTeepQwUb3ZzU0T6giDQZwa1kZLm9s1IIZTlGy24GfDyQ&s=10" alt="Varban Assistant" className="h-full w-full rounded-full object-cover" />
          <span className="sr-only">{chat('launch')}</span>
        </button>
      )}

      {isOpen && (
        <section role="dialog" aria-modal="false" aria-label={t('chat.title')}
          id="varban-chat-popup"
          className={cn(
            'z-[140] flex min-h-0 flex-col overflow-hidden border border-[#E2E8F0] bg-white text-[#172B4D] shadow-[0_24px_90px_rgba(15,23,42,.18)]',
            isFullPage
              ? 'relative h-full min-h-0 w-full rounded-none border-0 shadow-none'
              : 'fixed inset-x-2 bottom-[calc(env(safe-area-inset-bottom)+5.25rem)] h-[min(620px,calc(100dvh-7rem))] max-h-[calc(100dvh-7rem)] rounded-[22px] sm:inset-x-auto sm:bottom-24 sm:right-6 sm:top-auto sm:h-[min(680px,calc(100dvh-8rem))] sm:w-[min(440px,calc(100vw-3rem))] sm:rounded-[26px]',
          )}>
          {!isFullPage && (
          <header className="flex shrink-0 items-center justify-between gap-2 border-b border-[#E2E8F0] bg-white px-3 py-3 sm:px-5">
            <div className="flex min-w-0 items-center gap-2">
              <img src="https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcTeepQwUb3ZzU0T6giDQZwa1kZLm9s1IIZTlGy24GfDyQ&s=10" alt="" className="h-9 w-9 shrink-0 rounded-full border border-[#E2E8F0] object-cover" />
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-[#172B4D]">Varban Assistant</p>
                <p className="text-[11px] text-[#64748B]">{isHumanMode ? chat('statusHuman') : chat('statusAi')}</p>
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-1">
              <label className="hidden items-center gap-2 px-2 text-xs text-[#475569] sm:flex">
                Personalize
                <input type="checkbox" checked={personalize} onChange={e => setPersonalize(e.target.checked)}
                  className="h-4 w-4 accent-sky-500" aria-label="Use conversation context" />
              </label>
              <button type="button" onClick={() => setShowMore(v => !v)} aria-label="More chat options" aria-expanded={showMore} aria-controls="varban-ai-more-menu"
                className="rounded-lg p-2 text-[#64748B] hover:bg-[#F1F5F9] hover:text-[#172B4D]"><MoreHorizontal size={18} /></button>
              {!isFullPage && <button type="button" onClick={() => setIsOpen(false)} aria-label={chat('closeChat')}
                className="rounded-lg p-2 text-[#64748B] hover:bg-[#F1F5F9] hover:text-[#172B4D]"><X size={18} /></button>}
            </div>
          </header>
          )}

          {showMore && (
            <div id="varban-ai-more-menu" role="menu" aria-label="AI assistant options" className="absolute right-3 top-14 z-20 w-56 rounded-xl border border-[#CBD5E1] bg-[#F1F5F9] p-2 shadow-2xl">
              <button type="button" role="menuitem" onClick={() => { setPersonalize(v => !v); setShowMore(false); }}
                className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm text-[#334155] hover:bg-white/10">
                <Sparkles size={15} /> {personalize ? 'Turn off personalization' : 'Use conversation context'}
              </button>
              <p className="px-3 py-2 text-[11px] leading-4 text-[#64748B]">Powered by Gemini 2.5 Flash. Web browsing and voice input are not enabled in this assistant.</p>
            </div>
          )}

          <div id="ai-conversation" onMouseUp={handleQuoteSelection} className="ai-conversation-scrollbar min-h-0 flex-1 overflow-y-auto overscroll-contain bg-[#F8FAFC] px-4 py-5 sm:px-6">
            {!user && (
              <div className="mx-auto mt-8 max-w-sm text-center">
                <p className="text-sm text-[#64748B]">You are chatting as a guest. This conversation is kept only in this browser tab and expires after 30 minutes of inactivity.</p>
                <Link href="/login" className="mt-4 inline-flex min-h-10 items-center rounded-lg bg-[#F0F0F0] px-5 text-sm font-semibold text-[#111]">{t('auth.signIn')} for account support</Link>
              </div>
            )}
            {user && ownsConversation && messagesLoading && messages.length === 0 && <p className="py-8 text-center text-sm text-[#64748B]">{chat('loading')}</p>}
            {(!user || (user && ownsConversation)) && messages.length === 0 && (!user || !messagesLoading) && (
              <div className={cn("mx-auto mb-7 pt-5", isFullPage ? "max-w-full" : "max-w-2xl")}>
                <div className="mb-4 flex items-center gap-3 text-[#1E293B]"><img src="https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcTeepQwUb3ZzU0T6giDQZwa1kZLm9s1IIZTlGy24GfDyQ&s=10" alt="" className="h-10 w-10 rounded-full border border-[#E2E8F0] object-cover" /><div><p className="font-semibold">Welcome to Varban Assistant</p><p className="text-xs text-[#64748B]">Ask about your account, platform or trading tools.</p></div></div>
                <div className="rounded-2xl border border-[#E2E8F0] bg-white px-5 py-4 text-sm leading-6 text-[#334155]">I can help you navigate Varban Markets, understand platform features and explain general trading concepts. What would you like to work on?</div>
              </div>
            )}

            {((!user && guestSessionReady) || (user && ownsConversation)) && messages.map((message: any, index: number) => {
              const isUser = message.role === 'user';
              const stamp = message.timestamp?.toDate?.() ?? (message.timestamp ? new Date(message.timestamp) : null);
              const time = stamp && !Number.isNaN(stamp.getTime()) ? stamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '';
              const messageId = message.id || String(index);
              const text = String(message.content || '');
              const isLong = text.length > 560;
              const isExpandedMessage = expandedMessages[messageId];
              
              const bubbleMaxWidth = isFullPage 
                ? (isUser ? 'max-w-[95%]' : 'max-w-[98%]') 
                : (isUser ? 'max-w-[90%] sm:max-w-[82%]' : 'max-w-[96%] sm:max-w-[92%]');

              return (
                <article key={messageId} className={cn('mb-6', isUser ? 'ml-auto' : 'mr-auto', bubbleMaxWidth)}>
                  <div className={cn('mb-2 flex items-center gap-2', isUser && 'justify-end')}>
                    {!isUser && <img src="https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcTeepQwUb3ZzU0T6giDQZwa1kZLm9s1IIZTlGy24GfDyQ&s=10" alt="" className="h-8 w-8 rounded-full border border-[#E2E8F0] object-cover" />}
                    <span className="text-xs font-semibold text-[#64748B]">{isUser ? 'You' : 'Varban'}</span>
                    {time && <span className="text-[10px] text-[#64748B]">{time}</span>}
                    {isUser && <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#303B4A] text-white"><UserRound size={16} /></span>}
                  </div>
                  <div data-ai-message-text className={cn(
                    'whitespace-pre-wrap break-words rounded-2xl px-4 py-3 text-[14px] leading-[1.65] sm:px-5 sm:py-4 sm:text-[15px]',
                    isUser ? 'bg-[#0757B8] text-white' : 'border border-[#E2E8F0] bg-[#FFFFFF] text-[#1E293B]',
                  )}>
                    {isLong && !isExpandedMessage ? `${text.slice(0, 560)}…` : text}
                    {message.hasImage && <span className="mt-2 block text-xs text-[#64748B]">{chat('imageOnly')}</span>}
                  </div>
                  {isLong && <button type="button" onClick={() => setExpandedMessages(v => ({ ...v, [messageId]: !v[messageId] }))}
                    className="mt-2 inline-flex items-center gap-1 text-xs text-sky-300 hover:text-sky-200">
                    {isExpandedMessage ? <>Show less <ChevronUp size={13} /></> : <>Read full response <ChevronDown size={13} /></>}
                  </button>}
                  {time && !isUser && <p className="mt-1 pl-2 text-[10px] text-[#64748B]">Select text to quote in your next message</p>}
                </article>
              );
            })}

            {isLoading && <div className="mb-4 flex items-center gap-3"><span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#F1F5F9]"><Sparkles size={17} /></span><div className="flex items-center gap-2 rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] px-4 py-3 text-sm text-[#64748B]"><span className="h-2 w-2 animate-pulse rounded-full bg-sky-400" />{chat('thinking')}</div></div>}
            {humanNotice && <p role="status" className="mb-4 rounded-xl border border-[#FDE68A] bg-[#FFFBEB] px-4 py-3 text-sm text-[#92400E]">{humanNotice}</p>}
            {isHumanMode && <p className="mb-3 text-xs text-[#C49B5C]">{chat('humanTakeover')}</p>}
            {errorMessage && <p role="alert" className="mb-4 rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-sm text-[#991B1B]">{errorMessage}</p>}
            <div ref={endOfMessagesRef} />
          </div>

          <footer id="ai-image-analysis" className="shrink-0 border-t border-[#E2E8F0] bg-[#FFFFFF] p-3 sm:p-4">
            {quotedText && <div className="mb-2 flex items-start gap-2 rounded-lg border border-[#BFDBFE] bg-[#EFF6FF] px-3 py-2 text-xs text-[#1D4ED8]">
              <Quote size={14} className="mt-0.5 shrink-0" /><p className="min-w-0 flex-1 line-clamp-2">{quotedText}</p>
              <button type="button" onClick={() => setQuotedText('')} aria-label="Remove quoted text" className="shrink-0 text-[#1D4ED8] hover:text-[#1E40AF]"><X size={15} /></button>
            </div>}
            {selectedImage && <div className="mb-2 flex items-center gap-3 rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-2">
              <ImageIcon size={17} className="text-[#B5B5B5]" /><span className="min-w-0 flex-1 truncate text-xs text-[#334155]">{chat('imageReady')}</span>
              <button type="button" onClick={() => setSelectedImage(null)} className="text-xs text-[#AFAFAF] underline">{chat('remove')}</button>
            </div>}
            <form id="ai-support" onSubmit={handleSend} className="rounded-2xl border border-[#CBD5E1] bg-[#FFFFFF] p-2 shadow-[0_0_0_2px_rgba(80,160,220,.12)] focus-within:border-sky-500">
              <textarea ref={inputRef} value={input} onChange={e => setInput(e.target.value)}
                onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); e.currentTarget.form?.requestSubmit(); } }}
                rows={2} maxLength={4000} placeholder={user ? 'Ask Varban anything…' : 'Ask a general question…'}
                disabled={isLoading || (!user && !guestSessionReady)} aria-label={chat('write')}
                className="max-h-36 min-h-[52px] w-full resize-y border-0 bg-transparent px-2 py-2 text-sm leading-6 text-[#172B4D] outline-none placeholder:text-[#94A3B8] focus:ring-0 disabled:opacity-60" />
              <div className="flex flex-wrap items-center justify-between gap-2 px-1 pb-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <button type="button" disabled={isLoading || (!user && !guestSessionReady)} onClick={() => fileInputRef.current?.click()} aria-label={chat('attach')}
                    className="rounded-lg p-2 text-[#64748B] hover:bg-[#F1F5F9] hover:text-[#172B4D] disabled:opacity-40"><Paperclip size={18} /></button>
                  <input ref={fileInputRef} type="file" onChange={handleImageUpload} accept="image/*" className="hidden" />
                  <span className="rounded-full bg-[#E2E8F0] px-2.5 py-1 text-[11px] text-[#334155]"><Sparkles size={12} className="mr-1 inline" />Gemini 2.5 Flash</span>
                  <label className="flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] text-[#64748B] hover:bg-white/5" title="Include earlier messages as context">
                    <input type="checkbox" checked={personalize} onChange={e => setPersonalize(e.target.checked)} className="h-3 w-3 accent-sky-500" /> Context
                  </label>
                  <button type="button" onClick={() => setShowMore(v => !v)} aria-label="More options" aria-expanded={showMore} aria-controls="varban-ai-more-menu" className="rounded-lg p-2 text-[#64748B] hover:bg-white/10"><MoreHorizontal size={18} /></button>
                </div>
                <button type="submit" disabled={(!input.trim() && !selectedImage) || isLoading || (!user && !guestSessionReady)}
                  aria-label={chat('send')} className="flex h-10 w-10 items-center justify-center rounded-full bg-sky-500 text-white transition hover:bg-[#064A9D] disabled:cursor-not-allowed disabled:bg-[#CBD5E1]">
                  <Send size={18} />
                </button>
              </div>
            </form>
            <p className="mt-2 text-center text-[10px] text-[#64748B]">Varban Assistant can make mistakes. Check important account and trading information.</p>
          </footer>
        </section>
      )}
    </>
  );
}


export default function ChatSupport({ embedded = false }: { embedded?: boolean } = {}) {
  const pathname = usePathname();
  const isFullPage = pathname === '/client/ai';
  const isTerminal = pathname?.includes('/terminal');
  const isAdmin = pathname?.startsWith('/admin');
  const isAuthPage = Boolean(pathname && /^\/(?:login|register|sign-in-success|forgot-password|reset-password|verify-email|auth)(?:\/|$)/i.test(pathname));

  // Keep the assistant out of every authentication flow. Return before mounting
  // the panel so auth pages do not initialize chat listeners or guest sessions.
  // The root instance also suppresses itself when the dedicated AI workspace embeds it.
  if (isAuthPage || isTerminal || isAdmin || (isFullPage && !embedded)) return null;

  return <ChatSupportPanel isFullPage={isFullPage} />;
}
