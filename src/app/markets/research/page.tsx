import type { Metadata } from "next";
import { Suspense } from "react";
import MarketResearchClient from "./MarketResearchClient";

export const metadata: Metadata = {
  title: "Market Research | TradingView Analysis",
  description: "Explore market symbols with TradingView charts, company information, fundamentals, technical analysis and market news.",
  alternates: { canonical: "/markets/research" },
};

export default function MarketResearchPage() {
  return (
    <Suspense fallback={<div className="min-h-[70vh] bg-[#F7F7F5]" aria-label="Loading market research" />}>
      <MarketResearchClient />
    </Suspense>
  );
}
