# Client Pages Wiring Guide

How every page under `/client/*` should read, write and display data so that **real** and **demo** accounts both work, survive a refresh, and follow the user across devices.

Status labels used below were checked against the code on 3 Nov 2026:
**OK** works as intended · **PARTIAL** works but has a gap · **BROKEN** does not do what the page promises · **UNCHECKED** not reviewed in depth.

---

## 0. Progress log

**Step 1 (done, 4 Nov 2026).**
- One demo balance (`varban_practice_balance`), also saved to `users/{uid}.demoBalance` (`src/app/lib/demo-wallet.ts`).
- `useAccountMode()` and `usePositions(mode)` replace the copy-pasted state in dashboard, wallet, positions, orders, history, portfolio, both terminals and the layout header.
- `src/app/lib/trades.ts` is now the only code that writes positions: `placeTrade`, `closeTrade`, `fillOrder`, `cancelOrder`, `voidTrade`.
- `useTradeEngine` fills limit and stop orders, closes on stop loss or take profit, and settles timed trades while the terminal is open. A timed trade that ended while the app was closed is cancelled and its stake returned (we have no price history to settle it fairly).
- Derived contracts are saved to `positions` (`kind: "DERIVED"`) and settle from the tick engine.
- Real-money trades are refused with a clear message until the server settlement service exists (step 4).
- Positions are read without a database index: filtering and sorting happen in the app.

**Known limits after step 1:** stop loss, take profit and limit orders are only checked while the terminal page is open; real-money trading, payments, bots, referral payouts and 2FA enforcement are untouched (steps 4 to 6).


## 1. Ground rules

1. **One account mode, one source of truth.** The mode (`REAL` or `DEMO`) is stored in `localStorage["varban_account_mode"]`. Whoever changes it must also fire `window.dispatchEvent(new Event("varban_account_mode_changed"))`. Every page that shows balance, positions, orders, history or transactions **must listen for that event** and re-read the mode. (Today only dashboard, positions and the two terminals do. See section 4.)
2. **One demo balance.** There must be a single demo-balance key. Today there are two (`varban_demo_balance` and `varban_practice_balance`). Standardise on `varban_practice_balance` (used by both terminals, the Derived ledger and `demo-wallet.ts`) and move the dashboard and wallet to it. After a change, fire `varban_balance_update`.
3. **Demo money is stored in the database, not just the browser.** Browser storage is lost when the user clears data or switches device. Store it at `users/{uid}.demoBalance` (the user may write this field; the rules only block `balance`, `equity` and `referral`). Keep `localStorage` as a fast cache only.
4. **Real money is written only by the server.** The Firestore rules (correctly) stop users editing `balance` and `equity`. Deposits, withdrawals, settlement of real trades and referral payouts therefore need server code that uses the Firebase Admin SDK. The project has no Admin SDK yet (`firebase-admin` is not in `package.json`). Adding it is the single biggest piece of work in this guide.
5. **Every record carries its mode.** Every document in `positions`, `transactions` and `orders` has `isDemo: boolean`. Pages filter on it. Real and demo rows never mix.
6. **A page is not done until a refresh shows the same thing.** Test every write by reloading.

---

## 2. Data model

All paths are under `users/{uid}` and are already allowed by the rules (`transactions`, `positions`, `watchlist`, `notifications`, `sessions`, `passkeys`, `bots`, `kyc_submissions`). **`orders` and `derived_contracts` are not in that list; they must be added to the rules** (or stored in `positions` with `status: "Pending"`).

