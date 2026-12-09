"use client";

import AppSelect from "@/components/ui/app-select";

import React, { useState } from "react";
import { Mail, ShieldCheck, MapPin, Send, Check } from "lucide-react";
import { useUser, useFirestore } from "@/firebase";
import { useTranslation } from "@/app/lib/i18n-context";
import { marketingCopy as m } from "@/app/lib/marketing-copy";
import { useCompanyProfile } from "@/app/lib/use-company";
import { collection, addDoc, serverTimestamp } from "firebase/firestore";

export default function ContactPage() {
  const { user } = useUser();
  const db = useFirestore();
  const { t, locale } = useTranslation();
  const company = useCompanyProfile();

  const [submitted, setSubmitted] = useState(false);
  const [status, setStatus] = useState("idle");
  const [formData, setFormData] = useState({
    name: "",
    email: user?.email || "",
    topic: "General Question",
    message: ""
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!db) return;
    
    setStatus("loading");
    try {
      await addDoc(collection(db, "contact_messages"), {
        fullName: formData.name,
        email: formData.email,
        topic: formData.topic,
        message: formData.message,
        status: "New",
        timestamp: serverTimestamp(),
        userId: user?.uid || "anonymous"
      });
      setSubmitted(true);
    } catch (err) {
      alert("Transmission failure: Connection interrupted.");
    } finally {
      setStatus("idle");
    }
  };

  return (
    <div className="bg-[#F0F8F2] min-h-screen py-20 px-4">
      <div className="max-w-6xl mx-auto">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12">
          <div className="lg:col-span-4 space-y-12">
            <div>
              <span className="text-[10px] font-bold text-[#35B83A] uppercase tracking-[0.2em] block mb-4">{t('nav.contact')}</span>
              <h1 className="text-4xl font-bold uppercase tracking-tight text-[#172B45] font-display leading-tight">
                Support Desk.
              </h1>
              <p className="text-sm text-[#788596] mt-6 leading-relaxed">
                Our team is available 24/7 for technical help, account questions, or institutional partnerships.
              </p>
            </div>

            <div className="space-y-8">
              {[
                { icon: Mail, title: "Email", detail: company.supportEmail },
                { icon: MapPin, title: `${company.registeredOffice.label} (${company.registeredOffice.country})`, detail: company.registeredOffice.address }
              ].map((item, idx) => (
                <div key={idx} className="flex items-start space-x-4">
                  <item.icon className="w-5 h-5 text-[#35B83A] shrink-0 mt-1" />
                  <div>
                    <h4 className="text-[10px] font-bold uppercase tracking-widest text-[#172B45]">{item.title}</h4>
                    <p className="text-xs text-[#788596] mt-1">{item.detail}</p>
                  </div>
                </div>
              ))}
            </div>

            {user && (
              <div className="bg-white border border-[#DDE8DF] p-6 border-b-4 border-b-[#35B83A] shadow-sm">
                <ShieldCheck className="w-8 h-8 text-[#35B83A] mb-4" />
                <h4 className="text-xs font-bold uppercase tracking-wider mb-2 text-[#172B45]">{m(locale, "priorityHelp")}</h4>
                <p className="text-[10px] text-[#788596] leading-relaxed">
                  As an active member, your messages are moved to the front of our support queue.
                </p>
              </div>
            )}
          </div>

          <div className="lg:col-span-8">
            {submitted ? (
              <div className="bg-white border border-[#DDE8DF] p-12 text-center space-y-4 shadow-sm h-full flex flex-col justify-center">
                <div className="w-12 h-12 bg-[#35B83A]/10 border border-[#35B83A] rounded-full flex items-center justify-center mx-auto mb-4">
                  <Check className="w-6 h-6 text-[#35B83A]" />
                </div>
                <h3 className="text-xl font-bold uppercase tracking-tight text-[#172B45]">{m(locale, "messageSent")}</h3>
                <p className="text-xs text-[#788596] leading-relaxed max-w-sm mx-auto">
                  We have received your message. Our team will get back to you by email shortly.
                </p>
                <button 
                  onClick={() => setSubmitted(false)} 
                  className="text-[10px] font-bold text-[#172B45] uppercase tracking-widest underline mt-4"
                >
                  Send Another {m(locale, "message")}
                </button>
              </div>
            ) : (
              <div className="bg-white border border-[#DDE8DF] p-8 shadow-sm">
                <div className="border-b border-[#DDE8DF] pb-6 mb-8">
                  <h2 className="text-xl font-bold uppercase tracking-tight text-[#172B45]">
                    Send a Message
                  </h2>
                  <p className="text-[11px] text-[#788596] mt-2 uppercase tracking-wider font-bold">
                    Direct access to the Varban support team.
                  </p>
                </div>

                <form onSubmit={handleSubmit} className="space-y-6">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div>
                      <label className="text-[9px] font-bold text-[#788596] uppercase tracking-widest block mb-1.5">{m(locale, "yourName")}</label>
                      <input 
                        required 
                        type="text" 
                        value={formData.name}
                        onChange={(e) => setFormData({...formData, name: e.target.value})}
                        className="w-full text-xs p-3 border border-[#DDE8DF] focus:outline-none focus:border-[#172B45] bg-[#F0F8F2]" 
                      />
                    </div>
                    <div>
                      <label className="text-[9px] font-bold text-[#788596] uppercase tracking-widest block mb-1.5">{m(locale, "yourEmail")}</label>
                      <input 
                        required 
                        type="email" 
                        value={formData.email}
                        onChange={(e) => setFormData({...formData, email: e.target.value})}
                        className="w-full text-xs p-3 border border-[#DDE8DF] focus:outline-none focus:border-[#172B45] bg-[#F0F8F2]" 
                      />
                    </div>
                  </div>

                  <div>
                    <label className="text-[9px] font-bold text-[#788596] uppercase tracking-widest block mb-1.5">{m(locale, "topic")}</label>
                    <AppSelect 
                      value={formData.topic}
                      onChange={(e) => setFormData({...formData, topic: e.target.value})}
                      className="w-full text-xs p-3 border border-[#DDE8DF] focus:outline-none focus:border-[#172B45] bg-[#F0F8F2] appearance-none cursor-pointer"
                    >
                      <option>{m(locale, "generalQuestion")}</option>
                      <option>{m(locale, "accountIssue")}</option>
                      <option>{m(locale, "paymentIssue")}</option>
                      <option>{m(locale, "technicalProblem")}</option>
                      <option>{m(locale, "institutionalPartnership")}</option>
                    </AppSelect>
                  </div>

                  <div>
                    <label className="text-[9px] font-bold text-[#788596] uppercase tracking-widest block mb-1.5">Message</label>
                    <textarea 
                      required 
                      rows={5} 
                      value={formData.message}
                      onChange={(e) => setFormData({...formData, message: e.target.value})}
                      className="w-full text-xs p-3 border border-[#DDE8DF] focus:outline-none focus:border-[#172B45] bg-[#F0F8F2]" 
                      placeholder="How can we help you?"
                    ></textarea>
                  </div>

                  <button 
                    type="submit" 
                    disabled={status === 'loading'}
                    className="w-full btn-institutional-primary flex items-center justify-center space-x-2 py-4"
                  >
                    {status === 'loading' ? "Sending..." : (
                      <>
                        <span>{m(locale, "sendContactMessage")}</span>
                        <Send className="w-3.5 h-3.5" />
                      </>
                    )}
                  </button>
                </form>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
