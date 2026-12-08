/**
 * Firestore security rules tests.
 * Run locally (needs Java + the Firebase CLI, which downloads the emulator):
 *   npm run test:rules
 * NOTE: written alongside the rules but not executed in the authoring sandbox
 * (the emulator download is blocked there). Run it before deploying the rules.
 */
import { test, before, after, beforeEach } from "node:test";
import { readFileSync } from "node:fs";
import { initializeTestEnvironment, assertSucceeds, assertFails } from "@firebase/rules-unit-testing";
import { doc, getDoc, setDoc, updateDoc, addDoc, collection, deleteDoc, Timestamp } from "firebase/firestore";

let env;
const ADMIN_EMAIL = "macos8388@gmail.com";

before(async () => {
  env = await initializeTestEnvironment({
    projectId: "rules-test",
    firestore: { rules: readFileSync("firestore.rules", "utf8"), host: "127.0.0.1", port: 8080 },
  });
});
after(async () => env?.cleanup());
beforeEach(async () => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    await setDoc(doc(db, "users/alice"), { balance: 0, equity: 0, profile: { firstName: "A" }, status: { role: "Trader", verificationStatus: "Not Verified" } });
    await setDoc(doc(db, "users/bob"), { balance: 0, equity: 0, status: { role: "Trader", verificationStatus: "Not Verified" } });
    await setDoc(doc(db, "users/rootadmin"), { status: { role: "Admin", verificationStatus: "Verified" } });
    await setDoc(doc(db, "users/legacy"), { balance: 0, profile: { firstName: "L" } }); // no status map
    await setDoc(doc(db, "users/adminNoPin"), { status: { role: "Admin", verificationStatus: "Verified" } });
    await setDoc(doc(db, "users/expired"), { status: { role: "Admin", verificationStatus: "Verified" } });
    const sessionExpiry = Timestamp.fromDate(new Date(Date.now() + 60 * 60 * 1000));
    await setDoc(doc(db, "adminPinSessions/rootadmin"), { expiresAt: sessionExpiry });
    await setDoc(doc(db, "adminPinSessions/someone"), { expiresAt: sessionExpiry });
    await setDoc(doc(db, "adminPinSessions/sokkosasa"), { expiresAt: sessionExpiry });
    await setDoc(doc(db, "adminPinSessions/expired"), { expiresAt: Timestamp.fromDate(new Date(Date.now() - 60 * 1000)) });
    await setDoc(doc(db, "settings/platform"), { finnhubKey: "server-secret", payoutRate: 85 });
    await setDoc(doc(db, "certificates/pub"), { visible: true, title: "p" });
    await setDoc(doc(db, "certificates/draft"), { visible: false, title: "d" });
  });
});

const as = (uid, claims = {}) => env.authenticatedContext(uid, claims).firestore();
const anon = () => env.unauthenticatedContext().firestore();

test("owner can edit own profile data", async () => {
  await assertSucceeds(updateDoc(doc(as("alice"), "users/alice"), { "profile.phone": "+44 7000000000", investor: { employmentStatus: "Employed" } }));
});

test("official M-Pesa phone is stored consistently in the profile and account-level field", async () => {
  await assertSucceeds(updateDoc(doc(as("alice"), "users/alice"), {
    "profile.phone": "+254 712345678",
    phoneNumber: "+254 712345678",
  }));
  await assertFails(updateDoc(doc(as("alice"), "users/alice"), {
    "profile.phone": "+254 712345678",
    phoneNumber: "+254 700000000",
  }));
  await assertFails(updateDoc(doc(as("alice"), "users/alice"), {
    "profile.phone": "not-a-phone",
    phoneNumber: "not-a-phone",
  }));
  await assertFails(updateDoc(doc(as("alice"), "users/alice"), {
    phoneNumber: "+254 712345678",
  }));
});

