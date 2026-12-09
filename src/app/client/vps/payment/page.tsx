'use client';

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import placeholderImages from "@/app/lib/placeholder-images.json";
import VpsPageBanner from "@/components/vps/VpsPageBanner";
import AuthedLayout from "@/components/layout/AuthedLayout";
import { useUser } from "@/firebase";
import { authFetch } from "@/app/lib/auth-fetch";
import { AlertTriangle, ArrowLeft, ArrowRight, CheckCircle2, CreditCard, Loader2, ShieldCheck } from "lucide-react";

type VpsPlan = { id: string; name: string; priceUsd: number; vcpu: number; ramGb: number; storageGb: number; billingInterval: string };
type Overview = { configured: boolean; catalog: { plans: VpsPlan[] }; provider: { configured: boolean } };

const money = (value: number) => "$" + value.toFixed(2);

export default function VpsPaymentPage() {
  const { user } = useUser();
  const [planId] = useState(() => typeof window === "undefined" ? "" : new URLSearchParams(window.location.search).get("planId") || "");
  const [overview, setOverview] = useState<Overview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setError("");
    try {
      const response = await authFetch(user, "/api/client/vps/overview", { cache: "no-store" });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Unable to verify the VPS catalogue.");
      setOverview(result);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unable to verify the VPS catalogue.");
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => { void load(); }, [load]);

  const plan = useMemo(() => overview?.catalog.plans.find(item => item.id === planId) || null, [overview, planId]);
  const configurationReady = Boolean(overview?.configured && plan && overview.provider.configured);
  const paymentEnabled = false;

  return (
    <AuthedLayout title="VPS order and payment" subtitle="Review the selected configuration and payment readiness before setup">
      <div className="mx-auto max-w-5xl space-y-6 pb-16">
        <Link href="/client/vps" className="inline-flex min-h-10 items-center gap-2 text-sm font-semibold text-[#263445]"><ArrowLeft className="h-4 w-4" /> Back to VPS plans</Link>
        <VpsPageBanner eyebrow="01 · Plan   /   02 · Payment   /   03 · Setup" title="Review your VPS order" description="Confirm the selected server configuration and review payment readiness before moving into setup. The amount shown is taken from your verified account catalogue, not a browser-supplied price." image={placeholderImages.terminal_showcase.url} imageAlt="Trading workstation ready for a remote desktop setup" compact />

        {error && <div role="alert" className="rounded-xl border border-[#FECDCA] bg-[#FEF3F2] p-4 text-sm text-[#B42318]">{error}</div>}
        {loading ? <div className="rounded-xl border border-[#DDE8DF] bg-white p-6 text-sm text-[#788596]"><Loader2 className="mr-2 inline h-4 w-4 animate-spin" /> Checking your account catalogue…</div> : (
          <div className="grid gap-5 lg:grid-cols-[1.2fr_0.8fr]">
            <section className="rounded-2xl border border-[#DDE8DF] bg-white p-5 sm:p-6">
              <div className="flex items-center gap-2"><CreditCard className="h-5 w-5 text-[#35B83A]" /><h2 className="font-semibold text-[#172B45]">Selected plan</h2></div>
              {plan ? <>
                <div className="mt-5 flex flex-wrap items-start justify-between gap-4 border-b border-[#E7EFE8] pb-5">
                  <div><p className="text-xl font-bold text-[#172B45]">{plan.name}</p><p className="mt-1 text-sm text-[#788596]">{plan.vcpu} vCPU · {plan.ramGb} GB RAM · {plan.storageGb} GB storage</p></div>
                  <div className="text-right"><p className="text-2xl font-bold text-[#172B45]">{money(plan.priceUsd)}</p><p className="text-xs text-[#788596]">per {plan.billingInterval}</p></div>
                </div>
                <dl className="mt-5 grid grid-cols-2 gap-4 text-sm"><div><dt className="text-xs text-[#788596]">Billing currency</dt><dd className="mt-1 font-semibold text-[#172B45]">USD</dd></div><div><dt className="text-xs text-[#788596]">Billing interval</dt><dd className="mt-1 font-semibold capitalize text-[#172B45]">{plan.billingInterval}</dd></div></dl>
              </> : <div className="mt-5 rounded-xl border border-[#FEDF89] bg-[#FFFAEB] p-4 text-sm leading-6 text-[#854D0E]"><strong>Plan not available for checkout.</strong><p className="mt-1">This plan is not present in the currently enabled VPS catalogue. Return to the VPS page and select a plan that the infrastructure administrator has activated.</p></div>}
              <div className="mt-6 rounded-xl bg-[#F7FBF7] p-4 text-sm leading-6 text-[#263445]"><ShieldCheck className="mr-2 inline h-4 w-4 text-[#35B83A]" /> The server is not created by opening this page. A confirmed payment, a trusted provider connection and an auditable provisioning workflow are required before an instance can be marked active.</div>
            </section>

            <aside className="space-y-4">
              <section className="rounded-2xl border border-[#DDE8DF] bg-white p-5">
                <h2 className="font-semibold text-[#172B45]">Payment availability</h2>
                <div className="mt-4 flex items-start gap-3 rounded-xl border border-[#FEDF89] bg-[#FFFAEB] p-4">
                  <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-[#B54708]" />
                  <div><p className="text-sm font-semibold text-[#854D0E]">VPS checkout is not active</p><p className="mt-1 text-xs leading-5 text-[#854D0E]">Payment settlement, recurring billing and provider provisioning have not passed their release checks. No charge will be attempted and no order will be marked paid.</p></div>
                </div>
                <ul className="mt-4 space-y-3 text-sm">
                  <li className="flex items-center justify-between gap-3"><span className="text-[#788596]">Verified plan catalogue</span><span className={overview?.configured ? "text-[#067647]" : "text-[#B54708]"}>{overview?.configured ? "Available" : "Not active"}</span></li>
                  <li className="flex items-center justify-between gap-3"><span className="text-[#788596]">Provider connection</span><span className={overview?.provider.configured ? "text-[#067647]" : "text-[#B54708]"}>{overview?.provider.configured ? "Configured" : "Not connected"}</span></li>
                  <li className="flex items-center justify-between gap-3"><span className="text-[#788596]">Payment settlement</span><span className="text-[#B54708]">Not enabled</span></li>
                </ul>
                <button type="button" disabled={!paymentEnabled} className="mt-5 min-h-11 w-full cursor-not-allowed rounded-xl bg-[#E7EFE8] px-4 py-3 text-sm font-semibold text-[#788596]" aria-disabled="true">Payment unavailable</button>
                <p className="mt-2 text-xs leading-5 text-[#788596]">This control stays disabled until payment and infrastructure services are implemented and verified.</p>
              </section>
              <Link href={"/client/vps/setup" + (planId ? "?planId=" + encodeURIComponent(planId) : "")} className="flex min-h-12 items-center justify-center gap-2 rounded-xl border border-[#DDE8DF] bg-white px-4 py-3 text-sm font-semibold text-[#263445] hover:border-[#35B83A] hover:text-[#35B83A]">Review setup requirements <ArrowRight className="h-4 w-4" /></Link>
              <Link href="/client/vps/guides" className="flex min-h-11 items-center justify-center text-sm font-semibold text-[#35B83A]">Read the setup guides</Link>
              {configurationReady && <p className="text-xs text-[#067647]"><CheckCircle2 className="mr-1 inline h-4 w-4" /> The catalogue and provider are configured; payment settlement still requires its own release approval.</p>}
            </aside>
          </div>
        )}
      </div>
    </AuthedLayout>
  );
}
