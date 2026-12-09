import { createAdminClient } from "@/lib/supabase/admin";
import { getAdminFirestore } from "@/app/lib/server/firebase-admin";

export const INITIAL_DEMO_BALANCE = 10_000;

export interface ProvisionedDemoAccount {
  demoAccountNumber: string;
  demoBalance: number;
  demoEquity: number;
  currency: string;
  isVirtual: true;
  provisionedAt: string | null;
}

function defaultDemoAccountNumber(uid: string) {
  const clean = uid.replace(/[^a-zA-Z0-9]/g, "").slice(0, 10).toUpperCase();
  return `VRD-${clean || "PRACTICE"}`;
}

async function ensureFirestoreDemoRecord(
  uid: string,
  email: string | undefined,
  values: { demoBalance: number; demoAccountNumber: string; currency: string }
) {
  try {
    const firestore = getAdminFirestore();
    const userRef = firestore.doc(`users/${uid}`);
    const resolved = await firestore.runTransaction(async (tx) => {
      const snap = await tx.get(userRef);
      const now = Date.now();
      if (!snap.exists) {
        const record = {
          uid,
          balance: 0,
          equity: 0,
          demoBalance: values.demoBalance,
          demoAccountNumber: values.demoAccountNumber,
          demoProvisionedAt: now,
          demoBalanceUpdatedAt: now,
          currency: values.currency,
          profile: { email: email || "" },
          status: { role: "Trader", verificationStatus: "Not Verified", createdAt: now },
        };
        tx.set(userRef, record);
        return {
          demoBalance: values.demoBalance,
          demoAccountNumber: values.demoAccountNumber,
          currency: values.currency,
        };
      }

      const data = snap.data() || {};
      const hasDemoBalance = typeof data.demoBalance === "number" && Number.isFinite(data.demoBalance);
      const existingBalance = hasDemoBalance ? Number(data.demoBalance) : values.demoBalance;
      const existingNumber =
        typeof data.demoAccountNumber === "string" && data.demoAccountNumber.trim()
          ? data.demoAccountNumber.trim()
          : values.demoAccountNumber;
      const existingCurrency =
        typeof data.currency === "string" && data.currency.trim()
          ? data.currency.trim().toUpperCase()
          : values.currency;

      const patch: Record<string, unknown> = {};
      if (!hasDemoBalance) {
        patch.demoBalance = existingBalance;
        patch.demoBalanceUpdatedAt = now;
      }
      if (!data.demoAccountNumber) {
        patch.demoAccountNumber = existingNumber;
      }
      if (!data.demoProvisionedAt) {
        patch.demoProvisionedAt = now;
      }
      // Real/live balance is strictly untouched when provisioning demo fields.
      if (Object.keys(patch).length > 0) {
        tx.set(userRef, patch, { merge: true });
      }
      return {
        demoBalance: existingBalance,
        demoAccountNumber: existingNumber,
        currency: existingCurrency,
      };
    });
    return resolved;
  } catch (error) {
    console.warn("[Demo provisioning] Firestore demo sync unavailable:", error instanceof Error ? error.message : error);
    return null;
  }
}

/**
 * Idempotently provisions a virtual demo account and its initial funds for a verified user.
 * Uses Supabase RPC when migration 004 is applied, while safely keeping Firestore synced
 * and guaranteeing real/live account balances are never credited or altered.
 */
export async function ensureDemoAccountProvisioned(user: {
  uid: string;
  email?: string;
}): Promise<ProvisionedDemoAccount> {
  const admin = createAdminClient();
  const fallbackNumber = defaultDemoAccountNumber(user.uid);
  let demoAccountNumber = fallbackNumber;
  let demoBalance = INITIAL_DEMO_BALANCE;
  let demoEquity = INITIAL_DEMO_BALANCE;
  let currency = "USD";
  let provisionedAt: string | null = null;

  try {
    const { data, error } = await admin.rpc("ensure_demo_account_provisioned", {
      p_user_id: user.uid,
    });
    if (!error && data && typeof data === "object") {
      const payload = data as Record<string, unknown>;
      demoAccountNumber = String(payload.demoAccountNumber || fallbackNumber);
      demoBalance = Number.isFinite(Number(payload.demoBalance)) ? Number(payload.demoBalance) : INITIAL_DEMO_BALANCE;
      demoEquity = Number.isFinite(Number(payload.demoEquity)) ? Number(payload.demoEquity) : demoBalance;
      currency = String(payload.currency || "USD").toUpperCase() || "USD";
      provisionedAt = payload.provisionedAt ? String(payload.provisionedAt) : new Date().toISOString();
    } else {
      const { data: profileRow } = await admin
        .from("profiles")
        .select("currency,account_number")
        .eq("id", user.uid)
        .maybeSingle();
      if (profileRow?.currency) currency = String(profileRow.currency).toUpperCase();
    }
  } catch {
    // RPC may not yet be applied on un-migrated targets; Firestore transaction below still ensures idempotency.
  }

  const synced = await ensureFirestoreDemoRecord(user.uid, user.email, {
    demoBalance,
    demoAccountNumber,
    currency,
  });

  if (synced) {
    demoBalance = synced.demoBalance;
    demoEquity = synced.demoBalance;
    demoAccountNumber = synced.demoAccountNumber;
    currency = synced.currency;
  }

  return {
    demoAccountNumber,
    demoBalance,
    demoEquity,
    currency,
    isVirtual: true,
    provisionedAt,
  };
}

export async function resetDemoAccountFunds(user: {
  uid: string;
  email?: string;
}): Promise<ProvisionedDemoAccount> {
  const admin = createAdminClient();
  let demoAccountNumber = defaultDemoAccountNumber(user.uid);
  let currency = "USD";

  try {
    const { data, error } = await admin.rpc("reset_demo_account_balance", {
      p_user_id: user.uid,
    });
    if (!error && data && typeof data === "object") {
      const payload = data as Record<string, unknown>;
      demoAccountNumber = String(payload.demoAccountNumber || demoAccountNumber);
      currency = String(payload.currency || "USD").toUpperCase() || "USD";
    }
  } catch {
    // Migration 004 optional fallback to Firestore transaction below.
  }

  try {
    const firestore = getAdminFirestore();
    const userRef = firestore.doc(`users/${user.uid}`);
    const now = Date.now();
    await firestore.runTransaction(async (tx) => {
      const snap = await tx.get(userRef);
      if (!snap.exists) {
        tx.set(userRef, {
          uid: user.uid,
          balance: 0,
          equity: 0,
          demoBalance: INITIAL_DEMO_BALANCE,
          demoAccountNumber,
          demoProvisionedAt: now,
          demoBalanceUpdatedAt: now,
          currency,
          profile: { email: user.email || "" },
          status: { role: "Trader", verificationStatus: "Not Verified", createdAt: now },
        });
      } else {
        tx.set(
          userRef,
          {
            demoBalance: INITIAL_DEMO_BALANCE,
            demoBalanceUpdatedAt: now,
          },
          { merge: true }
        );
      }
    });
  } catch (error) {
    console.warn("[Demo provisioning] Firestore reset warning:", error instanceof Error ? error.message : error);
  }

  return {
    demoAccountNumber,
    demoBalance: INITIAL_DEMO_BALANCE,
    demoEquity: INITIAL_DEMO_BALANCE,
    currency,
    isVirtual: true,
    provisionedAt: new Date().toISOString(),
  };
}