test("M-Pesa idempotency, callback token and admin prompt rate-limit records are server-only", async () => {
  const protectedPaths = [
    "mpesaIdempotency/request-1",
    "mpesaCallbackTokens/token-1",
    "adminMpesaPromptRateLimits/rootadmin",
  ];
  for (const path of protectedPaths) {
    await assertFails(getDoc(doc(as("alice"), path)));
    await assertFails(setDoc(doc(as("alice"), path), { uid: "alice", phone: "+254 712345678" }));
    await assertFails(getDoc(doc(as("rootadmin"), path)));
    await assertFails(setDoc(doc(as("rootadmin"), path), { uid: "rootadmin", phone: "+254 712345678" }));
  }
});


test("owner cannot change the server-owned M-Pesa pending-payment lock", async () => {
  await assertFails(updateDoc(doc(as("alice"), "users/alice"), { mpesaPendingPaymentId: "forged-payment-id" }));
});

test("owner cannot verify themselves", async () => {
  await assertFails(updateDoc(doc(as("alice"), "users/alice"), { "status.verificationStatus": "Verified" }));
});

test("owner cannot make themselves Admin (status.role or role)", async () => {
  await assertFails(updateDoc(doc(as("alice"), "users/alice"), { "status.role": "Admin" }));
  await assertFails(updateDoc(doc(as("alice"), "users/alice"), { role: "Admin" }));
});

test("owner can move to Pending only (KYC submit), including with kycSubmittedAt", async () => {
  await assertSucceeds(updateDoc(doc(as("alice"), "users/alice"), { "status.verificationStatus": "Pending", "status.kycSubmittedAt": "2026-10-25T00:00:00Z" }));
});

test("owner cannot jump from Pending to Verified/Rejected or touch other status keys while submitting", async () => {
  await assertSucceeds(updateDoc(doc(as("alice"), "users/alice"), { "status.verificationStatus": "Pending" }));
  await assertFails(updateDoc(doc(as("alice"), "users/alice"), { "status.verificationStatus": "Verified" }));
  await assertFails(updateDoc(doc(as("alice"), "users/alice"), { "status.verificationStatus": "Rejected" }));
  await assertFails(updateDoc(doc(as("alice"), "users/alice"), { "status.verificationStatus": "Pending", "status.phoneVerified": true }));
  await assertFails(updateDoc(doc(as("bob"), "users/bob"), { "status.verificationStatus": "Pending", "status.role": "Admin" }));
});

test("owner cannot set a KYC timestamp without submitting or reject themselves directly", async () => {
  await assertFails(updateDoc(doc(as("alice"), "users/alice"), { "status.kycSubmittedAt": "2026-11-04T00:00:00Z" }));
  await assertFails(updateDoc(doc(as("alice"), "users/alice"), { "status.verificationStatus": "Rejected" }));
});

test("owner cannot resubmit KYC after an administrator has verified the account", async () => {
  await env.withSecurityRulesDisabled(async (ctx) => {
    await updateDoc(doc(ctx.firestore(), "users/alice"), { "status.verificationStatus": "Verified" });
  });
  await assertFails(updateDoc(doc(as("alice"), "users/alice"), { "status.verificationStatus": "Pending" }));
});

test("legacy user doc without a status map can submit KYC", async () => {
  await assertSucceeds(updateDoc(doc(as("legacy"), "users/legacy"), { "status.verificationStatus": "Pending" }));
});

