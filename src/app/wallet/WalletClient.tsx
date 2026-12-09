"use client";

import { useState, useEffect, useMemo } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import AuthedLayout from "@/components/layout/AuthedLayout";
import { Card } from "@/components/ui/card";
import {
  Wallet,
  ArrowDownCircle,
  ArrowUpCircle,
  Activity,
  Bitcoin,
  Building2,
  CreditCard,
  ArrowDownLeft,
  ArrowUpRight,
  Download,
  Check,
  Shield
} from "lucide-react";
import { useUser, useDoc, useCollection, useFirestore } from "@/firebase";
import { useTranslation } from "@/app/lib/i18n-context";
import { cn } from "@/app/lib/utils";
import CryptoDepositForm from "@/components/CryptoDepositForm";
import CryptoWithdrawForm from "@/components/CryptoWithdrawForm";
import dynamic from "next/dynamic";
import { TransactionReceipt } from "@/components/wallet/TransactionReceipt";
import html2canvas from "html2canvas";
import jsPDF from "jspdf";
import { collection, query, orderBy, limit } from "firebase/firestore";

const PaystackDepositForm = dynamic(() => import("@/components/PaystackDepositForm"), {
  ssr: false,
  loading: () => (
    <div className="max-w-2xl mx-auto p-12 text-center">
      <div className="w-6 h-6 border-2 border-[#35B83A] border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
      <p className="text-xs font-medium text-[#788596]">Loading payment gateway...</p>
    </div>
  )
});


function formatTransactionDateTime(value: any, locale: string) {
  const date = value?.toDate ? value.toDate() : value instanceof Date ? value : value ? new Date(value) : null;
  if (!date || Number.isNaN(date.getTime())) return { date: "---", time: "---" };
  return {
    date: new Intl.DateTimeFormat(locale || "en-KE", { day: "2-digit", month: "short", year: "numeric", timeZone: "Africa/Nairobi" }).format(date),
    time: new Intl.DateTimeFormat(locale || "en-KE", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "Africa/Nairobi" }).format(date),
  };
}

type FundTab = 'overview' | 'deposit' | 'withdraw' | 'activity';
const PAYSTACK_CURRENCIES = ["USD", "NGN", "GHS", "ZAR", "KES"];