| Path | Written by | Key fields |
|---|---|---|
| `users/{uid}` | client (profile), server (balance) | `balance`, `equity` (server only), `demoBalance`, `currency`, `preferences.*`, `status.*`, `referralCode` |
| `users/{uid}/positions/{id}` | client for demo, server for real | `instrument`, `vector` (Buy/Sell/Rise/Fall...), `stake`, `entryPrice`, `exitPrice`, `status` (`Open`, `Pending`, `Closed`), `isDemo`, `openedAt`, `closedAt`, `profit`, `earlyExit`, `kind` (`SPOT`, `DURATION`, `DERIVED`), `contractType`, `duration`, `sl`, `tp`, `leverage` |
| `users/{uid}/transactions/{id}` | server | `type`, `amount`, `status`, `method`, `isDemo`, `createdAt`, `reference` |
| `users/{uid}/watchlist/{symbol}` | client | `symbol`, `name`, `category`, `timestamp` |
| `users/{uid}/bots/{id}` | client | `botId`, `status`, `allocation`, `isDemo`, `startedAt` |
| `settings/platform` | admin | payout rate, deposit limits, maintenance flag |

Rule of thumb for settlement: **demo trades may settle in the browser and be saved by the client; real trades are opened and settled by a server route** that checks the price against the tick engine, then updates `balance` and the position in one batch.

---

## 3. Shared pieces to build once

1. **`useAccountMode()` hook** (`src/app/lib/use-account-mode.ts`). Returns `{ mode, setMode, balance, isDemo }`. Reads `localStorage`, listens for `varban_account_mode_changed` and `varban_balance_update`, and exposes the right balance (`profile.balance` or `demoBalance`). Replace the copy-pasted `useState`/`useEffect` blocks that every page repeats today.
2. **`usePositions(mode)` hook.** Subscribes to `users/{uid}/positions`, filters by `isDemo`, and returns `{ open, pending, closed }`. Used by terminal, derived terminal, positions, orders, history, portfolio and dashboard.
3. **`placeTrade()` / `closeTrade()` helpers.** One function writes the position document (and for demo also the new `demoBalance`) so no page can forget to save.
4. **Server route `POST /api/trade/settle`** (real accounts). Verifies the ID token (`verifyUser` already exists in `src/app/lib/server/verify-admin.ts`), re-derives the result from the tick engine, writes balance and position with the Admin SDK.

---

## 4. Page by page

### `/client/dashboard`: PARTIAL
- Reads positions and watchlist from Firestore, listens for mode changes.
- Reads the demo balance from the wrong key (`varban_demo_balance`), so it will not show what the terminals changed.
- **Wire:** use `useAccountMode()`; show open count and profit or loss from `usePositions`.

### `/client/terminal` (Forex / CFDs / Crypto): BROKEN (persistence)
- `handleExecution` only calls `setPositions` / `setPendingOrders` in React state. **Nothing is written to Firestore**, so positions, orders, history and portfolio never see these trades, and a refresh loses them.
- Demo balance is not reduced when a trade is placed.
- **Wire:** on execute, call `placeTrade()` (writes the position with `isDemo`, deducts stake from `demoBalance` for demo). Load open and pending positions from `usePositions`. Closing a position calls `closeTrade()`. For real mode, call the server route and show "Request sent" until the server confirms.
- Spread and leverage shown on the ticket are display defaults. Real values must come from `settings/platform` or per-instrument config.

### `/client/derived-terminal` (Derived Hub): PARTIAL
- Contracts settle from our own tick engine and the practice balance moves correctly.
- History lives only in `localStorage["varban_derived_ledger_v1"]`.
- **Wire:** `useDerivedLedger` should write each contract to `positions` (`contractType`, `side`, `digit`, `stake`, `payout`, `entryTick`, `status`, `isDemo: true`) on purchase and update it on settlement or early exit. Load unsettled contracts on page open so a refresh does not lose them. Real-money contracts: add a server settle route (see section 3).

### `/client/positions`: PARTIAL
- Reads `positions` where `status == "Open"`, filters by `isDemo`, listens for mode changes.
- Empty in practice because the terminals never write (see above). Becomes correct once they do.
- **Wire:** the "close" action must call `closeTrade()` (demo) or the server route (real).

### `/client/orders`: PARTIAL
- Reads the same collection and filters by mode once on load. **Does not listen for `varban_account_mode_changed`**, so toggling the account does not refresh it.
- **Wire:** `useAccountMode()`; show pending limit and stop orders; add Cancel.

