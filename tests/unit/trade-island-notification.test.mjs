import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const toast = readFileSync("src/components/ui/toast.tsx", "utf8");
const standard = readFileSync("src/components/terminal/ExecutionTicket.tsx", "utf8");
const derived = readFileSync("src/components/terminal/DerivedTradeControls.tsx", "utf8");

test("trade confirmations render the institutional receipt with enlarged SGM logo and directional accents", () => {
  assert.match(toast, /rounded-\[18px\].*bg-white/);
  assert.match(toast, /src="\/assets\/sgm-logo\.svg" alt="Skydale Global Market" className="h-7 w-auto/);
  assert.match(toast, /Trade confirmation/);
  assert.match(toast, /ArrowUpRight, ArrowDownRight/);
  assert.match(toast, /tradeTone/);
  assert.match(toast, /Execution confirmed/);
  assert.match(toast, /Awaiting execution confirmation/);
  assert.match(toast, /item\.trade\?\.symbol/);
  assert.match(toast, /item\.trade\.priceLabel/);
});

test("standard order receipts include price context, stake, order type and safe pending state", () => {
  assert.match(standard, /priceLabel: 'Quoted price'/);
  assert.match(standard, /priceLabel: hasReturnedExecutionPrice \? 'Execution price' : 'Quoted price'/);
  assert.match(standard, /stake: usd\(amount\)/);
  assert.match(standard, /orderType: mode === 'DURATION'/);
  assert.match(standard, /state: 'Processing'/);
  assert.match(standard, /state: 'Opened'/);
});

test("derived contract receipts include the stake and contract type", () => {
  assert.match(derived, /const upwardContract = \['RISE', 'CALL', 'EVEN', 'MATCHES', 'OVER', 'RESET_CALL'\]/);
  assert.match(derived, /direction: upwardContract \? 'up' : 'down'/);
  assert.match(derived, /stake: `\$\{stake\.toLocaleString/);
  assert.match(derived, /orderType: activeRules\.label/);
});


test("desktop terminal hides the notification bell while mobile terminal mounts the 4-item mobile header", () => {
  const desktop = readFileSync("src/app/client/terminal/page.tsx", "utf8");
  const mobile = readFileSync("src/components/terminal/MobileTerminal.tsx", "utf8");
  assert.doesNotMatch(desktop, /NotificationCenter/);
  assert.match(mobile, /AccountModeSelector/);
  assert.match(mobile, /NotificationCenter/);
});

test("pending standard orders use the directional trade island with a processing state", () => {
  assert.match(standard, /state: 'Processing'/);
  assert.match(standard, /res\?\.pending/);
});
