'use client';

import AppSelect from '@/components/ui/app-select';

/**
 * @fileOverview Institutional Support Desk.
 * Handles inquiry transmission to Firestore and provides professional success confirmation via in-house modal.
 */

import React, { useState } from "react";
import Link from "next/link";
import { Mail, MapPin, MessageSquare, Clock, ArrowLeft, CheckCircle2, X, Send, ShieldCheck } from "lucide-react";
import { useUser, useFirestore } from "@/firebase";
import { collection, addDoc, serverTimestamp } from "firebase/firestore";
import { useTranslation } from "@/app/lib/i18n-context";
import { marketingCopy as m } from "@/app/lib/marketing-copy";
import { Card } from "@/components/ui/card";
import { cn } from "@/app/lib/utils";
import { useCompanyProfile } from "@/app/lib/use-company";

export default function AboutContactPage() {
  const { user } = useUser();
  const db = useFirestore();
  const { t, locale } = useTranslation();
  const company = useCompanyProfile();

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [successModal, setSuccessModal] = useState<{ show: boolean; ref: string }>({ show: false, ref: "" });
  const [formData, setFormData] = useState({
    fullName: user?.displayName || "",
    email: user?.email || "",
    topic: "General Platform Inquiry",
    message: ""
  });

  const navTabs = [
    { label: "Company Overview", href: "/about", active: false },
    { label: "Registration & Security", href: "/about/licenses", active: false },
    { label: "Careers & Culture", href: "/about/careers", active: false },
    { label: "Press & News", href: "/about/press", active: false },
    { label: "Contact & Support", href: "/about/contact", active: true },
  ];

  const offices = [company.registeredOffice].map((o) => ({
    city: `${o.label} \u2014 ${o.city ? o.city + ", " : ""}${o.country}`,
    address: o.address,
    email: o.email || company.supportEmail,
  }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!db || isSubmitting) return;

    setIsSubmitting(true);
    const ticketRef = "TK-" + Math.floor(Math.random() * 900000 + 100000);

    try {
      await addDoc(collection(db, "contact_messages"), {
        ...formData,
        status: "New",
        timestamp: serverTimestamp(),
        userId: user?.uid || "anonymous",
        ref: ticketRef
      });

      setSuccessModal({ show: true, ref: ticketRef });
      setFormData({ ...formData, message: "" });
    } catch (err) {
      alert("Transmission Failure: Could not establish a secure handshake with the support node.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="bg-[#F0F8F2] min-h-screen py-12 text-[#172B45] relative">
      {/* Institutional Success Modal Overlay */}
      {successModal.show && (
        <div className="fixed inset-0 z-[500] flex items-center justify-center p-4 bg-[#172B45]/60 backdrop-blur-sm animate-in fade-in duration-300">
          <Card className="bg-white border-[#DDE8DF] w-full max-w-md shadow-2xl overflow-hidden animate-in zoom-in-95 duration-300">
            <div className="p-8 text-center space-y-6">
              <div className="w-16 h-16 bg-[#35B83A]/10 border border-[#35B83A] rounded-full flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-8 h-8 text-[#35B83A]" />
              </div>
              <div className="space-y-2">
                <h3 className="text-xl font-bold uppercase tracking-tight text-[#172B45]">{m(locale, "messageSent")}</h3>
                <p className="text-xs text-[#788596] leading-relaxed">
                  Your support ticket has been registered in the institutional ledger. Our global desk will review and respond via email within 24 business hours.
                </p>
              </div>
              <div className="p-4 bg-[#F0F8F2] border border-[#DDE8DF] font-mono">
                <span className="text-[9px] font-bold text-[#788596] uppercase tracking-widest block mb-1">{m(locale, "ticketReference")}</span>
                <span className="text-sm font-bold text-[#172B45] uppercase">#{successModal.ref}</span>
              </div>
              <button 
                onClick={() => setSuccessModal({ show: false, ref: "" })}
                className="w-full btn-institutional-primary py-4"
              >
                Return to Support Desk
              </button>
            </div>
          </Card>
        </div>
      )}

      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        {/* Page Header */}
        <div className="border-b border-[#DDE8DF] pb-8 mb-4">
          <div className="flex items-center space-x-2 text-[10px] font-bold text-[#35B83A] uppercase tracking-widest mb-2">
            <MessageSquare className="w-4 h-4" />
            <span>About Suite &mdash; 5 of 5</span>
          </div>
          <h1 className="text-3xl md:text-4xl font-bold uppercase tracking-tight text-[#172B45]">
            Support Desk
          </h1>
          <p className="text-xs text-[#788596] mt-3 leading-relaxed max-w-3xl">
            Institutional inquiry management and technical assistance. Our global desk monitors all transmissions 24/7.
          </p>
        </div>
        
        {/* Sub-Navigation */}
        <div className="flex overflow-x-auto no-scrollbar space-x-2 border-b border-[#DDE8DF] pb-4 mb-2">
          {navTabs.map((tab) => (
            <Link
              key={tab.href}
              href={tab.href}
              className={`px-4 py-2 text-[10px] font-bold uppercase tracking-wider whitespace-nowrap transition-colors border ${
                tab.active
                  ? "bg-[#172B45] text-white border-[#172B45]"
                  : "bg-white text-[#788596] border-[#DDE8DF] hover:bg-[#F0F8F2] hover:text-[#172B45]"
              }`}
            >
              {tab.label}
            </Link>
          ))}
        </div>

        {/* Global Offices Grid */}
        <div className="bg-white border border-[#DDE8DF] p-8 md:p-12 space-y-8 mb-4 shadow-sm">
          <div>
            <span className="text-[10px] font-bold text-[#35B83A] uppercase tracking-widest block mb-1">{m(locale, "internationalNetwork")}</span>
            <h2 className="text-xl font-bold uppercase tracking-tight text-[#172B45]">{m(locale, "officeLocations")}</h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {offices.map((office, idx) => (
              <div key={idx} className="p-6 border border-[#DDE8DF] bg-[#F0F8F2] space-y-3">
                <div className="flex items-center space-x-2">
                  <MapPin className="w-4 h-4 text-[#35B83A]" />
                  <h3 className="text-xs font-bold uppercase tracking-wider text-[#172B45]">{office.city}</h3>
                </div>
                <p className="text-xs text-[#788596] leading-relaxed">{office.address}</p>
                <div className="pt-2 border-t border-[#DDE8DF] space-y-1 font-mono text-[10px] text-[#172B45]">
                  <div className="flex items-center space-x-2">
                    <Mail className="w-3 h-3 text-[#788596]" />
                    <span>{office.email}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Contact Support Ticket Form */}
        <div className="bg-white border border-[#DDE8DF] p-8 md:p-12 space-y-6 mb-4 shadow-sm">
          <div>
            <span className="text-[10px] font-bold text-[#35B83A] uppercase tracking-widest block mb-1">{m(locale, "directSupportTicket")}</span>
            <h2 className="text-xl font-bold uppercase tracking-tight text-[#172B45]">{m(locale, "submitInquiry")}</h2>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="text-[10px] font-bold uppercase text-[#788596] block mb-1">{m(locale, "fullName")}</label>
                <input 
                  required 
                  type="text" 
                  value={formData.fullName}
                  onChange={(e) => setFormData({ ...formData, fullName: e.target.value })}
                  placeholder="e.g. John Doe" 
                  className="w-full p-3 bg-[#F0F8F2] border border-[#DDE8DF] text-xs font-mono outline-none focus:border-[#35B83A]" 
                />
              </div>
              <div>
                <label className="text-[10px] font-bold uppercase text-[#788596] block mb-1">{m(locale, "emailAddress")}</label>
                <input 
                  required 
                  type="email" 
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  placeholder="trader@domain.com" 
                  className="w-full p-3 bg-[#F0F8F2] border border-[#DDE8DF] text-xs font-mono outline-none focus:border-[#35B83A]" 
                />
              </div>
            </div>

            <div>
              <label className="text-[10px] font-bold uppercase text-[#788596] block mb-1">{m(locale, "inquiryCategory")}</label>
              <AppSelect 
                value={formData.topic}
                onChange={(e) => setFormData({ ...formData, topic: e.target.value })}
                className="w-full p-3 bg-[#F0F8F2] border border-[#DDE8DF] text-xs font-mono outline-none focus:border-[#35B83A] appearance-none"
              >
                <option>{m(locale, "generalPlatformInquiry")}</option>
                <option>{m(locale, "accountVerification")}</option>
                <option>{m(locale, "depositWithdrawalHelp")}</option>
                <option>{m(locale, "liquidityPartnership")}</option>
                <option>{m(locale, "technicalIssue")}</option>
              </AppSelect>
            </div>

            <div>
              <label className="text-[10px] font-bold uppercase text-[#788596] block mb-1">{m(locale, "messageDetails")}</label>
              <textarea 
                required 
                rows={4} 
                value={formData.message}
                onChange={(e) => setFormData({ ...formData, message: e.target.value })}
                placeholder="Describe your inquiry with as much detail as possible..." 
                className="w-full p-3 bg-[#F0F8F2] border border-[#DDE8DF] text-xs outline-none focus:border-[#35B83A]"
              ></textarea>
            </div>

            <button 
              type="submit" 
              disabled={isSubmitting}
              className="px-8 py-3.5 bg-[#172B45] hover:bg-[#35B83A] text-white text-[10px] font-bold uppercase tracking-widest text-center whitespace-nowrap"
            >
              {isSubmitting ? (
                <>
                  <Clock className="w-3.5 h-3.5 animate-spin inline-block mr-2" />
                  <span>{m(locale, "sending")}</span>
                </>
              ) : (
                <>
                  <Send className="w-3.5 h-3.5 inline-block mr-2" />
                  <span>Transmit Support Ticket &rarr;</span>
                </>
              )}
            </button>
          </form>
        </div>

        <div className="p-4 bg-[#F0F8F2] border border-[#DDE8DF] flex items-start gap-3">
          <Clock className="w-4 h-4 text-[#35B83A] shrink-0 mt-0.5" />
          <p className="text-[9px] text-[#788596] uppercase font-bold leading-relaxed">
            All institutional inquiries are logged in our immutable support ledger. For urgent trade settlement issues, please include the specific order reference token in your message payload.
          </p>
        </div>

        {/* Footer Navigation Switcher */}
        <div className="flex justify-between items-center text-xs pt-4">
          <Link href="/about/press" className="font-bold text-[#788596] hover:text-[#172B45] flex items-center gap-1">
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Prev: Press & Media</span>
          </Link>
          <span className="text-[#788596]">About Page 5 of 5</span>
          <Link href="/" className="font-bold text-[#35B83A] hover:underline">
            Back to Home
          </Link>
        </div>

      </div>
    </div>
  );
}
