export type DerivedChartDesignId = "institutional" | "terminal-dark" | "precision-line";
export type DerivedChartAppearance = { enabled: boolean; designId: DerivedChartDesignId };

export const DEFAULT_DERIVED_CHART_APPEARANCE: DerivedChartAppearance = {
  enabled: false,
  designId: "institutional",
};

export const DERIVED_CHART_DESIGNS: Record<DerivedChartDesignId, {
  label: string;
  description: string;
  theme: "light" | "dark";
  chartType: "candle" | "line";
  shellClass: string;
  surfaceClass: string;
  accent: string;
}> = {
  institutional: {
    label: "Institutional Light",
    description: "Clean white workspace with familiar candlesticks and restrained blue accents.",
    theme: "light",
    chartType: "candle",
    shellClass: "bg-white text-[#191719]",
    surfaceClass: "bg-white",
    accent: "#2D7D34",
  },
  "terminal-dark": {
    label: "Terminal Dark",
    description: "High-contrast dark chart surface for low-light trading environments.",
    theme: "dark",
    chartType: "candle",
    shellClass: "bg-[#101820] text-[#F8F4EF]",
    surfaceClass: "bg-[#101820]",
    accent: "#8AB4FF",
  },
  "precision-line": {
    label: "Precision Line",
    description: "Minimal light line chart focused on price movement and reduced visual noise.",
    theme: "light",
    chartType: "line",
    shellClass: "bg-[#FBFCFE] text-[#191719]",
    surfaceClass: "bg-[#FBFCFE]",
    accent: "#2D7D34",
  },
};

export function isDerivedChartDesignId(value: unknown): value is DerivedChartDesignId {
  return typeof value === "string" && Object.prototype.hasOwnProperty.call(DERIVED_CHART_DESIGNS, value);
}

export function resolveDerivedChartDesign(appearance?: DerivedChartAppearance) {
  const id = appearance?.enabled && isDerivedChartDesignId(appearance.designId)
    ? appearance.designId
    : DEFAULT_DERIVED_CHART_APPEARANCE.designId;
  return DERIVED_CHART_DESIGNS[id];
}