test("sign-up must start as an unverified Trader with zero balance and accepted legal documents", async () => {
  const db = as("carol");
  const legalAcceptance = {
    accepted: true,
    version: "2026-11-18",
    documentsAccepted: ["/terms", "/terms/privacy", "/terms/risk-disclosure", "/terms/aml-kyc", "/terms/trading-rules", "/terms/fees", "/terms/complaints", "/terms/market-data"],
    clientAcceptedAt: "2026-11-18T00:00:00.000Z",
  };
  await assertFails(setDoc(doc(db, "users/carol"), { balance: 0, equity: 0, status: { role: "Trader", verificationStatus: "Not Verified" } }));
  await assertSucceeds(setDoc(doc(db, "users/carol"), { balance: 0, equity: 0, status: { role: "Trader", verificationStatus: "Not Verified" }, legalAcceptance }));
  await assertFails(setDoc(doc(as("dave"), "users/dave"), { balance: 0, equity: 0, status: { role: "Admin", verificationStatus: "Not Verified" }, legalAcceptance }));
  await assertFails(setDoc(doc(as("erin"), "users/erin"), { balance: 0, equity: 0, status: { role: "Trader", verificationStatus: "Verified" }, legalAcceptance }));
  await assertFails(setDoc(doc(as("frank"), "users/frank"), { balance: 5000, equity: 0, status: { role: "Trader", verificationStatus: "Not Verified" }, legalAcceptance }));
  await assertFails(setDoc(doc(as("george"), "users/george"), { balance: 0, equity: 0, status: { role: "Trader", verificationStatus: "Not Verified" }, legalAcceptance, mpesaPendingPaymentId: "forged-payment-id" }));
});

test("users cannot read or write other users", async () => {
  await assertFails(getDoc(doc(as("alice"), "users/bob")));
  await assertFails(updateDoc(doc(as("alice"), "users/bob"), { "profile.firstName": "x" }));
  await assertFails(getDoc(doc(anon(), "users/alice")));
});

test("admin (role) and verified admin email can verify only with a valid PIN session", async () => {
  await assertSucceeds(updateDoc(doc(as("rootadmin"), "users/alice"), { "status.verificationStatus": "Verified" }));
  await assertSucceeds(updateDoc(doc(as("someone", { email: ADMIN_EMAIL, email_verified: true }), "users/alice"), { "status.verificationStatus": "Verified" }));
  await assertSucceeds(updateDoc(doc(as("sokkosasa", { email: "sokkosasa@gmail.com", email_verified: true }), "users/alice"), { "status.verificationStatus": "Verified" }));
  await assertFails(updateDoc(doc(as("imposter", { email: ADMIN_EMAIL, email_verified: false }), "users/alice"), { "status.verificationStatus": "Verified" }));
  await assertFails(updateDoc(doc(as("adminNoPin"), "users/alice"), { "status.verificationStatus": "Verified" }));
  await assertFails(updateDoc(doc(as("expired"), "users/alice"), { "status.verificationStatus": "Verified" }));
});

test("audit logs cannot be forged by a browser client, even by an admin", async () => {
  await assertFails(addDoc(collection(as("rootadmin"), "adminLogs"), {
    adminEmail: "forged@example.com", actionType: "FAKE_ACTION", status: "Success"
  }));
});

test("platform settings are admin-only while public market controls remain read-only", async () => {
  await assertFails(getDoc(doc(as("alice"), "settings/platform")));
  await assertSucceeds(getDoc(doc(as("rootadmin"), "settings/platform")));
  await env.withSecurityRulesDisabled(async (ctx) => {
    await setDoc(doc(ctx.firestore(), "settings/market_controls"), { globalHalt: false });
  });
  await assertSucceeds(getDoc(doc(as("alice"), "settings/market_controls")));
  await assertFails(setDoc(doc(as("rootadmin"), "settings/market_controls"), { globalHalt: true }));
});

test("admin clients cannot directly adjust account balances or equity", async () => {
  await assertFails(updateDoc(doc(as("rootadmin"), "users/alice"), { balance: 500 }));
  await assertFails(updateDoc(doc(as("rootadmin"), "users/alice"), { equity: 500 }));
  await assertSucceeds(updateDoc(doc(as("rootadmin"), "users/alice"), { "status.verificationStatus": "Verified" }));
});

test("admin PIN hashes and session grants are server-only", async () => {
  await assertFails(getDoc(doc(as("rootadmin"), "adminSecurity/rootadmin")));
  await assertFails(setDoc(doc(as("rootadmin"), "adminSecurity/rootadmin"), { pinHash: "plaintext" }));
  await assertFails(getDoc(doc(as("rootadmin"), "adminPinSessions/rootadmin")));
  await assertFails(setDoc(doc(as("rootadmin"), "adminPinSessions/rootadmin"), { expiresAt: Timestamp.fromDate(new Date(Date.now() + 60_000)) }));
});

