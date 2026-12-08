'use client';

/**
 * Reusable tutorial overlay. Signed-in progress is stored in Supabase;
 * anonymous visitors retain only browser-local progress.
 * The overlay is portalled to document.body so transformed workspace shells
 * cannot clip it outside the viewport.
 */
import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { Card } from '@/components/ui/card';
import { useTranslation } from '@/app/lib/i18n-context';
import { clientCopy as copy } from '@/app/lib/client-copy';
import { useUser } from '@/lib/supabase/use-user';
import { Info, X, Loader2 } from 'lucide-react';

export interface TutorialStep {
  selector: string;
  title: string;
  description: string;
}

interface PageTutorialProps {
  steps: TutorialStep[];
  storageKey: string;
  delay?: number;
}

type TutorialProgress = {
  completed?: boolean;
  dismissed?: boolean;
  currentStep?: number;
  totalSteps?: number;
  completedSteps?: number[];
};

function tutorialDocumentId(key: string) {
  return key.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120);
}

function findTutorialTarget(selector: string): Element | null {
  // CSS querySelector on a comma-separated selector follows document order,
  // not selector priority. Check each candidate in authored priority order.
  const workflowSelector = '[data-tutorial-workflow], [data-workspace-content], main section, main form, main table';
  const overviewSelector = '[data-tutorial-overview], main h1, main h2, main [role="region"]';
  const isWorkflowStep = /workflow|order|trade|ticket|position|submit|execute|chart|market|control/i.test(selector);
  const fallbackSelector = isWorkflowStep ? workflowSelector : overviewSelector;
  const candidates = [
    ...selector.split(',').map(value => value.trim()).filter(Boolean),
    ...fallbackSelector.split(',').map(value => value.trim()).filter(Boolean),
    ...(isWorkflowStep ? overviewSelector : workflowSelector).split(',').map(value => value.trim()).filter(Boolean),
  ];
  for (const candidate of candidates) {
    try {
      const element = document.querySelector(candidate);
      if (!element) continue;
      const rect = element.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) return element;
    } catch { /* Skip invalid optional selectors. */ }
  }
  return null;
}

function scrollTargetIntoView(element: Element) {
  const rect = element.getBoundingClientRect();
  const margin = 28;
  if (rect.top >= margin && rect.bottom <= window.innerHeight - margin) return;
  element.scrollIntoView({
    behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
    block: 'center',
    inline: 'nearest',
  });
}

