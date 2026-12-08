import { AUTOMATION_TEMPLATES, type SignalSide } from "@/app/lib/automations/catalog";
import type { PlaceParams } from "@/app/lib/synthetic/use-derived-ledger";

type DerivedAutomation = { id: string; marketType?: string; symbol?: string; strategyId?: string; stake?: number };
type BuildInput = { signal: SignalSide; automation: DerivedAutomation; activeSymbol: string; signalPrice: number; feedFresh: boolean; accountMode: "DEMO" | "REAL" };
export type DerivedAutomationOrderResult = { ok: true; order: PlaceParams } | { ok: false; error: string };

/** Bridges the strategy engine to Derived contracts across demo and live execution. */
export function buildDerivedAutomationOrder(input: BuildInput): DerivedAutomationOrderResult {
  const { signal, automation, activeSymbol, signalPrice, feedFresh } = input;
  if (!feedFresh || !Number.isFinite(signalPrice) || signalPrice <= 0) return { ok: false, error: "The synthetic market feed is not fresh enough to execute this signal." };
  if (!signal) return { ok: false, error: "No actionable strategy signal is available." };
  if (automation.marketType !== "derived" || automation.symbol !== activeSymbol) return { ok: false, error: "This automation is not configured for the active Derived market." };
  if (!automation.id || !automation.strategyId) return { ok: false, error: "The automation is missing its identity or strategy configuration." };
  const template = AUTOMATION_TEMPLATES.find(item => item.strategyId === automation.strategyId);
  if (!template || !template.markets.includes("derived")) return { ok: false, error: "This strategy is not approved for Derived markets." };
  const stake = Number(automation.stake);
  if (!Number.isFinite(stake) || stake < 1) return { ok: false, error: "The automation stake must be at least $1." };
  return { ok: true, order: {
    symbol: activeSymbol, type: "RISE_FALL", side: signal === "BUY" ? "RISE" : "FALL",
    digit: 0, stake, duration: 5, unit: "ticks", automationId: automation.id,
    strategyId: automation.strategyId, signal, signalPrice,
  }};
}