test("kyc submissions: owner may add Pending in own kyc folder only; cannot self-approve or edit", async () => {
  const db = as("alice");
  const col = collection(db, "users/alice/kyc_submissions");
  await assertSucceeds(addDoc(col, { type: "IDENTITY_DOCUMENT", status: "Pending", storageKey: "users/alice/kyc/1_id.jpg" }));
  await assertFails(addDoc(col, { type: "IDENTITY_DOCUMENT", status: "Approved", storageKey: "users/alice/kyc/1_id.jpg" }));
  await assertFails(addDoc(col, { type: "IDENTITY_DOCUMENT", status: "Pending", storageKey: "users/bob/kyc/1_id.jpg" }));
  await env.withSecurityRulesDisabled(async (ctx) => { await setDoc(doc(ctx.firestore(), "users/alice/kyc_submissions/s1"), { status: "Pending", storageKey: "users/alice/kyc/2.jpg" }); });
  await assertFails(updateDoc(doc(db, "users/alice/kyc_submissions/s1"), { status: "Approved" }));
  await assertFails(deleteDoc(doc(db, "users/alice/kyc_submissions/s1")));
  await assertSucceeds(updateDoc(doc(as("rootadmin"), "users/alice/kyc_submissions/s1"), { status: "Approved" }));
  await assertFails(getDoc(doc(as("bob"), "users/alice/kyc_submissions/s1")));
});

test("other subcollections keep owner access; unknown subcollections are closed", async () => {
  await assertSucceeds(addDoc(collection(as("alice"), "users/alice/watchlist"), { symbol: "BTC_USD" }));
  await assertFails(addDoc(collection(as("alice"), "users/alice/whatever"), { x: 1 }));
});

test("automation definitions, settings and history are owner-scoped", async () => {
  const owner = as("alice");
  const automation = doc(owner, "users/alice/bots/automation-1");
  const settings = doc(owner, "users/alice/bots/settings");
  const run = doc(owner, "users/alice/bots/run-automation-1-123");

  await assertSucceeds(setDoc(automation, { recordType: "automation", enabled: false, symbol: "BTC/USD" }));
  await assertSucceeds(setDoc(settings, { recordType: "settings", enabled: true, maxStake: 100 }));
  await assertSucceeds(setDoc(run, { recordType: "run", status: "success", createdAt: Date.now() }));
  await assertSucceeds(getDoc(automation));
  await assertSucceeds(getDoc(settings));
  await assertSucceeds(getDoc(run));

  await assertFails(getDoc(doc(as("bob"), "users/alice/bots/automation-1")));
  await assertFails(setDoc(doc(as("bob"), "users/alice/bots/automation-2"), { recordType: "automation" }));
});

test("global market halt and closed instruments block new practice positions", async () => {
  await env.withSecurityRulesDisabled(async (ctx) => {
    await setDoc(doc(ctx.firestore(), "settings/market_controls"), {
      globalHalt: true,
      instrumentStatuses: { BTC_USD: "Open" }
    });
  });
  await assertFails(addDoc(collection(as("alice"), "users/alice/positions"), {
    id: "halted-position", instrument: "BTC_USD", vector: "BUY", stake: 25,
    entryPrice: 65000, status: "Open", isDemo: true, timestamp: Date.now(), kind: "SPOT"
  }));

  await env.withSecurityRulesDisabled(async (ctx) => {
    await setDoc(doc(ctx.firestore(), "settings/market_controls"), {
      globalHalt: false,
      instrumentStatuses: { BTC_USD: "Closed" }
    });
  });
  await assertFails(addDoc(collection(as("alice"), "users/alice/positions"), {
    id: "closed-market-position", instrument: "BTC_USD", vector: "BUY", stake: 25,
    entryPrice: 65000, status: "Open", isDemo: true, timestamp: Date.now(), kind: "SPOT"
  }));
  await env.withSecurityRulesDisabled(async (ctx) => {
    await setDoc(doc(ctx.firestore(), "settings/market_controls"), {
      globalHalt: false,
      maintenanceMode: true,
      instrumentStatuses: { BTC_USD: "Open" }
    });
  });
  await assertFails(addDoc(collection(as("alice"), "users/alice/positions"), {
    id: "maintenance-mode-position", instrument: "BTC_USD", vector: "BUY", stake: 25,
    entryPrice: 65000, status: "Open", isDemo: true, timestamp: Date.now(), kind: "SPOT"
  }));
});

