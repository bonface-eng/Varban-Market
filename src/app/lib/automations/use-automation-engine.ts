'use client';

import { useEffect, useRef } from 'react';
import { collection, doc, onSnapshot, runTransaction, setDoc, updateDoc } from 'firebase/firestore';
import { useUser, useFirestore } from '@/firebase';
import { AUTOMATION_TEMPLATES, evaluateAutomation } from './catalog';

type AccountMode = 'REAL' | 'DEMO';
type MarketType = 'standard' | 'derived';

interface AutomationRecord {
  id: string;
  recordType?: string;
  enabled?: boolean;
  status?: string;
  symbol?: string;
  marketType?: MarketType;
  strategyId?: string;
  name?: string;
  templateId?: string;
  stake?: number;
  minStake?: number;
  maxStake?: number;
  maxDailyRuns?: number;
  maxDailyLoss?: number;
  cooldownSeconds?: number;
  stopLossPercent?: number;
  takeProfitPercent?: number;
  martingaleEnabled?: boolean;
  martingaleMultiplier?: number;
  maxMartingaleSteps?: number;
  martingaleStep?: number;
  dailyLossDate?: string;
  dailyLossAmount?: number;
  timeframe?: string;
  lastEvaluatedAt?: number;
  lastSignal?: string | null;
  lastTriggeredAt?: number;
  dailyRunCount?: number;
  dailyRunDate?: string;
  executionLockUntil?: number;
}

interface Options {
  marketType: MarketType;
  symbol: string;
  price: number | null | undefined;
  accountMode: AccountMode;
  execute: (signal: 'BUY' | 'SELL', automation: AutomationRecord, price: number) => Promise<any> | any;
}

const DEFAULT_SETTINGS = {
  enabled: true,
  maxStake: 100,
  maxDailyRuns: 10,
  maxDailyLoss: 250,
  cooldownSeconds: 60,
  notifyOnRun: true,
  notifyOnFailure: true,
};

const utcDay = (time: number) => new Date(time).toISOString().slice(0, 10);

/**
 * Price evaluation is local. Firestore is touched only when a signal changes
 * or an actual order is eligible, not for every synthetic tick.
 */
