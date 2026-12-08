import "server-only";
import { createHash } from "node:crypto";
import { getAdminFirestore } from "@/app/lib/server/firebase-admin";
import { buildWalletJournalPosting, type WalletJournalInput } from "./wallet-ledger-core";

/** Create the immutable journal in the caller's wallet transaction. */
export function createWalletJournalInTransaction(tx: any, input: WalletJournalInput) {
  const db = getAdminFirestore();
  const posting = buildWalletJournalPosting(input);
  const documentId = createHash("sha256").update(posting.postingId).digest("hex");
  tx.create(db.collection("financialLedger").doc(documentId), posting);
  return posting;
}