export default function PageTutorial({ steps, storageKey, delay = 1500 }: PageTutorialProps) {
  const { locale } = useTranslation();
  const { user, loading: authLoading } = useUser();
  const tutorialId = useMemo(() => tutorialDocumentId(storageKey), [storageKey]);
  const completionStorageKey = `${storageKey}:completed`;
  const [currentStep, setCurrentStep] = useState(0);
  const [isVisible, setIsVisible] = useState(false);
  const [isCompleted, setIsCompleted] = useState(false);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [targetRect, setTargetRect] = useState<DOMRect | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [completedSteps, setCompletedSteps] = useState<number[]>([]);
  const [progressLoadFailed, setProgressLoadFailed] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [guidePosition, setGuidePosition] = useState<'top-left' | 'top-right' | 'bottom-left' | 'bottom-right'>('bottom-right');

  useEffect(() => setMounted(true), []);

  useEffect(() => {
    if (authLoading || !steps.length) return;
    let active = true;
    let timer: number | undefined;
    const load = async () => {
      setHasLoaded(false);
      try {
        let progress: TutorialProgress | null = null;
        if (user) {
          const token = await user.getIdToken();
          const response = await fetch(`/api/account/onboarding/progress?guideId=${encodeURIComponent(tutorialId)}`, { headers: { Authorization: `Bearer ${token}` }, cache: 'no-store' });
          const result = await response.json().catch(() => ({}));
          if (!response.ok) throw new Error(result.error || 'Could not load guide progress.');
          progress = result.progress || null;
        }
        if (!active) return;

        // Migrate legacy local-only tutorial completion into the account record.
        const legacySeen = localStorage.getItem(storageKey) === 'true';
        const legacyCompleted = localStorage.getItem(completionStorageKey) === 'true';
        if (!progress && legacySeen) {
          progress = { completed: legacyCompleted, dismissed: !legacyCompleted, currentStep: 0, totalSteps: steps.length };
          if (user) {
            const token = await user.getIdToken();
            const response = await fetch('/api/account/onboarding/progress', { method: 'PUT', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ guideId: tutorialId, currentStep: 0, totalSteps: steps.length, completedSteps: [], completed: legacyCompleted, dismissed: !legacyCompleted }), cache: 'no-store' });
            if (!response.ok) throw new Error('Could not migrate saved guide progress.');
          }
        }

        const completed = Boolean(progress?.completed);
        const alreadyDismissed = Boolean(completed || progress?.dismissed);
        setIsCompleted(completed);
        setCurrentStep(Math.min(Math.max(0, Number(progress?.currentStep) || 0), Math.max(0, steps.length - 1)));
        setCompletedSteps(Array.isArray(progress?.completedSteps) ? progress.completedSteps : []);
        setIsVisible(!alreadyDismissed);
        setHasLoaded(true);
        if (!alreadyDismissed) timer = window.setTimeout(() => { if (active) setIsVisible(true); }, delay);
      } catch (error) {
        if (!active) return;
        // Keep the guide available but do not let authenticated users advance
        // until the authoritative progress record can be read and written.
        if (user) {
          setProgressLoadFailed(true);
          setCurrentStep(0); setCompletedSteps([]); setIsCompleted(false); setIsVisible(true);
          setSaveError('Saved guide progress could not be loaded. Retry before continuing.');
          setHasLoaded(true);
          return;
        }
        const legacySeen = localStorage.getItem(storageKey) === 'true';
        setIsCompleted(localStorage.getItem(completionStorageKey) === 'true');
        setIsVisible(!legacySeen);
        setHasLoaded(true);
        if (!legacySeen) timer = window.setTimeout(() => { if (active) setIsVisible(true); }, delay);
        console.warn('[Tutorial] Could not load saved progress:', error instanceof Error ? error.message : 'Unknown error');
      }
    };
    void load();
    return () => { active = false; if (timer) window.clearTimeout(timer); };
  }, [authLoading, user?.uid, tutorialId, storageKey, completionStorageKey, delay, steps.length]);

  const persistProgress = useCallback(async (next: { completed: boolean; dismissed: boolean; currentStep: number; completedSteps?: number[] }) => {
    if (!user) {
      if (next.completed || next.dismissed) localStorage.setItem(storageKey, 'true');
      else localStorage.removeItem(storageKey);
      if (next.completed) localStorage.setItem(completionStorageKey, 'true');
      else localStorage.removeItem(completionStorageKey);
      setIsCompleted(next.completed);
      return;
    }
    const now = Date.now();
    const token = await user.getIdToken();
    const nextCompletedSteps = next.completedSteps || completedSteps;
    const response = await fetch('/api/account/onboarding/progress', { method: 'PUT', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ guideId: tutorialId, completed: next.completed, dismissed: next.dismissed, currentStep: next.currentStep, totalSteps: steps.length, completedSteps: nextCompletedSteps }), cache: 'no-store' });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(result.error || 'Could not save guide progress.');
    setCompletedSteps(nextCompletedSteps);
    if (next.completed || next.dismissed) localStorage.setItem(storageKey, 'true');
    else localStorage.removeItem(storageKey);
    if (next.completed) localStorage.setItem(completionStorageKey, 'true');
    else localStorage.removeItem(completionStorageKey);
    setIsCompleted(next.completed);
  }, [user, tutorialId, storageKey, completionStorageKey, steps.length, completedSteps]);

  const targetSelectorSignature = steps.map(step => step.selector).join('\n');

  // Place the reopen control in the clearest viewport corner, avoiding every
  // guided target on this page rather than covering a control the user needs.
  useEffect(() => {
    if (isVisible || isCompleted || !hasLoaded) return;
    let frame = 0;
    const placeGuide = () => {
      const targets: DOMRect[] = [];
      for (const selector of targetSelectorSignature.split('\n').filter(Boolean)) {
        try {
          const element = findTutorialTarget(selector);
          if (!element) continue;
          const rect = element.getBoundingClientRect();
          if (rect.width > 0 && rect.height > 0) targets.push(rect);
        } catch { /* Ignore malformed optional selectors. */ }
      }
      const width = 44;
      const height = 44;
      const margin = 20;
      const candidates = [
        { position: 'bottom-right' as const, left: window.innerWidth - width - margin, top: window.innerHeight - height - 96 },
        { position: 'bottom-left' as const, left: margin, top: window.innerHeight - height - 96 },
        { position: 'top-right' as const, left: window.innerWidth - width - margin, top: 76 },
        { position: 'top-left' as const, left: margin, top: 76 },
      ];
      let best = candidates[0];
      let bestScore = Number.POSITIVE_INFINITY;
      for (const candidate of candidates) {
        const right = candidate.left + width;
        const bottom = candidate.top + height;
        const overlap = targets.reduce((sum, rect) => sum +
          Math.max(0, Math.min(right, rect.right + 10) - Math.max(candidate.left, rect.left - 10)) *
          Math.max(0, Math.min(bottom, rect.bottom + 10) - Math.max(candidate.top, rect.top - 10)), 0);
        const score = overlap * 100 + (candidate.position === 'bottom-right' ? 0 : 1);
        if (score < bestScore) { best = candidate; bestScore = score; }
      }
      setGuidePosition(best.position);
    };
    frame = window.requestAnimationFrame(placeGuide);
    window.addEventListener('resize', placeGuide);
    window.addEventListener('scroll', placeGuide, true);
    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener('resize', placeGuide);
      window.removeEventListener('scroll', placeGuide, true);
    };
  }, [isVisible, isCompleted, hasLoaded, targetSelectorSignature]);

  const currentSelector = steps[currentStep]?.selector || '';
  const updateTarget = useCallback(() => {
    if (!currentSelector) return;
    const element = findTutorialTarget(currentSelector);
    setTargetRect(element ? element.getBoundingClientRect() : null);
  }, [currentSelector]);

  useEffect(() => {
    if (!isVisible || !steps.length) return;
    let frame = 0;
    let settleTimer: number | undefined;
    frame = window.requestAnimationFrame(() => {
      const element = currentSelector ? findTutorialTarget(currentSelector) : null;
      if (element) scrollTargetIntoView(element);
      updateTarget();
      settleTimer = window.setTimeout(updateTarget, 420);
    });
    window.addEventListener('resize', updateTarget);
    window.addEventListener('scroll', updateTarget, true);
    return () => {
      window.cancelAnimationFrame(frame);
      if (settleTimer) window.clearTimeout(settleTimer);
      window.removeEventListener('resize', updateTarget);
      window.removeEventListener('scroll', updateTarget, true);
    };
  }, [isVisible, currentStep, currentSelector, steps.length, updateTarget]);

  const handleDismiss = async () => {
    if (saving) return;
    setSaving(true); setSaveError('');
    try {
      await persistProgress({ completed: false, dismissed: true, currentStep });
      setIsVisible(false);
    } catch {
      setSaveError('Could not save your tutorial progress. Check your connection and try again.');
    } finally { setSaving(false); }
  };

  const handleNext = async () => {
    if (saving) return;
    setSaving(true); setSaveError('');
    const isLast = currentStep >= steps.length - 1;
    const nextStep = isLast ? currentStep : currentStep + 1;
    const nextCompletedSteps = [...new Set([...completedSteps, currentStep])].sort((a, b) => a - b);
    try {
      await persistProgress({ completed: isLast, dismissed: false, currentStep: nextStep, completedSteps: nextCompletedSteps });
      if (isLast) setIsVisible(false);
      else setCurrentStep(nextStep);
    } catch {
      setSaveError('Progress could not be saved. Please retry before continuing.');
    } finally { setSaving(false); }
  };

  const handlePrevious = async () => {
    if (saving || currentStep <= 0) return;
    setSaving(true); setSaveError('');
    const previousStep = currentStep - 1;
    try {
      await persistProgress({ completed: false, dismissed: false, currentStep: previousStep, completedSteps });
      setCurrentStep(previousStep);
    } catch {
      setSaveError('Progress could not be saved. Please retry before continuing.');
    } finally { setSaving(false); }
  };

  const retryLoadProgress = async () => {
    if (!user || saving) return;
    setSaving(true); setSaveError('');
    try {
      const token = await user.getIdToken();
      const response = await fetch(`/api/account/onboarding/progress?guideId=${encodeURIComponent(tutorialId)}`, { headers: { Authorization: `Bearer ${token}` }, cache: 'no-store' });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || 'Could not load saved guide progress.');
      const progress = result.progress as TutorialProgress | null;
      const completed = Boolean(progress?.completed);
      setCurrentStep(Math.min(Math.max(0, Number(progress?.currentStep) || 0), Math.max(0, steps.length - 1)));
      setCompletedSteps(Array.isArray(progress?.completedSteps) ? progress.completedSteps : []);
      setIsCompleted(completed);
      setIsVisible(!completed && !progress?.dismissed);
      setProgressLoadFailed(false);
    } catch {
      setSaveError('Saved guide progress could not be loaded. Retry before continuing.');
    } finally { setSaving(false); }
  };

  const restart = async () => {
    if (saving) return;
    setSaving(true); setSaveError('');
    try {
      await persistProgress({ completed: false, dismissed: false, currentStep: 0, completedSteps: [] });
      setCurrentStep(0); setCompletedSteps([]); setIsCompleted(false); setIsVisible(true);
    } catch {
      setSaveError('Your guide could not be reopened because progress did not save. Retry.');
    } finally { setSaving(false); }
  };

  if (!mounted || !hasLoaded || !steps.length) return null;

  const overlay = (
    <>
      {!isVisible && !isCompleted && (
        <button
          type="button"
          onClick={() => void restart()}
          style={guidePosition === 'top-left' ? { top: 76, left: 20 } : guidePosition === 'top-right' ? { top: 76, right: 20 } : guidePosition === 'bottom-left' ? { bottom: 'calc(env(safe-area-inset-bottom) + 96px)', left: 20 } : { bottom: 'calc(env(safe-area-inset-bottom) + 96px)', right: 20 }}
          aria-label="Open this page's tutorial"
          className="fixed z-[980] flex h-11 w-11 items-center justify-center rounded-full border border-[#D0D5DD] bg-white text-[#344054] shadow-lg transition hover:bg-[#F9FAFB] hover:shadow-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0055FF] focus-visible:ring-offset-2"
        >
          <Info className="h-5 w-5" aria-hidden="true" />
        </button>
      )}
      {isVisible && (
        <div className="fixed inset-0 z-[1000] pointer-events-none" role="presentation">
          <div className="absolute inset-0 bg-[#101828]/45 backdrop-blur-[2px] pointer-events-auto" onClick={() => void handleDismiss()} />
          {targetRect && (
            <div
              className="pointer-events-none fixed border-2 border-white/70 shadow-[0_0_0_9999px_rgba(0,0,0,0.38)] transition-all duration-300"
              style={{
                top: Math.max(4, targetRect.top - 6),
                left: Math.max(4, targetRect.left - 6),
                width: Math.max(0, Math.min(targetRect.width + 12, window.innerWidth - Math.max(4, targetRect.left - 6) - 4)),
                height: Math.max(0, Math.min(targetRect.height + 12, window.innerHeight - Math.max(4, targetRect.top - 6) - 4)),
              }}
            />
          )}
          <div className="pointer-events-auto fixed bottom-[calc(env(safe-area-inset-bottom)+12px)] left-1/2 w-[min(480px,calc(100vw-24px))] -translate-x-1/2">
            <Card className="max-h-[min(48vh,390px)] overflow-y-auto overscroll-contain rounded-xl border border-[#E5E7EB] bg-white shadow-[0_20px_70px_rgba(15,23,42,0.24)]">
              <div className="sticky top-0 h-1.5 w-full bg-[#F3F4F6]"><div className="h-full bg-[#0055FF] transition-all duration-300" style={{ width: `${((currentStep + 1) / steps.length) * 100}%` }} /></div>
              <div className="space-y-3 p-4 sm:p-5">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-[10px] font-bold uppercase tracking-widest text-[#0055FF]">{copy(locale, 'tutorialModule', { step: currentStep + 1, total: steps.length })}</span>
                  <button type="button" onClick={() => void handleDismiss()} disabled={saving} aria-label="Close tutorial" className="rounded p-1 text-[#6B7280] hover:bg-[#F3F4F6] disabled:opacity-50"><X className="h-4 w-4" /></button>
                </div>
                <h3 className="text-base font-semibold tracking-tight text-[#111827]">{steps[currentStep].title}</h3>
                <p className="text-sm leading-6 text-[#4B5563]">{steps[currentStep].description}</p>
                {!targetRect && <p className="text-[10px] leading-4 text-[#8A4B08]">This control is not currently visible. You can continue the guide and return to it when the relevant panel is open.</p>}
                {saveError && <div role="alert" className="space-y-2 text-xs leading-5 text-[#B42318]"><p>{saveError}</p><button type="button" onClick={() => progressLoadFailed ? void retryLoadProgress() : void handleNext()} disabled={saving} className="underline underline-offset-2 disabled:opacity-50">{progressLoadFailed ? 'Retry loading progress' : 'Retry saving'}</button></div>}
                <div className="flex items-center justify-between gap-3 border-t border-[#F0F0F0] pt-3">
                  <button type="button" onClick={() => void handleDismiss()} disabled={saving} className="min-h-10 text-xs font-semibold text-[#667085] hover:text-[#101828] disabled:opacity-50">Skip guide</button>
                  <div className="flex gap-2">
                  {currentStep > 0 && <button type="button" onClick={() => void handlePrevious()} disabled={saving} className="min-h-10 rounded-lg border border-[#D0D5DD] px-3 py-2 text-xs font-semibold text-[#344054] disabled:opacity-50">Previous</button>}
                  <button type="button" onClick={() => void handleNext()} disabled={saving || Boolean(saveError && user)} className="inline-flex min-h-10 items-center gap-2 bg-[#111827] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#273449] disabled:opacity-50">
                    {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                    {currentStep === steps.length - 1 ? 'Finish guide' : copy(locale, 'tutorialNext')}
                  </button>
                  </div>
                </div>
              </div>
            </Card>
          </div>
        </div>
      )}
    </>
  );

  return createPortal(overlay, document.body);
}
