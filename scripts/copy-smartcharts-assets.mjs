import { cpSync, existsSync, mkdirSync, readdirSync } from "node:fs";
import { join } from "node:path";

const packageDist = join(process.cwd(), "node_modules", "@deriv-com", "smartcharts-champion", "dist");
if (!existsSync(packageDist)) {
  throw new Error("Deriv SmartCharts package is missing; install dependencies before building.");
}

const smartChartsCss = join(packageDist, "smartcharts.css");
if (!existsSync(smartChartsCss)) {
  throw new Error("Deriv SmartCharts CSS is missing from the installed package.");
}

const publicRoot = join(process.cwd(), "public");
const chunkRoot = join(publicRoot, "smartcharts");
mkdirSync(chunkRoot, { recursive: true });

const chunkFiles = readdirSync(packageDist).filter(file => file.includes(".smartcharts."));
if (chunkFiles.length === 0) {
  throw new Error("No Deriv SmartCharts runtime chunks were found in the installed package.");
}
for (const file of chunkFiles) {
  cpSync(join(packageDist, file), join(chunkRoot, file));
}

const chartDir = join(packageDist, "chart");
if (!existsSync(chartDir)) {
  throw new Error("Deriv SmartCharts chart runtime directory is missing.");
}
cpSync(chartDir, join(chunkRoot, "chart"), { recursive: true, force: true });

const assetCandidates = [
  join(packageDist, "assets"),
  join(chartDir, "assets"),
];
const availableAssetDirs = assetCandidates.filter(existsSync);
if (availableAssetDirs.length === 0) {
  throw new Error("Deriv SmartCharts chart assets are missing from both dist/assets and dist/chart/assets.");
}
const publicAssets = join(publicRoot, "assets");
mkdirSync(publicAssets, { recursive: true });
for (const source of availableAssetDirs) {
  cpSync(source, publicAssets, { recursive: true, force: true });
}

console.log(`Deriv SmartCharts runtime assets copied: ${chunkFiles.length} chunks, CSS present, ${availableAssetDirs.length} asset directory(s) copied.`);