test("automated practice positions can carry an owner-scoped automation id and one settlement marker", async () => {
  const position = doc(as("alice"), "users/alice/positions/automation-position-1");
  await assertSucceeds(setDoc(position, {
    id: "automation-position-1", instrument: "BTC/USD", vector: "BUY",
    stake: 25, entryPrice: 65000, status: "Open", isDemo: true,
    timestamp: Date.now(), kind: "SPOT", orderType: "MARKET",
    positionSize: 25, automationId: "automation-1"
  }));
  await assertSucceeds(updateDoc(position, {
    status: "Closed", exitPrice: 65100, profit: 0.04, closedAt: Date.now(),
    automationSettlementProcessed: true
  }));
  await assertFails(updateDoc(position, { automationSettlementProcessed: false }));
  await assertFails(updateDoc(position, { automationId: "automation-2" }));
  await assertFails(setDoc(doc(as("alice"), "users/alice/positions/automation-position-2"), {
    id: "automation-position-2", instrument: "BTC/USD", vector: "BUY",
    stake: 25, entryPrice: 65000, status: "Open", isDemo: true,
    timestamp: Date.now(), kind: "SPOT", unknownClientField: true
  }));
});

test("certificates: public sees published only; only admins write", async () => {
  await assertSucceeds(getDoc(doc(anon(), "certificates/pub")));
  await assertFails(getDoc(doc(anon(), "certificates/draft")));
  await assertSucceeds(getDoc(doc(as("rootadmin"), "certificates/draft")));
  await assertFails(setDoc(doc(as("alice"), "certificates/new"), { visible: true }));
});


test("challenge documents are server-only", async () => {
  await assertFails(getDoc(doc(anon(), "challenges/alice")));
  await assertFails(setDoc(doc(anon(), "challenges/alice"), { registrationChallenge: "x" }));
  await assertFails(getDoc(doc(as("bob"), "challenges/alice")));
  await assertFails(setDoc(doc(as("alice"), "challenges/alice"), { registrationChallenge: "x" }));
});

test("even an admin browser client cannot directly change transaction records", async () => {
  await env.withSecurityRulesDisabled(async (ctx) => {
    await setDoc(doc(ctx.firestore(), "users/alice/transactions/tx1"), {
      type: "Crypto Deposit", amount: 100, status: "Pending Verification"
    });
  });
  await assertSucceeds(getDoc(doc(as("alice"), "users/alice/transactions/tx1")));
  await assertFails(updateDoc(doc(as("rootadmin"), "users/alice/transactions/tx1"), { status: "Confirmed" }));
});

test("users cannot forge completed deposits or real-money positions", async () => {
  await assertFails(addDoc(collection(as("alice"), "users/alice/transactions"), {
    type: "Deposit", amount: 100, status: "Completed", asset: "KES"
  }));
  await assertFails(addDoc(collection(as("alice"), "users/alice/transactions"), {
    type: "Deposit", amount: 100, status: "Pending", asset: "KES"
  }));
  await env.withSecurityRulesDisabled(async (ctx) => {
    await setDoc(doc(ctx.firestore(), "users/alice/transactions/server-created"), {
      type: "Deposit", amount: 100, status: "Pending", asset: "KES"
    });
  });
  await assertSucceeds(getDoc(doc(as("alice"), "users/alice/transactions/server-created")));
  await assertFails(addDoc(collection(as("alice"), "users/alice/positions"), {
    instrument: "EURUSD", stake: 100, status: "Open", isDemo: false, timestamp: Date.now(), kind: "SPOT", vector: "BUY", entryPrice: 1.1
  }));
  const practice = await assertSucceeds(addDoc(collection(as("alice"), "users/alice/positions"), {
    id: "practice-1", instrument: "EURUSD", stake: 100, status: "Open", isDemo: true,
    timestamp: Date.now(), kind: "SPOT", vector: "BUY", entryPrice: 1.1
  }));
  await assertSucceeds(updateDoc(practice, { status: "Closed", profit: 25, exitPrice: 1.2, closedAt: Date.now() }));
  await assertFails(updateDoc(practice, { isDemo: false }));
  await assertFails(addDoc(collection(as("alice"), "users/alice/positions"), {
    id: "practice-2", instrument: "EURUSD", stake: 100, status: "Open", isDemo: true,
    timestamp: Date.now(), kind: "SPOT", vector: "BUY", entryPrice: 1.1, profit: 10000
  }));
});