### `/client/history`: PARTIAL
- Reads `status == "Closed"`, filters by mode, same missing event listener.
- CSV export exists. Check it exports only the visible mode.
- **Wire:** `useAccountMode()`, `usePositions().closed`.

### `/client/portfolio`: PARTIAL
- Uses `profile.equity || profile.balance` for every mode, so a **demo user sees the real account's equity.**
- **Wire:** use the mode-aware balance; compute allocation and curve from `closed` positions of the chosen mode.

### `/client/wallet` (deposit, withdraw, activity): PARTIAL
- Reads `transactions` and shows the right balance per mode.
- M-Pesa Daraja has been wired through authenticated server routes: STK initiation, a per-payment callback capability, Safaricom STK Query verification, idempotent Admin SDK settlement, and an authenticated status endpoint. The wallet form sends KES and the server converts to USD using the exchange rate captured on the payment intent.
- USDT deposits use a fixed TRON/TRC20 receiving address. The authenticated submission route accepts a 64-character transaction ID and claimed USDT amount, reserves each chain transaction ID once, and creates a pending transaction. The accepted token contract is Tether's published TRON USDT contract `TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t` (see [Tether supported protocols](https://tether.to/en/supported-protocols/)). It does not credit the balance. Admins review it at `/admin/deposits`, open the transaction in TronScan, verify success, official USDT TRC20 contract, exact recipient, confirmations and actual received amount, then enter the verified USDT amount. Approval requires the entered amount to match the submitted amount and uses the server-side idempotent ledger commit to credit the equivalent USD amount. This is a manual-review flow, not an automated blockchain watcher. The receiving wallet must be company-controlled and reconciled before live customer deposits are accepted.
- Daraja callbacks do not provide a documented cryptographic signature. The callback body is treated as an untrusted notification; no balance is credited until the server verifies the stored CheckoutRequestID with Safaricom STK Query. See `docs/MPESA_DARAJA_PRODUCTION.md`.
- Live collections remain gated on Safaricom Go Live approval, production credentials, the approved shortcode/passkey, HTTPS callback reachability, `MPESA_KES_PER_USD`, and controlled end-to-end live testing. Airtel, Paystack and crypto remain disabled until their own trusted settlement flows are implemented.
- Demo mode: hide real deposit and withdraw forms; show a "Top up practice balance" button that writes `demoBalance`.
- Withdrawals: create a `Pending` transaction and reserve the amount; an admin approves in `/admin/withdrawals`; the server then pays out and finalises. Enforce the 2FA rule shown in Security settings here (it is not enforced anywhere today).

### `/client/watchlist`: OK
- Add, remove and list use `users/{uid}/watchlist` with set and delete. Prices poll every 5 seconds.
- **Wire:** batch the price calls (see "Performance" below).

### `/client/bots`: BROKEN (persistence)
- Pure local state: the marketplace never saves a started bot. The `bots` sub-collection is allowed by the rules but unused.
- **Wire:** "Start bot" writes `users/{uid}/bots/{id}` (`status`, `allocation`, `isDemo`). A bot runner needs a server worker (a scheduled job) that places trades through `/api/trade/settle`. Until the worker exists, label the page as a catalogue and do not take money.

### `/client/exchange`: UNCHECKED
- Composed of `ExchangeForm` and `ExchangeMarkets`. Confirm that a swap writes a transaction and changes balances. If it only animates, treat it like bots.

### `/client/account` (Profile, KYC, Security, Alerts, Display): PARTIAL
- Profile, Display and Alerts save to `users/{uid}` correctly. Language now applies on save.
- **2FA flag is not enforced** at sign-in or on withdrawals.
- **Display timezone** is saved but pages ignore it except the Derived Hub clock.
- **Wire:** read `preferences.alerts` before creating notifications; enforce `mfaEnabled` in the withdrawal route; apply timezone through one helper.

