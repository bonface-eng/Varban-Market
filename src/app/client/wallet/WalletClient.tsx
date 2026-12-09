"use client";

import AppSelect from "@/components/ui/app-select";
import CryptoWithdrawForm from "@/components/CryptoWithdrawForm";
import Cards from "react-credit-cards-2";
import "react-credit-cards-2/dist/es/styles-compiled.css";

import { useAccountMode } from "@/app/lib/use-account-mode";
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
  CreditCard,
  ArrowDownLeft,
  ArrowUpRight,
  Download,
  Shield,
  X,
  RefreshCcw,
  Loader2,
} from "lucide-react";
import { useUser, useCollection, useFirestore } from "@/firebase";
import { useTranslation } from "@/app/lib/i18n-context";
import { marketingCopy as m } from "@/app/lib/marketing-copy";
import { clientCopy as c } from "@/app/lib/client-copy";
import { cn } from "@/app/lib/utils";
import { TransactionReceipt } from "@/components/wallet/TransactionReceipt";
import html2canvas from "html2canvas";
import jsPDF from "jspdf";
import { collection, query, orderBy, limit, doc, updateDoc } from "firebase/firestore";
import { filterTransactionsByMode } from "@/app/lib/transaction-mode";
import AccountIdentityCard from "@/components/account/AccountIdentityCard";
import { authFetch } from "@/app/lib/auth-fetch";
import { setPracticeBalance, PRACTICE_INITIAL } from "@/app/lib/demo-wallet";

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
  const { t, formatNumber, locale } = useTranslation();

  const { profile, profileLoading, mode: accountMode, demoBalance } = useAccountMode();
  const officialPhone = String(profile?.profile?.phone || profile?.phoneNumber || profile?.profile?.phoneNumber || "").trim();
  const emailVerified = user?.emailVerified === true;
  const phoneDigits = officialPhone.replace(/\D/g, "");
  const hasValidOfficialPhone = /^254[17]\d{8}$/.test(phoneDigits) || /^0[17]\d{8}$/.test(phoneDigits) || /^[17]\d{8}$/.test(phoneDigits);

  const txQuery = useMemo(() => {
    if (!db || !user) return null;
    return query(collection(db, `users/${user.uid}/transactions`), orderBy("timestamp", "desc"), limit(50));
  }, [db, user]);

  const { data: transactions, loading: txLoading } = useCollection<any>(txQuery);

  const [activeTab, setActiveTab] = useState<FundTab>('overview');
  const [selectedDepositMethod, setSelectedDepositMethod] = useState<"mpesa" | "airtel" | "card" | "usdt" | null>(null);
  const [cardAmount, setCardAmount] = useState("25");
  const [cardCurrency, setCardCurrency] = useState("USD");

  const visibleTransactions = useMemo(
    () => filterTransactionsByMode(transactions ?? [], accountMode),
    [transactions, accountMode]
  );

  const [activeReceiptTx, setActiveReceiptTx] = useState<any>(null);
  const [mpesaAmount, setMpesaAmount] = useState("100");
  const [mpesaPaymentId, setMpesaPaymentId] = useState<string | null>(null);
  const [mpesaStatus, setMpesaStatus] = useState("");
  const [mpesaBusy, setMpesaBusy] = useState(false);
  const [cryptoAmountUsdt, setCryptoAmountUsdt] = useState("25");
  const [cryptoTxHash, setCryptoTxHash] = useState("");
  const [cryptoStatus, setCryptoStatus] = useState("");
  const [cryptoBusy, setCryptoBusy] = useState(false);
  const [withdrawAmount, setWithdrawAmount] = useState("");
  const [withdrawBusy, setWithdrawBusy] = useState(false);
  const [withdrawStatus, setWithdrawStatus] = useState("");
  const [withdrawQuote, setWithdrawQuote] = useState<{ amountUsd: number; payoutAmountKes: number; exchangeRateKesPerUsd: number; feeUsd: number } | null>(null);
  const [isDownloadingReceipt, setIsDownloadingReceipt] = useState(false);
  const [isResetting, setIsResetting] = useState(false);

  useEffect(() => {
    if (!selectedDepositMethod) return;
    const previousOverflow = document.body.style.overflow;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !mpesaBusy && !cryptoBusy) setSelectedDepositMethod(null);
    };
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [selectedDepositMethod, mpesaBusy, cryptoBusy]);

  useEffect(() => {
    const tabParam = searchParams.get('tab') as FundTab;
    if (tabParam && ['overview', 'deposit', 'withdraw', 'activity'].includes(tabParam)) {
      setActiveTab(tabParam);
    }
    if (tabParam === "deposit") {
      const methodParam = searchParams.get("method");
      if (methodParam === "mpesa") setSelectedDepositMethod("mpesa");
      else if (methodParam === "crypto" || methodParam === "usdt") setSelectedDepositMethod("usdt");
      else if (methodParam === "card") setSelectedDepositMethod("card");
    }
  }, [searchParams]);

  const handleTabChange = (tab: FundTab) => {
    setActiveTab(tab);
    if (tab !== "deposit") setSelectedDepositMethod(null);
    const params = new URLSearchParams(window.location.search);
    params.set('tab', tab);
    router.replace(`/client/wallet?${params.toString()}`);
  };

  const handleResetBalance = async () => {
    if (!user?.uid || !db || isResetting) return;
    setIsResetting(true);
    try {
      await updateDoc(doc(db, 'users', user.uid), {
        demoBalance: PRACTICE_INITIAL,
        demoBalanceUpdatedAt: Date.now()
      });
      setPracticeBalance(PRACTICE_INITIAL);
    } catch (error) {
      console.error("Balance reset failure:", error);
    } finally {
      setIsResetting(false);
    }
  };

  const handleMpesaDeposit = async () => {
    if (!user || mpesaBusy) return;
    if (accountMode !== "REAL") {
      setMpesaStatus("Switch to your Real account before making an M-PESA deposit.");
      return;
    }
    if (!emailVerified) {
      setMpesaStatus("Verify your email address before using M-PESA deposits.");
      return;
    }
    if (!hasValidOfficialPhone) {
      setMpesaStatus("Add a valid Kenyan mobile number to your account profile before requesting an M-PESA prompt.");
      return;
    }
    const amountKes = Number(mpesaAmount);
    if (!Number.isSafeInteger(amountKes) || amountKes < 10 || amountKes > 250000) {
      setMpesaStatus("Enter a whole-number amount between KES 10 and KES 250,000.");
      return;
    }
    setMpesaBusy(true);
    setMpesaStatus("Sending a secure payment request…");
    setMpesaPaymentId(null);
    try {
      const response = await authFetch(user, "/api/payments/mpesa/stk-push", {
        method: "POST",
        headers: { "Idempotency-Key": crypto.randomUUID() },
        body: JSON.stringify({ amountKes }),
      });
      const result = await response.json();
      if (result.paymentId) setMpesaPaymentId(result.paymentId);
      if (!response.ok) throw new Error(result.error || "Could not start the M-Pesa payment.");
      if (result.reused) {
        setMpesaStatus(result.message || "A previous M-Pesa request is still active. No new prompt was sent; check the existing payment status.");
      } else if (result.promptAccepted) {
        setMpesaStatus("Safaricom accepted the STK request. Check your saved profile number for the M-Pesa prompt. " +
          (result.accountReference ? "Account reference: " + result.accountReference + ". " : "") +
          (result.amountUsd ? "Estimated wallet credit: $" + Number(result.amountUsd).toFixed(2) + "." : ""));
      } else {
        setMpesaStatus(result.message || "Check your phone and enter your M-Pesa PIN.");
      }
    } catch (error) {
      setMpesaStatus(error instanceof Error ? error.message : "Could not start the M-Pesa payment.");
    } finally { setMpesaBusy(false); }
  };

  const handleMpesaStatus = async () => {
    if (!user || !mpesaPaymentId || mpesaBusy) return;
    setMpesaBusy(true);
    setMpesaStatus("Checking payment with Safaricom…");
    try {
      const response = await authFetch(user, "/api/payments/mpesa/status?paymentId=" + encodeURIComponent(mpesaPaymentId));
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not check payment status.");
      setMpesaStatus(result.status === "Confirmed"
        ? "Payment confirmed. KES " + Number(result.amountKes).toLocaleString("en-KE") + " (USD " + Number(result.amountUsd).toFixed(2) + ") has been added to your wallet."
        : result.status === "Failed" || result.status === "Cancelled"
          ? "Safaricom reported that this payment attempt failed. Its pending reference has been released. You may start a new M-PESA request."
          : result.status === "InitiationUnknown"
            ? "Safaricom did not provide a confirmed initiation response. This attempt is retained for review; you may start another M-PESA request."
            : "Safaricom still reports this payment as processing. This transaction remains in your activity for status checks; a new payment attempt is not blocked.");
    } catch (error) {
      setMpesaStatus(error instanceof Error
        ? error.message
        : "We could not reach Safaricom to check this transaction. The transaction remains available for review, and you may retry a new payment request.");
    } finally { setMpesaBusy(false); }
  };

  const handleCryptoDeposit = async () => {
    if (!user || cryptoBusy) return;
    const amountUsdt = Number(cryptoAmountUsdt);
    if (!Number.isFinite(amountUsdt) || amountUsdt < 0.01 || amountUsdt > 1_000_000 || !/^[a-fA-F0-9]{64}$/.test(cryptoTxHash.trim())) {
      setCryptoStatus("Enter a valid USDT amount and the 64-character TRON transaction ID.");
      return;
    }
    setCryptoBusy(true);
    setCryptoStatus("Submitting transaction for verification…");
    try {
      const response = await authFetch(user, "/api/payments/crypto/trc20/deposit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ amountUsdt, txHash: cryptoTxHash.trim() }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not submit the USDT transaction.");
      setCryptoStatus(`Transaction submitted. Reference: ${result.transactionId}. No wallet balance is credited until an administrator verifies the on-chain transfer.`);
      setCryptoTxHash("");
    } catch (error) {
      setCryptoStatus(error instanceof Error ? error.message : "Could not submit the USDT transaction.");
    } finally { setCryptoBusy(false); }
  };

  const handleWithdrawalQuote = async () => {
    if (!user || withdrawBusy) return;
    const amountUsd = Number(withdrawAmount);
    if (!Number.isFinite(amountUsd) || amountUsd < 1 || Math.round(amountUsd * 100) / 100 !== amountUsd) { setWithdrawStatus("Enter a valid USD amount with up to two decimal places."); return; }
    setWithdrawBusy(true); setWithdrawStatus("Calculating payout…");
    try {
      const response = await authFetch(user, "/api/client/withdrawals?amountUsd=" + encodeURIComponent(String(amountUsd)));
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not calculate payout.");
      setWithdrawQuote(result); setWithdrawStatus("");
    } catch (error) { setWithdrawQuote(null); setWithdrawStatus(error instanceof Error ? error.message : "Could not calculate payout."); }
    finally { setWithdrawBusy(false); }
  };

  const handleWithdrawalRequest = async () => {
    if (!user || withdrawBusy) return;
    const amountUsd = Number(withdrawAmount);
    if (!Number.isFinite(amountUsd) || amountUsd < 1 || Math.round(amountUsd * 100) / 100 !== amountUsd) { setWithdrawStatus("Enter a valid USD amount with up to two decimal places."); return; }
    if (!withdrawQuote || withdrawQuote.amountUsd !== amountUsd) { setWithdrawStatus("Preview the payout again before confirming."); return; }
    setWithdrawBusy(true); setWithdrawStatus("Submitting your withdrawal request…");
    try {
      const response = await authFetch(user, "/api/client/withdrawals", { method: "POST", body: JSON.stringify({ amountUsd, expectedRateKesPerUsd: withdrawQuote.exchangeRateKesPerUsd }) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not submit withdrawal.");
      setWithdrawStatus("Request submitted. USD " + Number(result.amountUsd).toFixed(2) + " is reserved and KES " + Number(result.payoutAmountKes).toLocaleString("en-KE") + " is locked at KES " + result.exchangeRateKesPerUsd + " per USD. An administrator must approve the payout.");
      setWithdrawAmount(""); setWithdrawQuote(null);
    } catch (error) { setWithdrawStatus(error instanceof Error ? error.message : "Could not submit withdrawal."); }
    finally { setWithdrawBusy(false); }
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
    <AuthedLayout title={t('nav.wallet')} subtitle={m(locale, "walletSubtitle")}>


      <div className="fixed -left-[9999px] top-0 opacity-0 pointer-events-none">
        {activeReceiptTx && <TransactionReceipt id="institutional-receipt-render" transaction={activeReceiptTx} profile={{ ...profile, id: user?.uid }} />}
      </div>

      <div className="max-w-6xl mx-auto space-y-6">
        <AccountIdentityCard />
        <section aria-label="Wallet sections" className="space-y-3">
          <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h2 className="text-base font-bold text-[#172B45]">Manage your wallet</h2>
              <p className="text-xs text-[#788596]">Choose a wallet section to view or manage your funds.</p>
            </div>
            <span className="text-[10px] font-semibold uppercase tracking-wider text-[#788596]">Wallet services</span>
          </div>
          <nav aria-label="Wallet pages" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {[
              { id: 'overview', label: 'Overview', description: 'Balance and account metrics', icon: Wallet },
              { id: 'deposit', label: t('wallet.deposit'), description: 'Add funds to your wallet', icon: ArrowDownCircle },
              { id: 'withdraw', label: t('wallet.withdraw'), description: 'Withdraw available funds', icon: ArrowUpCircle },
              { id: 'activity', label: 'Transactions', description: 'View your transactions and receipts', icon: Activity },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                aria-label={`${tab.label}: ${tab.description}`}
                aria-current={activeTab === tab.id ? "page" : undefined}
                aria-pressed={activeTab === tab.id}
                onClick={() => handleTabChange(tab.id as FundTab)}
                className={cn(
                  "group min-h-[100px] rounded-xl border p-4 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#35B83A] focus-visible:ring-offset-2",
                  activeTab === tab.id
                    ? "border-[#35B83A] bg-[#E7F7E8]/65"
                    : "border-[#DDE8DF] bg-white hover:border-[#B9E2BD] hover:bg-[#F7FBF8]"
                )}
              >
                <span className="flex items-center justify-between gap-2">
                  <span className={cn("flex h-9 w-9 items-center justify-center rounded-lg", activeTab === tab.id ? "bg-[#35B83A] text-white" : "bg-[#F0F8F2] text-[#263445] group-hover:bg-[#E7F7E8] group-hover:text-[#248F29]")}>
                    <tab.icon aria-hidden="true" className="h-4 w-4" />
                  </span>
                  {activeTab === tab.id && <span className="text-[11px] font-semibold text-[#248F29]">Selected</span>}
                </span>
                <span className="mt-3 block text-xs font-semibold text-[#172B45]">{tab.label}</span>
                <span className="mt-0.5 block text-[11px] leading-relaxed text-[#788596]">{tab.description}</span>
              </button>
            ))}
          </nav>
        </section>

        <div className="animate-in fade-in slide-in-from-bottom-2 duration-300">
          {activeTab === 'overview' && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                <Card className="bg-white border-[#DDE8DF] p-6 md:col-span-2 relative overflow-hidden">
                  <div className="relative z-10 flex justify-between items-start">
                    <div>
                      <span className="text-xs font-medium text-[#788596] block mb-1.5">{accountMode === 'REAL' ? t('wallet.liquidBalance') : t('wallet.practiceAllocation')}</span>
                      <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-[#172B45] tabular-nums">{profileLoading ? "..." : `$${formatNumber(activeBalance, { minimumFractionDigits: 2 })}`}</h2>
                      <div className="mt-5 flex flex-wrap gap-2.5">
                        <button onClick={() => handleTabChange('deposit')} aria-label="Open deposit page" className="h-10 px-4 bg-[#35B83A] text-white text-xs font-semibold hover:bg-[#2CA331] transition-colors flex items-center gap-1.5 rounded-lg"><ArrowDownLeft className="w-3.5 h-3.5" /> {t('wallet.deposit')}</button>
                        <button onClick={() => handleTabChange('withdraw')} aria-label="Open withdraw page" className="h-10 px-4 bg-white border border-[#DDE8DF] text-[#172B45] text-xs font-semibold hover:bg-[#F0F8F2] transition-colors flex items-center gap-1.5 rounded-lg"><ArrowUpRight className="w-3.5 h-3.5" /> {t('wallet.withdraw')}</button>
                        {accountMode === 'DEMO' && (
                          <button
                            onClick={handleResetBalance}
                            disabled={isResetting}
                            className="h-10 px-4 bg-white border border-[#DDE8DF] text-[#172B45] text-xs font-semibold hover:bg-[#F0F8F2] transition-colors flex items-center gap-1.5 rounded-lg"
                          >
                            {isResetting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCcw className="w-3.5 h-3.5 text-[#35B83A]" />}
                            Reset Practice Balance
                          </button>
                        )}
                      </div>
                    </div>
                    <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#E7F7E8] text-[#35B83A]">
                      <Wallet className="w-5 h-5" />
                    </span>
                  </div>
                </Card>
                <Card className="bg-white text-[#172B45] border-[#DDE8DF] p-6">
                  <span className="text-xs font-semibold text-[#172B45] block mb-4">{t('wallet.accountMetrics')}</span>
                  <div className="space-y-4">
                    <div><span className="text-xs text-[#788596] block mb-0.5">{t('wallet.totalEquity')}</span><span className="text-xl font-bold text-[#172B45] tabular-nums">${formatNumber(activeEquity, { minimumFractionDigits: 2 })}</span></div>
                    <div className="border-t border-[#E7EFE8] pt-3"><span className="text-xs text-[#788596] block mb-0.5">{t('wallet.marketRisk')}</span><span className="text-xl font-bold text-[#263445] tabular-nums">${formatNumber(0, { minimumFractionDigits: 2 })}</span></div>
                  </div>
                </Card>
              </div>
              <Card className="overflow-hidden border-[#DDE8DF] bg-white p-6 shadow-sm sm:p-8">
                <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
                  <div className="max-w-md">
                    <div className="flex items-center gap-2">
                      <CreditCard className="h-4 w-4 text-[#35B83A]" />
                      <span className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#788596]">Card design preview</span>
                    </div>
                    <h3 className="mt-2 text-base font-bold text-[#172B45]">Varban payment card</h3>
                    <p className="mt-1 text-xs leading-relaxed text-[#788596]">A preview of the proposed card appearance. Card issuing and ATM withdrawals are not currently enabled.</p>
                    <span className="mt-4 inline-flex items-center rounded-md border border-[#DDE8DF] bg-[#F0F8F2] px-2.5 py-1.5 text-[9px] font-bold uppercase tracking-wider text-[#788596]">Preview only · Not an issued card</span>
                  </div>
                  <div className="flex w-full justify-center lg:w-auto lg:justify-end" aria-label="Illustrative Varban Visa card preview">
                    <div className="w-full max-w-[330px] overflow-hidden rounded-xl [&_.rccs]:mx-auto [&_.rccs]:max-w-full [&_.rccs__card]:max-w-full">
                      <Cards number="0000000000000000" name="VARBAN MARKETS" expiry="••/••" cvc="" preview issuer="visa" />
                    </div>
                  </div>
                </div>
              </Card>
            </div>
          )}
          {activeTab === 'deposit' && (
            <div className="space-y-6">
              <Card className="bg-white border-[#DDE8DF] p-6 sm:p-8 shadow-sm">
                <div className="mb-6">
                  <h3 className="text-sm font-bold text-[#172B45]">Choose how to add funds</h3>
                  <p className="mt-1 text-xs leading-relaxed text-[#788596]">Select a payment method to open its secure deposit form.</p>
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  <button type="button" onClick={() => setSelectedDepositMethod("mpesa")} className="group min-h-[132px] rounded-xl border border-[#DDE8DF] bg-white p-4 text-left transition hover:border-[#35B83A] hover:bg-[#F7FBF8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#35B83A]">
                    <span className="flex h-10 items-center"><img src="https://commons.wikimedia.org/wiki/Special:FilePath/M-PESA_LOGO-01.svg" alt="M-PESA" className="h-9 w-auto max-w-[116px] object-contain" /></span>
                    <span className="mt-3 flex items-center justify-between gap-2"><span className="text-xs font-semibold text-[#172B45]">M-PESA</span><span className="rounded-full bg-[#E7F7E8] px-2.5 py-0.5 text-[10px] font-semibold text-[#248F29]">Available</span></span>
                    <span className="mt-1 block text-[11px] text-[#788596]">Receive a payment prompt on your phone</span>
                  </button>
                  <button type="button" onClick={() => setSelectedDepositMethod("airtel")} className="group min-h-[132px] rounded-xl border border-[#DDE8DF] bg-white p-4 text-left transition hover:border-[#DC2626]/40 hover:bg-[#FDF2F3] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#35B83A]">
                    <span className="flex h-10 items-center gap-2"><img src="https://commons.wikimedia.org/wiki/Special:FilePath/Airtel_logo.svg" alt="Airtel" className="h-9 w-9 object-contain" /><span className="text-sm font-bold tracking-tight text-[#E03A3E]">airtel <span className="font-normal">money</span></span></span>
                    <span className="mt-3 flex items-center justify-between gap-2"><span className="text-xs font-semibold text-[#172B45]">Airtel Money</span><span className="rounded-full bg-[#FDF2F3] px-2.5 py-0.5 text-[10px] font-semibold text-[#DC2626]">Temporarily paused</span></span>
                    <span className="mt-1 block text-[11px] text-[#788596]">Airtel mobile money deposits</span>
                  </button>
                  <button type="button" onClick={() => setSelectedDepositMethod("card")} className="group min-h-[132px] rounded-xl border border-[#DDE8DF] bg-white p-4 text-left transition hover:border-[#B9E2BD] hover:bg-[#F7FBF8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#35B83A]">
                    <span className="flex h-10 items-center"><img src="https://commons.wikimedia.org/wiki/Special:FilePath/Visa_2021.svg" alt="Visa" className="h-8 w-auto max-w-[96px] object-contain" /><CreditCard className="ml-3 h-6 w-6 text-[#263445]" /></span>
                    <span className="mt-3 flex items-center justify-between gap-2"><span className="text-xs font-semibold text-[#172B45]">Debit / Credit Card</span><span className="rounded-full bg-[#F0F8F2] px-2.5 py-0.5 text-[10px] font-semibold text-[#788596]">Paused</span></span>
                    <span className="mt-1 block text-[11px] text-[#788596]">Enter an amount and currency for card funding</span>
                  </button>
                  <button type="button" onClick={() => setSelectedDepositMethod("usdt")} className="group min-h-[132px] rounded-xl border border-[#DDE8DF] bg-white p-4 text-left transition hover:border-[#35B83A] hover:bg-[#F7FBF8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#35B83A]">
                    <span className="flex h-10 items-center"><Bitcoin className="h-8 w-8 text-[#35B83A]" /></span>
                    <span className="mt-3 flex items-center justify-between gap-2"><span className="text-xs font-semibold text-[#172B45]">USDT · TRC20</span><span className="rounded-full bg-[#E7F7E8] px-2.5 py-0.5 text-[10px] font-semibold text-[#248F29]">Manual review</span></span>
                    <span className="mt-1 block text-[11px] text-[#788596]">Confirm your transfer with amount and transaction ID</span>
                  </button>
                </div>
                <div className="mt-5 rounded-xl border border-[#DDE8DF] bg-[#F0F8F2] p-4 text-[11px] leading-relaxed text-[#788596]">
                  Deposits are credited only after the relevant payment provider or administrator confirms receipt. Demo accounts cannot receive real-money deposits.
                </div>
              </Card>

              {selectedDepositMethod && (
                <div className="fixed inset-0 z-[100] flex items-end justify-center bg-black/55 p-0 backdrop-blur-[2px] sm:items-center sm:p-4" onMouseDown={(event) => { if (event.target === event.currentTarget && !mpesaBusy && !cryptoBusy) setSelectedDepositMethod(null); }}>
                  <section role="dialog" aria-modal="true" aria-labelledby="deposit-dialog-title" className="flex max-h-[92dvh] w-full max-w-xl flex-col overflow-hidden rounded-t-3xl border border-[#DDE8DF] bg-white shadow-2xl sm:rounded-2xl">
                    <header className="flex shrink-0 items-start justify-between gap-4 border-b border-[#DDE8DF] p-5 sm:p-6">
                      <div>
                        <p className="text-[9px] font-bold uppercase tracking-[0.18em] text-[#788596]">Add funds</p>
                        <h3 id="deposit-dialog-title" className="mt-1 text-base font-bold text-[#172B45]">{selectedDepositMethod === "mpesa" ? "M-PESA deposit" : selectedDepositMethod === "airtel" ? "Airtel Money deposit" : selectedDepositMethod === "card" ? "Card deposit" : "USDT deposit · TRC20"}</h3>
                        <p className="mt-1 text-xs text-[#788596]">{selectedDepositMethod === "mpesa" ? "Use the official phone number saved in your profile to receive an STK prompt." : selectedDepositMethod === "airtel" ? "Airtel Money deposits are listed here while secure provider processing is being restored." : selectedDepositMethod === "card" ? "Set the deposit amount and currency before continuing to secure card checkout." : "Send USDT to the receiving address, then submit the transaction ID for review."}</p>
                      </div>
                      <button type="button" onClick={() => setSelectedDepositMethod(null)} disabled={mpesaBusy || cryptoBusy} aria-label="Close deposit dialog" className="rounded-full p-2 text-[#788596] hover:bg-[#F1F1EF] disabled:opacity-40"><X className="h-5 w-5" /></button>
                    </header>
                    <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-5 sm:p-6">
                      {accountMode !== "REAL" ? (
                        <div className="rounded-xl border border-[#DDE8DF] bg-[#F0F8F2] p-4 text-xs leading-relaxed text-[#788596]">Switch to your Real account to make a cash or crypto deposit. Practice funds cannot receive real-money payments.</div>
                      ) : selectedDepositMethod === "mpesa" ? (
                        <>
                          <label className="block text-xs font-semibold text-[#30343B]">Amount (KES)
                            <input type="number" min="10" max="250000" step="1" inputMode="numeric" value={mpesaAmount} onChange={event => setMpesaAmount(event.target.value)} className="mt-2 min-h-12 w-full rounded-xl border border-[#D9DDE2] bg-white px-4 text-sm text-[#172B45] outline-none focus:border-[#30343B]" placeholder="e.g. 1000" />
                          </label>
                          <div className="rounded-xl border border-[#DDE8DF] bg-[#F0F8F2] p-4 text-xs"><span className="block text-[10px] font-bold uppercase tracking-wider text-[#788596]">Official M-Pesa number</span><strong className="mt-2 block font-mono text-sm text-[#172B45]">{officialPhone || "Add a valid M-Pesa number in your profile"}</strong><p className="mt-2 text-[10px] leading-relaxed text-[#788596]">Payment prompts are sent only to the phone number saved in your profile.</p></div>
                          {!emailVerified && <p role="alert" className="rounded-xl border border-[#E8D9A7] bg-[#FFFBEB] p-3 text-xs text-[#70550F]">Verify your email address before using M-PESA deposits.</p>}
                          {emailVerified && !hasValidOfficialPhone && <p role="alert" className="rounded-xl border border-[#E8D9A7] bg-[#FFFBEB] p-3 text-xs text-[#70550F]">Add a valid Kenyan mobile number to your account profile before requesting an STK prompt.</p>}
                          <p className="text-[11px] leading-relaxed text-[#788596]">A secure M-PESA STK prompt will be sent to this number. The KES amount is converted to USD using the platform rate captured when the payment starts.</p>
                          <button type="button" onClick={handleMpesaDeposit} disabled={mpesaBusy || !emailVerified || !hasValidOfficialPhone || accountMode !== "REAL"} className="inline-flex min-h-11 w-full items-center justify-center rounded-lg bg-[#35B83A] px-6 text-xs font-semibold text-white hover:bg-[#2CA331] disabled:cursor-not-allowed disabled:opacity-50">{mpesaBusy ? "Please wait…" : "Send M-PESA prompt"}</button>
                          {mpesaPaymentId && <button type="button" onClick={handleMpesaStatus} disabled={mpesaBusy} className="min-h-11 w-full rounded-xl border border-[#D9DDE2] bg-white px-5 text-xs font-bold text-[#30343B] disabled:opacity-50">Check payment status</button>}
                          {mpesaStatus && <p aria-live="polite" className="rounded-xl border border-[#DDE8DF] bg-[#F0F8F2] p-4 text-xs leading-relaxed text-[#30343B]">{mpesaStatus}</p>}
                        </>
                      ) : selectedDepositMethod === "airtel" ? (
                        <div className="space-y-3 rounded-xl border border-[#F1D0D1] bg-[#FFF8F8] p-4">
                          <div className="flex items-center gap-2"><img src="https://commons.wikimedia.org/wiki/Special:FilePath/Airtel_logo.svg" alt="" className="h-8 w-8 object-contain" /><p className="text-sm font-bold text-[#B4232A]">Airtel Money</p></div>
                          <p className="text-xs leading-relaxed text-[#788596]">Airtel Money is visible again as an add-funds option. Payment prompts are temporarily paused until signed Airtel callbacks, idempotent payment reconciliation and server-side wallet settlement are verified.</p>
                          <p className="text-xs font-semibold text-[#30343B]">No payment has been initiated and your wallet will not be credited during this pause.</p>
                        </div>
                      ) : selectedDepositMethod === "card" ? (
                        <>
                          <label className="block text-xs font-semibold text-[#30343B]">Deposit amount
                            <input type="number" min="1" max="100000" step="0.01" inputMode="decimal" value={cardAmount} onChange={event => setCardAmount(event.target.value)} className="mt-2 min-h-12 w-full rounded-xl border border-[#D9DDE2] bg-white px-4 text-sm text-[#172B45]" placeholder="25.00" />
                          </label>
                          <label className="block text-xs font-semibold text-[#30343B]">Currency
                            <AppSelect value={cardCurrency} onChange={event => setCardCurrency(event.target.value)} className="mt-2 min-h-12 w-full rounded-xl border border-[#D9DDE2] bg-white px-4 text-sm text-[#172B45]">
                              {PAYSTACK_CURRENCIES.map(currency => <option key={currency} value={currency}>{currency}</option>)}
                            </AppSelect>
                          </label>
                          <div className="rounded-xl border border-[#E8D9A7] bg-[#FFFBEB] p-4">
                            <div className="flex items-start gap-2"><Shield className="mt-0.5 h-4 w-4 shrink-0 text-[#9A7416]" /><div><p className="text-xs font-bold text-[#70550F]">Card checkout is temporarily paused</p><p className="mt-1 text-[11px] leading-relaxed text-[#806B37]">Card details must be entered on Paystack's secure hosted checkout, never into Varban forms. Provider verification and server-side settlement are not enabled yet, so no card charge can be started and no balance will be credited.</p></div></div>
                          </div>
                          <button type="button" disabled className="min-h-12 w-full cursor-not-allowed rounded-xl bg-[#A6A6A6] px-6 text-xs font-bold text-white">Secure card checkout unavailable</button>
                        </>
                      ) : (
                        <>
                          <p className="text-[11px] leading-relaxed text-[#788596]">Send USDT on the TRON network only. Deposits are manually checked against the blockchain before your USD wallet is credited.</p>
                          <div className="rounded-xl border border-[#DDE8DF] bg-[#F0F8F2] p-3"><span className="block text-[9px] font-bold uppercase tracking-wider text-[#788596]">USDT receiving address · TRON TRC20</span><code className="mt-2 block break-all text-xs font-semibold text-[#172B45]">TA9BZBieW71V6xeaujYxQXBNv7A6yHs3gt</code><button type="button" onClick={() => navigator.clipboard?.writeText("TA9BZBieW71V6xeaujYxQXBNv7A6yHs3gt")} className="mt-2 text-[10px] font-bold text-[#35B83A]">Copy address</button></div>
                          <label className="block text-xs font-semibold text-[#30343B]">Amount (USDT)
                            <input type="number" min="0.01" max="1000000" step="0.000001" value={cryptoAmountUsdt} onChange={event => setCryptoAmountUsdt(event.target.value)} className="mt-2 min-h-12 w-full rounded-xl border border-[#D9DDE2] bg-white px-4 text-sm outline-none" />
                          </label>
                          <label className="block text-xs font-semibold text-[#30343B]">TRON transaction ID
                            <input value={cryptoTxHash} onChange={event => setCryptoTxHash(event.target.value)} maxLength={64} autoCapitalize="off" autoCorrect="off" spellCheck={false} className="mt-2 min-h-12 w-full rounded-xl border border-[#D9DDE2] bg-white px-4 text-xs font-mono outline-none" placeholder="64-character transaction hash" />
                          </label>
                          <p className="text-[11px] leading-relaxed text-[#788596]">The submitted transaction is reviewed by an administrator. Submission alone does not credit your USD balance.</p>
                          <button type="button" onClick={handleCryptoDeposit} disabled={cryptoBusy} className="min-h-11 w-full rounded-lg bg-[#35B83A] px-6 text-xs font-semibold text-white hover:bg-[#2CA331] disabled:opacity-50">{cryptoBusy ? "Submitting…" : "Submit USDT for verification"}</button>
                          {cryptoStatus && <p aria-live="polite" className="rounded-xl border border-[#DDE8DF] bg-[#F0F8F2] p-4 text-xs leading-relaxed text-[#30343B]">{cryptoStatus}</p>}
                        </>
                      )}
                    </div>
                  </section>
                </div>
              )}
            </div>
          )}
          {activeTab === 'withdraw' && (
            <div className="space-y-6">
              {accountMode !== "REAL" ? (
                <Card className="bg-white border-[#DDE8DF] p-6"><p className="text-xs text-[#788596]">Switch to your Real account to request a cash withdrawal. Practice funds cannot be paid out.</p></Card>
              ) : (
                <Card className="bg-white border-[#DDE8DF] p-6 sm:p-8 shadow-sm">
                  <div className="max-w-xl space-y-4">
                    <div className="flex items-start gap-3"><div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#DCE9DF] bg-white"><img src="https://commons.wikimedia.org/wiki/Special:FilePath/M-PESA_LOGO-01.svg" alt="M-PESA" className="h-7 w-9 object-contain" /></div><div><h3 className="text-sm font-bold text-[#172B45]">Withdraw to M-PESA</h3><p className="mt-1 text-xs leading-relaxed text-[#788596]">Your request is held for administrator approval. The KES amount and exchange rate are locked when you submit.</p></div></div>
                    <div className="rounded-xl border border-[#DDE8DF] bg-[#F0F8F2] p-4 text-xs"><div className="flex justify-between"><span className="text-[#788596]">Available USD balance</span><strong>${formatNumber(profile?.balance || 0, { minimumFractionDigits: 2 })}</strong></div><p className="mt-2 text-[#788596]">The final KES amount and rate will be shown after the server accepts your request.</p></div>
                    <label className="block text-xs font-semibold text-[#30343B]">Amount (USD)<input type="number" min="1" max="5000" step="0.01" inputMode="decimal" value={withdrawAmount} onChange={event => { setWithdrawAmount(event.target.value); setWithdrawQuote(null); }} className="mt-2 min-h-12 w-full rounded-xl border border-[#D9DDE2] bg-white px-4 text-sm text-[#172B45]" placeholder="e.g. 25.00" /></label>
                    <div className="rounded-xl border border-[#DDE8DF] bg-[#F0F8F2] p-4 text-xs"><span className="block text-[10px] font-bold uppercase tracking-wider text-[#788596]">Payout destination · M-Pesa</span><strong className="mt-2 block font-mono text-sm text-[#172B45]">{officialPhone || "Add a valid M-Pesa number in your profile"}</strong><p className="mt-2 text-[10px] leading-relaxed text-[#788596]">Withdrawals are sent to your saved official profile number. Update it from Account Profile before requesting a payout.</p></div>
                    <button type="button" onClick={handleWithdrawalQuote} disabled={withdrawBusy || !officialPhone} className="inline-flex min-h-12 items-center justify-center rounded-xl border border-[#D9DDE2] bg-white px-6 text-xs font-bold text-[#30343B] disabled:opacity-50">{withdrawBusy ? "Please wait…" : "Preview payout"}</button>
                    {withdrawQuote && <div className="rounded-xl border border-[#DDE8DF] bg-[#F0F8F2] p-4 text-xs space-y-2"><div className="flex justify-between"><span className="text-[#788596]">Withdrawal</span><strong>USD {withdrawQuote.amountUsd.toFixed(2)}</strong></div><div className="flex justify-between"><span className="text-[#788596]">Locked rate</span><strong>KES {withdrawQuote.exchangeRateKesPerUsd} / USD</strong></div><div className="flex justify-between"><span className="text-[#788596]">Varban platform fee</span><strong>USD {withdrawQuote.feeUsd.toFixed(2)}</strong></div><div className="flex justify-between border-t border-[#DDE8DF] pt-2"><span className="font-bold">Recipient receives</span><strong>KES {withdrawQuote.payoutAmountKes.toLocaleString("en-KE")}</strong></div></div>}
                    <button type="button" onClick={handleWithdrawalRequest} disabled={withdrawBusy || !officialPhone || !withdrawQuote || withdrawQuote.amountUsd !== Number(withdrawAmount)} className="inline-flex min-h-11 items-center justify-center rounded-lg bg-[#35B83A] px-6 text-xs font-semibold text-white hover:bg-[#2CA331] disabled:opacity-50">{withdrawBusy ? "Submitting…" : "Confirm withdrawal"}</button>
                    {withdrawStatus && <p aria-live="polite" className="rounded-xl border border-[#DDE8DF] bg-[#F0F8F2] p-4 text-xs leading-relaxed text-[#30343B]">{withdrawStatus}</p>}
                  </div>
                </Card>
              )}
            </div>
          )}
          {activeTab === "withdraw" && accountMode === "REAL" && <CryptoWithdrawForm />}
          {activeTab === 'activity' && (
            <div className="space-y-6">
              <Card className="bg-white border-[#DDE8DF] overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse min-w-[960px]">
                    <thead>
                      <tr className="bg-[#F7FBF8] border-b border-[#DDE8DF] text-[#788596] text-[11px] font-semibold">
                        <th className="px-4 py-3.5">Date</th>
                        <th className="px-4 py-3.5">Time (EAT)</th>
                        <th className="px-4 py-3.5">{t('tables.reference')}</th>
                        <th className="px-4 py-3.5">{m(locale, "operation")}</th>
                        <th className="px-4 py-3.5 text-right">{m(locale, "value")}</th>
                        <th className="px-4 py-3.5 text-center">{t('common.status')}</th>
                        <th className="px-4 py-3.5 text-center">{m(locale, "receipt")}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E7EFE8] text-xs">
                      {txLoading ? (
                        <tr><td colSpan={7} className="p-12 text-center text-[#788596]">{t('common.loading')}</td></tr>
                      ) : visibleTransactions.length === 0 ? (
                        <tr><td colSpan={7} className="p-12 text-center text-xs text-[#788596]">{m(locale, "noActivity")}</td></tr>
                      ) : visibleTransactions.map((tx: any) => (
                        <tr key={tx.id} className="hover:bg-[#F7FBF8] transition-colors group">
                          <td className="px-4 py-3.5 whitespace-nowrap text-[#263445]">{formatTransactionDateTime(tx.timestamp ?? tx.createdAt, locale).date}</td>
                          <td className="px-4 py-3.5 whitespace-nowrap font-mono text-[#788596]">{formatTransactionDateTime(tx.timestamp ?? tx.createdAt, locale).time}</td>
                          <td className="px-4 py-3.5 font-mono text-[11px] uppercase text-[#788596]">{tx.ref || tx.id.slice(0, 10)}</td>
                          <td className="px-4 py-3.5 font-medium text-[#172B45]">{tx.type}</td>
                          <td className="px-4 py-3.5 text-right font-mono font-semibold text-[#172B45]">${formatNumber(tx.amount || 0, { minimumFractionDigits: 2 })}</td>
                          <td className="px-4 py-3.5 text-center">
                             <span className={cn("px-2.5 py-0.5 border text-[10px] font-semibold rounded-full", tx.status === 'Confirmed' ? "border-[#B9E5BC] bg-[#E7F7E8] text-[#248F29]" : "border-[#FDE68A] bg-[#FFFBEB] text-[#B45309]")}>
                               {tx.status}
                             </span>
                          </td>
                          <td className="px-4 py-3.5 text-center">
                            <button onClick={() => handleDownloadReceipt(tx)} disabled={isDownloadingReceipt} aria-label={`Download receipt for transaction ${tx.ref || tx.id}`} className="inline-flex h-9 w-9 items-center justify-center border border-[#DDE8DF] bg-white text-[#263445] transition-colors hover:border-[#35B83A] hover:bg-[#E7F7E8] hover:text-[#248F29] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#35B83A] focus-visible:ring-offset-2 rounded-lg">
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
        <div className="p-4 bg-white border border-[#DDE8DF] flex items-start gap-3 rounded-xl"><Shield className="w-4 h-4 text-[#35B83A] shrink-0 mt-0.5" /><p className="text-xs text-[#788596] leading-relaxed">{t('wallet.transparencyNotice')}</p></div>
      </div>
    </AuthedLayout>
  );
}