test("OTP records are server-only and cannot be read or written by clients", async () => {
  await assertFails(getDoc(doc(anon(), "otp_codes/alice")));
  await assertFails(setDoc(doc(anon(), "otp_codes/alice"), { code: "123456" }));
  await assertFails(getDoc(doc(as("alice"), "otp_codes/alice")));
  await assertFails(setDoc(doc(as("alice"), "otp_codes/alice"), { code: "123456" }));
  await assertFails(getDoc(doc(as("bob"), "otp_codes/alice")));
  await assertFails(setDoc(doc(as("bob"), "otp_codes/alice"), { code: "654321" }));
});


test("passkey credential documents are server-only", async () => {
  await assertFails(getDoc(doc(as("alice"), "users/alice/passkeys/key1")));
  await assertFails(setDoc(doc(as("alice"), "users/alice/passkeys/key1"), { credentialID: "credential" }));
  await assertFails(getDoc(doc(as("rootadmin"), "users/alice/passkeys/key1")));
});


test("Derived contracts are writable only by trusted server APIs", async () => {
  const owner = as("alice");
  const derived = doc(owner, "users/alice/positions/derived-client-write");
  await assertFails(setDoc(derived, {
    id: "derived-client-write", instrument: "V100", vector: "Rise", stake: 10,
    entryPrice: 1000, status: "Open", isDemo: true, timestamp: Date.now(),
    kind: "DERIVED", type: "RISE_FALL", side: "RISE", digit: 0,
    multiplier: 1.9, payout: 19, entryTick: 123, duration: 5, unit: "ticks"
  }));

  await env.withSecurityRulesDisabled(async (ctx) => {
    await setDoc(doc(ctx.firestore(), "users/alice/positions/server-derived"), {
      id: "server-derived", instrument: "V100", vector: "Rise", stake: 10,
      entryPrice: 1000, status: "Open", isDemo: true, timestamp: Date.now(),
      kind: "DERIVED", type: "RISE_FALL", side: "RISE", digit: 0,
      multiplier: 1.9, payout: 19, entryTick: 123, duration: 5, unit: "ticks"
    });
  });
  await assertFails(updateDoc(doc(owner, "users/alice/positions/server-derived"), {
    status: "Closed", result: "WON", profit: 9, exitPrice: 1001, closedAt: Date.now()
  }));
  await assertFails(deleteDoc(doc(owner, "users/alice/positions/server-derived")));

  const standard = doc(owner, "users/alice/positions/standard-demo");
  await assertSucceeds(setDoc(standard, {
    id: "standard-demo", instrument: "EURUSD", vector: "BUY", stake: 10,
    entryPrice: 1.1, status: "Open", isDemo: true, timestamp: Date.now(), kind: "SPOT"
  }));
});

