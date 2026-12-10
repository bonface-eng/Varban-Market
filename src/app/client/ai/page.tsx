'use client';

import { useState } from 'react';
import AuthedLayout from '@/components/layout/AuthedLayout';
import ChatSupport from '@/components/ChatSupport';
import Link from 'next/link';
import { MessageSquare, Image as ImageIcon, LayoutDashboard, LifeBuoy, Menu, X } from 'lucide-react';

const workspaceItems = [
  { label: 'Varban Assistant', href: '#ai-assistant', icon: MessageSquare },
  { label: 'Image analysis', href: '#ai-image-analysis', icon: ImageIcon },
  { label: 'Conversation', href: '#ai-conversation', icon: MessageSquare },
  { label: 'Contact support', href: '#ai-support', icon: LifeBuoy },
];

export default function ClientAIPage() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const navigation = () => (
    <nav aria-label="AI workspace navigation" className="flex flex-col gap-1">
      {workspaceItems.map(({ label, href, icon: Icon }) => (
        <a
          key={href}
          href={href}
          onClick={() => setMobileMenuOpen(false)}
          className="flex min-h-11 items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-[#525252] transition-colors hover:bg-[#F3F4F6] hover:text-[#111111] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A3A3A3]"
        >
          <Icon size={17} aria-hidden="true" className="shrink-0" />
          <span>{label}</span>
        </a>
      ))}
    </nav>
  );

  return (
    <AuthedLayout title="Varban Assistant" subtitle="Your Skydale Global Market assistant">
      <div className="flex h-full min-h-0 w-full flex-col overflow-hidden rounded-none border-0 bg-white text-[#191719] lg:min-h-0 lg:flex-row">
        <div className="relative z-30 shrink-0 lg:hidden">
          <div className="flex items-center justify-between border-b border-[#E7E3E0] bg-white px-3 py-2.5">
            <span className="text-sm font-semibold text-[#111111]">Varban Assistant</span>
            <button
              type="button"
              aria-label={mobileMenuOpen ? 'Close AI workspace menu' : 'Open AI workspace menu'}
              aria-expanded={mobileMenuOpen}
              aria-controls="mobile-ai-workspace-menu"
              onClick={() => setMobileMenuOpen(open => !open)}
              className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg border border-[#E7E3E0] bg-white text-[#333333] transition-colors hover:bg-[#F3F4F6] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A3A3A3]"
            >
              {mobileMenuOpen ? <X size={19} aria-hidden="true" /> : <Menu size={19} aria-hidden="true" />}
            </button>
          </div>
          <div
            id="mobile-ai-workspace-menu"
            hidden={!mobileMenuOpen}
            className="absolute left-0 right-0 top-full border-b border-[#E7E3E0] bg-white p-3 shadow-xl"
          >
            {navigation()}
            <Link href="/client/dashboard" onClick={() => setMobileMenuOpen(false)} className="mt-2 flex min-h-11 items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-[#525252] hover:bg-[#F3F4F6] hover:text-[#111111]">
              <LayoutDashboard size={17} aria-hidden="true" /> Back to dashboard
            </Link>
          </div>
        </div>

        <aside className="hidden w-60 shrink-0 border-r border-[#E7E3E0] bg-white p-4 text-[#111111] lg:block">
          <Link href="/client/dashboard" className="mb-4 flex min-h-11 items-center gap-2 rounded-lg px-3 py-2 text-sm text-[#525252] transition-colors hover:bg-[#F3F4F6] hover:text-[#111111]">
            <LayoutDashboard size={16} aria-hidden="true" /> Back to dashboard
          </Link>
          <p className="px-3 pb-2 pt-1 text-[10px] font-semibold uppercase tracking-[.18em] text-[#737373]">Varban Assistant</p>
          {navigation()}
          <div className="mt-5 rounded-xl border border-[#E7E3E0] bg-[#F7FBF7] p-3">
            <p className="text-xs font-semibold text-[#111111]">Conversations</p>
            <p className="mt-1 text-xs leading-5 text-[#737373]">Your saved support conversation appears in the chat panel.</p>
            <a href="#ai-conversation" className="mt-3 block rounded-md bg-[#F3F4F6] px-2.5 py-2 text-xs text-[#404040] hover:bg-[#E7E3E0]">Open current conversation</a>
          </div>
        </aside>

        <div id="ai-assistant" className="min-h-0 min-w-0 flex-1 scroll-mt-24">
          <ChatSupport embedded />
        </div>
      </div>
    </AuthedLayout>
  );
}