export function useAutomationEngine({ marketType, symbol, price, accountMode, execute }: Options) {
  const { user } = useUser();
  const db = useFirestore();
  const prices = useRef<number[]>([]);
  const automationRef = useRef<AutomationRecord[]>([]);
  const settingsRef = useRef<any>(DEFAULT_SETTINGS);
  const busy = useRef(new Set<string>());
  const executeRef = useRef(execute);
  executeRef.current = execute;

  useEffect(() => {
    prices.current = [];
  }, [symbol, marketType]);

  useEffect(() => {
    automationRef.current = [];
    settingsRef.current = DEFAULT_SETTINGS;
    if (!db || !user?.uid) return;
    return onSnapshot(collection(db, `users/${user.uid}/bots`), snapshot => {
      const records = snapshot.docs.map(item => ({ id: item.id, ...item.data() } as AutomationRecord & any));
      automationRef.current = records.filter(item => item.recordType === 'automation');
      const settings = records.find(item => item.id === 'settings' && item.recordType === 'settings');
      settingsRef.current = { ...DEFAULT_SETTINGS, ...(settings || {}) };
    }, error => console.error('Automation configuration listener failed:', error));
  }, [db, user?.uid]);

  useEffect(() => {
    if (!Number.isFinite(price) || !price || price <= 0) {
      prices.current = [];
      return;
    }
    if (!db || !user?.uid) return;
    const series = prices.current;
    if (series[series.length - 1] !== price) {
      series.push(price);
      if (series.length > 100) series.shift();
    }
    if (settingsRef.current.enabled === false || series.length < 22) return;

    const run = async () => {
      const now = Date.now();
      const day = utcDay(now);
      const settingsPath = doc(db, `users/${user.uid}/bots/settings`);

      for (const automation of automationRef.current) {
        if (!automation.enabled || automation.status === 'paused') continue;
        if (automation.marketType !== marketType || automation.symbol !== symbol) continue;
        const template = AUTOMATION_TEMPLATES.find(item => item.id === automation.templateId);
        if (!template || template.strategyId !== automation.strategyId || !template.markets.includes(marketType)) continue;
        if (!automation.strategyId || busy.current.has(automation.id)) continue;

        const intervalMs = automation.timeframe === 'tick' ? 0 : automation.timeframe === '5m' ? 300000 : automation.timeframe === '15m' ? 900000 : 60000;
        if (intervalMs > 0 && automation.lastEvaluatedAt && now - automation.lastEvaluatedAt < intervalMs) continue;

        const signal = evaluateAutomation(automation.strategyId, series);
        const automationPath = doc(db, `users/${user.uid}/bots/${automation.id}`);

        // Reset a previous signal only once when the local evaluator returns neutral.
        // This avoids three Firestore reads on every no-signal tick.
        if (!signal) {
          if (automation.lastSignal || (intervalMs > 0 && (!automation.lastEvaluatedAt || now - automation.lastEvaluatedAt >= intervalMs))) {
            busy.current.add(automation.id);
            void updateDoc(automationPath, { lastSignal: null, lastEvaluatedAt: now, updatedAt: now })
              .catch(error => console.error('Automation signal reset failed:', error))
              .finally(() => busy.current.delete(automation.id));
          }
          continue;
        }
        if (automation.lastSignal === signal) continue;

        busy.current.add(automation.id);
        let attemptedStake = Number(automation.stake || 0);

        try {
          const execution = await runTransaction(db, async transaction => {
            const [automationSnapshot, settingsSnapshot] = await Promise.all([
              transaction.get(automationPath),
              transaction.get(settingsPath),
            ]);
            if (!automationSnapshot.exists()) return false;
            const latest = automationSnapshot.data() as AutomationRecord & any;
            const latestTemplate = AUTOMATION_TEMPLATES.find(item => item.id === latest.templateId);
            if (!latestTemplate || latestTemplate.strategyId !== latest.strategyId || !latestTemplate.markets.includes(latest.marketType)) return false;
            const settings = { ...DEFAULT_SETTINGS, ...settingsRef.current, ...(settingsSnapshot.exists ? settingsSnapshot.data() : {}) };
            if (!latest.enabled || latest.status === 'paused' || settings.enabled === false) return false;
            if (Number(latest.executionLockUntil || 0) > now) return false;
            if (latest.marketType !== marketType || latest.symbol !== symbol) return false;
            if (latest.lastSignal === signal) return false;

            const latestInterval = latest.timeframe === 'tick' ? 0 : latest.timeframe === '5m' ? 300000 : latest.timeframe === '15m' ? 900000 : 60000;
            if (latestInterval > 0 && latest.lastEvaluatedAt && now - latest.lastEvaluatedAt < latestInterval) return false;

            const cooldown = Math.max(5, Number(latest.cooldownSeconds ?? 15));
            if (latest.lastTriggeredAt && now - latest.lastTriggeredAt < cooldown * 1000) return false;

            const dailyCount = latest.dailyRunDate === day ? Number(latest.dailyRunCount || 0) : 0;
            const globalDailyCount = settings.dailyRunDate === day ? Number(settings.dailyRunCount || 0) : 0;

            const baseStake = Number(latest.stake || 0);
            const martingaleStep = latest.martingaleEnabled ? Math.max(0, Number(latest.martingaleStep || 0)) : 0;
            const multiplier = Math.max(1, Math.min(5, Number(latest.martingaleMultiplier || 2)));
            const stake = latest.martingaleEnabled ? baseStake * multiplier ** martingaleStep : baseStake;
            const instrumentMin = Number(latest.minStake || 0.1);
            if (!Number.isFinite(stake) || stake < instrumentMin) {
              transaction.update(automationPath, {
                lastEvaluatedAt: now, lastSignal: signal, lastStatus: 'risk-limited',
                lastError: `Stake must be at least ${instrumentMin}.`,
              });
              return false;
            }

            transaction.update(automationPath, {
              lastEvaluatedAt: now,
              lastSignal: signal,
              lastTriggeredAt: now,
              dailyRunDate: day,
              dailyRunCount: dailyCount + 1,
              executionLockUntil: now + 30000,
            });
            const globalCounter = { dailyRunDate: day, dailyRunCount: globalDailyCount + 1 };
            if (settingsSnapshot.exists()) transaction.update(settingsPath, globalCounter);
            else transaction.set(settingsPath, { recordType: 'settings', ...globalCounter }, { merge: true });
            return { stake };
          });

          if (!execution) continue;
          attemptedStake = execution.stake;
          const result = await executeRef.current(signal as 'BUY' | 'SELL', { ...automation, stake: attemptedStake }, price);
          const ok = result?.ok !== false;
          const runId = `run_${automation.id}_${now}`;
          const historyRecord = {
            recordType: 'run',
            automationId: automation.id,
            automationName: automation.name || 'Automation',
            templateId: automation.templateId || automation.id,
            strategyId: automation.strategyId,
            marketType, symbol, signal,
            stake: attemptedStake,
            status: ok ? 'success' : 'failed',
            mode: accountMode,
            message: ok ? `${accountMode === 'REAL' ? 'Live' : 'Demo'} order submitted through the terminal execution engine.` : (result?.error || 'The terminal rejected this order.'),
            orderId: result?.id || result?.contract?.id || null,
            price,
            createdAt: now,
          };

          let historySaved = true;
          try {
            await setDoc(doc(db, `users/${user.uid}/bots/${runId}`), historyRecord);
          } catch (historyError) {
            historySaved = false;
            console.error('Automation order was submitted but its history record could not be saved:', historyError);
          }

          try {
            if (ok && settingsRef.current.notifyOnRun && typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
              new Notification('Varban Automations', { body: `${automation.name || 'Automation'} submitted a ${signal} ${accountMode.toLowerCase()} order on ${symbol}.` });
            }
            if (!ok && settingsRef.current.notifyOnFailure && typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
              new Notification('Varban Automations', { body: `${automation.name || 'Automation'} failed: ${result?.error || 'Execution rejected'}` });
            }
          } catch (notificationError) {
            console.warn('Automation browser notification could not be displayed:', notificationError);
          }

          try {
            await updateDoc(automationPath, {
              lastStatus: ok ? 'success' : 'failed',
              lastError: ok ? (historySaved ? null : 'Order submitted, but its history record could not be saved.') : (result?.error || 'Execution failed'),
              executionLockUntil: 0,
              updatedAt: Date.now(),
            });
          } catch (statusError) {
            console.error('Order result was recorded but the automation status could not be updated:', statusError);
          }
        } catch (error) {
          console.error('Automation execution failed:', error);
          await setDoc(doc(db, `users/${user.uid}/bots/run_${automation.id}_${now}`), {
            recordType: 'run',
            automationId: automation.id,
            automationName: automation.name || 'Automation',
            templateId: automation.templateId || automation.id,
            strategyId: automation.strategyId,
            marketType, symbol, signal,
            stake: attemptedStake,
            status: 'failed',
            message: error instanceof Error ? error.message : 'Unexpected execution error.',
            price,
            createdAt: now,
          }).catch(() => {});
          await updateDoc(automationPath, {
            lastStatus: 'failed',
            lastError: error instanceof Error ? error.message : 'Unexpected execution error.',
            executionLockUntil: 0,
            updatedAt: Date.now(),
          }).catch(() => {});
        } finally {
          busy.current.delete(automation.id);
        }
      }
    };
    void run();
  }, [db, user?.uid, marketType, symbol, price, accountMode]);
}