test("live-trading permissions and consent evidence cannot be self-granted by an owner or browser admin", async () => {
  const alice = doc(as("alice"), "users/alice");
  await assertFails(updateDoc(alice, { "tradingPermissions.derivedLiveTrading": true }));
  await assertFails(updateDoc(alice, { "tradingPermissions.standardLiveTrading": true }));
  await assertFails(updateDoc(alice, { tradingPermissions: { derivedLiveTrading: true } }));
  await assertFails(updateDoc(alice, { derivedLiveTradingConsent: { accepted: true, disclosureVersion: "forged" } }));
  await assertFails(updateDoc(alice, { standardLiveTradingConsent: { accepted: true, disclosureVersion: "forged" } }));
  const adminDb = as("rootadmin", { email: ADMIN_EMAIL, email_verified: true });
  await assertFails(updateDoc(doc(adminDb, "users/alice"), { "tradingPermissions.standardLiveTrading": true }));
  // Ordinary profile edits are unaffected.
  await assertSucceeds(updateDoc(alice, { "profile.phone": "+44 7000000001" }));
});

test("standard live-execution records are closed to every browser client", async () => {
  const paths = ["liveOrderIntents/x", "liveExecutions/x", "liveExecutionExceptions/x", "liveLedger/x", "liveCustomerEscrow/alice", "liveUserRisk/alice", "liveExecutionAudit/x"];
  for (const path of paths) {
    await assertFails(getDoc(doc(as("alice"), path)));
    await assertFails(setDoc(doc(as("alice"), path), { balance: 1_000_000 }));
    await assertFails(setDoc(doc(as("rootadmin", { email: ADMIN_EMAIL, email_verified: true }), path), { balance: 1_000_000 }));
  }
});

test("browser clients still cannot create or settle REAL standard positions", async () => {
  const positions = collection(as("alice"), "users/alice/positions");
  await assertFails(setDoc(doc(positions, "real-1"), {
    id: "real-1", instrument: "BTC/USD", vector: "BUY", stake: 100, entryPrice: 60000, status: "Open",
    isDemo: false, timestamp: Date.now(), kind: "SPOT",
  }));
});


test("device permission preferences are private, per-device and owner-writable only", async () => {
  const valid = {
    uid: "alice",
    deviceId: "browser_device_1234567890",
    preferences: { notifications: true, geolocation: false, camera: false, microphone: false },
    browserPermissions: { notifications: "granted", geolocation: "prompt", camera: "unsupported", microphone: "unsupported" },
    createdAt: Date.now(),
    updatedAt: Date.now(),
  };
  const own = doc(as("alice"), "users/alice/devicePreferences/browser_device_1234567890");
  await assertSucceeds(setDoc(own, valid));
  await assertSucceeds(getDoc(own));
  await assertFails(getDoc(doc(as("bob"), "users/alice/devicePreferences/browser_device_1234567890")));
  await assertFails(setDoc(doc(as("alice"), "users/alice/devicePreferences/another_device_1234567890"), valid));
  await assertFails(setDoc(doc(as("alice"), "users/alice/devicePreferences/browser_device_1234567890"), {
    ...valid, preferences: { ...valid.preferences, camera: "yes" },
  }));
  await assertFails(setDoc(doc(as("alice"), "users/alice/devicePreferences/browser_device_1234567890"), {
    ...valid, unexpected: true,
  }));
});

test("tutorial progress is private, owner-writable and schema constrained", async () => {
  const progress = {
    uid: "alice",
    tutorialId: "varban_page_tutorial_dashboard",
    completed: false,
    dismissed: false,
    currentStep: 2,
    totalSteps: 5,
    updatedAt: Date.now(),
  };
  const own = doc(as("alice"), "users/alice/tutorialProgress/varban_page_tutorial_dashboard");
  await assertSucceeds(setDoc(own, progress));
  await assertSucceeds(updateDoc(own, { completed: true, completedAt: Date.now(), updatedAt: Date.now() }));
  await assertFails(getDoc(doc(as("bob"), "users/alice/tutorialProgress/varban_page_tutorial_dashboard")));
  await assertFails(setDoc(doc(as("alice"), "users/alice/tutorialProgress/varban_page_tutorial_dashboard"), {
    ...progress, currentStep: 51,
  }));
  await assertFails(setDoc(doc(as("alice"), "users/alice/tutorialProgress/varban_page_tutorial_dashboard"), {
    ...progress, unexpected: true,
  }));
});
