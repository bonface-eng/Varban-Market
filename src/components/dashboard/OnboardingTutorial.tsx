'use client';

import PageTutorial, { TutorialStep } from '@/components/shared/PageTutorial';
import { useTranslation } from '@/app/lib/i18n-context';
import { clientCopy as copy } from '@/app/lib/client-copy';

export default function OnboardingTutorial() {
  const { locale } = useTranslation();
  const steps: TutorialStep[] = [
    { selector: '#tour-metrics', title: copy(locale, 'wealthSnapshot'), description: copy(locale, 'wealthSnapshotDesc') },
    { selector: '#tour-trades', title: copy(locale, 'activityFeed'), description: copy(locale, 'activityFeedDesc') },
    { selector: '#tour-watchlist', title: copy(locale, 'favoriteMarkets'), description: copy(locale, 'favoriteMarketsDesc') },
    { selector: '#tour-market-news', title: 'Market news and research', description: 'Review the latest market headlines and research. Use this feed for context and verify market prices in the trading terminal before placing an order.' },
    { selector: '#tour-platform-integrity', title: 'Platform status and safeguards', description: 'Review the platform status information and account safeguards. A normal platform status does not guarantee a particular market feed or trade execution is available.' },
  ];

  return <PageTutorial steps={steps} storageKey="varban_onboarding_complete" delay={2000} />;
}