export default function WalletClient() {
  const { user } = useUser();
  const db = useFirestore();
  const router = useRouter();
  const searchParams = useSearchParams();
  const { t, formatNumber, formatDate, locale } = useTranslation();

  const { data: profile, loading: profileLoading } = useDoc<any>(db, user ? `users/${user.uid}` : null);

  const txQuery = useMemo(() => {
    if (!db || !user) return null;
    return query(collection(db, `users/${user.uid}/transactions`), orderBy("timestamp", "desc"), limit(50));
  }, [db, user]);

  const { data: transactions, loading: txLoading } = useCollection<any>(txQuery);

  const [activeTab, setActiveTab] = useState<FundTab>('overview');
  const [accountMode, setAccountMode] = useState<'REAL' | 'DEMO'>('REAL');
  const [demoBalance, setDemoBalance] = useState<number>(10000);

  const [activeReceiptTx, setActiveReceiptTx] = useState<any>(null);
  const [isDownloadingReceipt, setIsDownloadingReceipt] = useState(false);

  useEffect(() => {
    const tabParam = searchParams.get('tab') as FundTab;
    if (tabParam && ['overview', 'deposit', 'withdraw', 'activity'].includes(tabParam)) {
      setActiveTab(tabParam);
    }
  }, [searchParams]);

  const handleTabChange = (tab: FundTab) => {
    setActiveTab(tab);
    const params = new URLSearchParams(window.location.search);
    params.set('tab', tab);
    router.replace(`/wallet?${params.toString()}`);
  };

  const handleDownloadReceipt = async (tx: any) => {
    setActiveReceiptTx(tx);
    setIsDownloadingReceipt(true);
    setTimeout(async () => {
      const element = document.getElementById('institutional-receipt-render');
      if (element) {
        try {
          const canvas = await html2canvas(element, { scale: 2, backgroundColor: "#FFFFFF", logging: false });
          const imgData = canvas.toDataURL('image/png');
          const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: [80, (canvas.height * 80) / canvas.width] });
          pdf.addImage(imgData, 'PNG', 0, 0, 80, (canvas.height * 80) / canvas.width);
          pdf.save(`varban_receipt_${tx.id}.pdf`);
        } catch (err) { console.error("Receipt generation failure:", err); }
        finally { setIsDownloadingReceipt(false); setActiveReceiptTx(null); }
      }
    }, 100);
  };

  const activeBalance = accountMode === 'REAL' ? (profile?.balance || 0) : demoBalance;
  const activeEquity = accountMode === 'REAL' ? (profile?.equity || profile?.balance || 0) : demoBalance;

  return (
    <AuthedLayout title={t('nav.wallet')} subtitle="Unified financial administration and ledger workspace">


      <div className="fixed -left-[9999px] top-0 opacity-0 pointer-events-none">
        {activeReceiptTx && <TransactionReceipt id="institutional-receipt-render" transaction={activeReceiptTx} profile={{ ...profile, id: user?.uid }} />}
      </div>

      <div className="max-w-6xl mx-auto space-y-6">
        <div className="flex rounded-xl border border-[#DDE8DF] bg-white sticky top-[-1px] z-20 overflow-x-auto no-scrollbar p-1">
          {[
            { id: 'overview', label: 'Overview', icon: Wallet },
            { id: 'deposit', label: t('wallet.deposit'), icon: ArrowDownCircle },
            { id: 'withdraw', label: t('wallet.withdraw'), icon: ArrowUpCircle },
            { id: 'activity', label: 'Transactions', icon: Activity },
          ].map((tab) => (
            <button key={tab.id} onClick={() => handleTabChange(tab.id as FundTab)} className={cn("flex-1 min-w-[120px] py-2.5 px-4 rounded-lg text-xs font-semibold flex items-center justify-center space-x-2 transition-all", activeTab === tab.id ? "bg-[#E7F7E8] text-[#248F29]" : "text-[#788596] hover:text-[#172B45] hover:bg-[#F7FBF8]")}>
              <tab.icon className={cn("w-4 h-4", activeTab === tab.id ? "text-[#35B83A]" : "text-[#788596]")} /> <span>{tab.label}</span>
            </button>
          ))}
        </div>

        <div className="animate-in fade-in slide-in-from-bottom-2 duration-300">
          {activeTab === 'overview' && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <Card className="bg-white border-[#DDE8DF] p-7 md:col-span-2 relative overflow-hidden">
                  <div className="relative z-10 flex justify-between items-start">
                    <div>
                      <span className="text-xs font-medium text-[#788596] block mb-1">{accountMode === 'REAL' ? t('wallet.liquidBalance') : t('wallet.practiceAllocation')}</span>
                      <h2 className="text-3xl sm:text-4xl font-mono font-bold tracking-tight text-[#172B45]">{profileLoading ? "..." : `$${formatNumber(activeBalance, { minimumFractionDigits: 2 })}`}</h2>
                      <div className="mt-6 flex flex-wrap gap-3">
                        <button onClick={() => handleTabChange('deposit')} className="rounded-lg px-5 py-2.5 bg-[#35B83A] text-white text-xs font-semibold hover:bg-[#2CA331] transition-colors flex items-center gap-2"><ArrowDownLeft className="w-4 h-4" /> {t('wallet.deposit')}</button>
                        <button onClick={() => handleTabChange('withdraw')} className="rounded-lg px-5 py-2.5 bg-white border border-[#DDE8DF] text-[#172B45] text-xs font-semibold hover:bg-[#F7FBF8] transition-colors flex items-center gap-2"><ArrowUpRight className="w-4 h-4 text-[#35B83A]" /> {t('wallet.withdraw')}</button>
                      </div>
                    </div>
                    <Wallet className="w-10 h-10 text-[#DDE8DF]" />
                  </div>
                </Card>
                <Card className="bg-white text-[#172B45] border-[#DDE8DF] p-7 border-l-4 border-l-[#35B83A]">
                  <span className="text-xs font-semibold text-[#788596] block mb-5">{t('wallet.accountMetrics')}</span>
                  <div className="space-y-5">
                    <div><span className="text-xs text-[#788596] block mb-1">{t('wallet.totalEquity')}</span><span className="text-xl font-mono font-bold text-[#172B45]">${formatNumber(activeEquity, { minimumFractionDigits: 2 })}</span></div>
                    <div><span className="text-xs text-[#788596] block mb-1">{t('wallet.marketRisk')}</span><span className="text-xl font-mono font-bold text-[#DC2626]">${formatNumber(0, { minimumFractionDigits: 2 })}</span></div>
                  </div>
                </Card>
              </div>
            </div>
          )}
          {activeTab === 'deposit' && (
            <div className="space-y-6">
              <CryptoDepositForm />
            </div>
          )}
          {activeTab === 'withdraw' && (
            <div className="space-y-6">
              <CryptoWithdrawForm />
            </div>
          )}
          {activeTab === 'activity' && (
            <div className="space-y-6">
              <Card className="bg-white border-[#DDE8DF] overflow-hidden shadow-sm">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse min-w-[1100px]">
                    <thead>
                      <tr className="bg-[#F0F8F2] border-b border-[#DDE8DF] text-[#788596] text-[9px] font-bold uppercase tracking-widest">
                        <th className="p-4">Date</th>
                        <th className="p-4">Time (EAT)</th>
                        <th className="p-4">{t('tables.reference')}</th>
                        <th className="p-4">Operation</th>
                        <th className="p-4 text-right">Value</th>
                        <th className="p-4 text-center">{t('common.status')}</th>
                        <th className="p-4 text-center">Receipt</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#DDE8DF] text-[10px] font-mono">
                      {txLoading ? (
                        <tr><td colSpan={7} className="p-12 text-center">{t('common.loading')}</td></tr>
                      ) : transactions.length === 0 ? (
                        <tr><td colSpan={7} className="p-12 text-center uppercase tracking-widest font-bold opacity-30">No activity detected.</td></tr>
                      ) : transactions.map((tx: any) => (
                        <tr key={tx.id} className="hover:bg-[#F0F8F2] transition-colors group">
                          <td className="p-4 whitespace-nowrap">{formatTransactionDateTime(tx.timestamp ?? tx.createdAt, locale).date}</td>
                          <td className="p-4 whitespace-nowrap">{formatTransactionDateTime(tx.timestamp ?? tx.createdAt, locale).time}</td>
                          <td className="p-4 uppercase">{tx.ref || tx.id.slice(0, 10)}</td>
                          <td className="p-4">{tx.type}</td>
                          <td className="p-4 text-right">${formatNumber(tx.amount || 0, { minimumFractionDigits: 2 })}</td>
                          <td className="p-4 text-center">
                             <span className={cn("inline-flex rounded-full px-2.5 py-0.5 border text-[11px] font-semibold", tx.status === 'Confirmed' ? "border-[#35B83A]/30 bg-[#E7F7E8] text-[#248F29]" : "border-[#FDE68A] bg-[#FFFBEB] text-[#B45309]")}>
                               {tx.status}
                             </span>
                          </td>
                          <td className="p-4 text-center">
                            <button onClick={() => handleDownloadReceipt(tx)} disabled={isDownloadingReceipt} className="p-1.5 border border-[#DDE8DF] bg-white opacity-0 group-hover:opacity-100 transition-all">
                              <Download className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Card>
            </div>
          )}
        </div>
        <div className="p-4 bg-[#F0F8F2] border border-[#DDE8DF] flex items-start gap-3"><Shield className="w-4 h-4 text-[#C9A227] shrink-0 mt-0.5" /><p className="text-[9px] text-[#788596] uppercase font-bold leading-relaxed">{t('wallet.transparencyNotice')}</p></div>
      </div>
    </AuthedLayout>
  );
}
