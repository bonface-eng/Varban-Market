import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { initializeTestEnvironment, assertFails } from "@firebase/rules-unit-testing";
import { doc, getDoc, setDoc } from "firebase/firestore";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
let env;

test.before(async () => {
  const rules = await readFile(path.join(root, "firestore.rules"), "utf8");
  env = await initializeTestEnvironment({
    projectId: "rules-test",
    firestore: { rules },
  });
});

test.after(async () => { await env?.cleanup(); });

test("clients cannot read or mutate real-money ledgers, escrow, reserves, queues or approval evidence", async () => {
  const db = env.authenticatedContext("untrusted-client").firestore();
  const paths = [
    "derivedLiveLedger/open-entry",
    "derivedLiveCustomerEscrow/untrusted-client",
    "derivedLiveAccounts/house",
    "derivedLiveAccounts/openLiability",
    "derivedLiveMarketRisk/V10",
    "derivedLiveUserRisk/untrusted-client",
    "derivedLiveAudit/event",
    "derivedLiveSettlementQueue/contract",
    "derivedLiveAutomationQueue/job",
    "derivedLiveApprovers/reviewer",
    "derivedLiveApprovalProposals/legal",
    "derivedLiveTreasuryApprovers/maker",
    "derivedLiveTreasuryProposal/current",
    "derivedLiveModelValidationProposal/current",
    "systemControls/derivedLiveTrading",
    "users/untrusted-client/derivedRealLedger/contract_open",
  ];
  for (const pathName of paths) {
    const reference = doc(db, pathName);
    await assertFails(getDoc(reference));
    await assertFails(setDoc(reference, { forged: true }));
  }
});