### `/client/referral`: PARTIAL
- Lists users where `referredBy == uid`. Shows the link. No reward is ever paid.
- **Wire:** pay referral rewards from the server when the referred user's first deposit completes; record a `transactions` row of type `Referral Bonus`.

### `/client/news`, `/client/news/[id]`, `/client/calendar`, `/client/markets`, `/heatmaps`, `/screener`: OK (read-only)
- No user data to persist. Make sure market and news calls are cached (see Performance).

### `/client/vps`: UNCHECKED
- Writes a transaction when a plan is bought. Confirm the debit comes from the server, not the client.

---

## 5. Header and account toggle

- The Real/Demo switch lives in `ProfileDropdown`. It now moves when pressed (the old Switch looked for a library attribute that no longer exists).
- Callers must keep the same three lines: set state, save `varban_account_mode`, dispatch `varban_account_mode_changed`. Move them into `useAccountMode().setMode` so no page can forget.

---


## 5A. Shared authenticated account drawer

All authenticated client surfaces must use the single `src/components/layout/ProfileDropdown.tsx` component for the account menu. Standard workspace routes inherit it through `AuthedLayout`; adaptive public/authenticated routes use `AdaptiveLayout`; the Standard and Derived terminals mount the same component in their desktop headers and mobile terminal variants. Do not create a separate account drawer or profile menu in an individual client page.

The shared drawer includes the locale selector (English, French, Spanish, Portuguese and Simplified Chinese), REAL/DEMO mode control, balance, wallet shortcuts, profile settings, sign-out, and an Administration link for users whose verified profile role or configured super-admin identity grants admin access. The `/admin/*` workspace itself continues to use `AdminSidebar` for its full administrative navigation. Keep admin links role-gated; never infer admin access from a client-side route or a display name.

Avatar source priority is uploaded profile photo, Firebase/Google photo, then initials derived from the user's full name/display name. The mobile terminal variants render the shared drawer directly rather than wrapping a second, visually different profile panel around it.

## 6. Performance (this is what drove the Vercel bill)

- Add `Cache-Control: s-maxage=2, stale-while-revalidate=5` to `/api/market-data`.
- Add one batched route `GET /api/market-data/batch?symbols=A,B,C` and use it on watchlist, markets and commodities.
- Stop polling when the tab is hidden (`document.visibilityState`).
- Public market pages: poll every 15 to 30 seconds, not 3 to 5.

---

## 7. Suggested order of work

1. `useAccountMode`, `usePositions`, `placeTrade`, `closeTrade`; one demo-balance key; `demoBalance` field. *(small, unblocks everything)*
2. Terminal and Derived Hub write positions. Positions, orders, history, portfolio and dashboard then light up with no further change.
3. Add event listeners to orders, history and portfolio; fix portfolio equity per mode.
4. Add Firebase Admin SDK, then: payment routes (auth, callback, credit), withdrawal approval, `/api/trade/settle` for real accounts.
5. Persist bots and exchange; add the bot worker.
6. Referral payouts; 2FA enforcement; timezone helper.
7. Caching and batching for market data.

---

## 8. Acceptance checklist (run for both REAL and DEMO)

- [ ] Toggle the account in the header: dashboard, wallet, positions, orders, history and portfolio all change without a reload.
- [ ] Place a trade in the terminal: balance drops by the stake; the trade appears in Positions and Orders (if pending).
- [ ] Reload the page: the trade is still there.
- [ ] Close the trade: it moves to History with exit price and profit or loss; balance changes correctly.
- [ ] Open the app on a second device: same positions and the same demo balance.
- [ ] Derived contract: buy, wait for the final tick, see the result in the ledger; reload and see it in history.
- [ ] Real mode: a deposit is credited only after the provider callback; a user editing the request cannot credit another account.
- [ ] A demo user never sees real balances anywhere, and a real user never sees demo trades.
- [ ] Clearing browser data does not lose the demo balance or any trade.
