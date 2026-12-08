'use client';

import PageTutorial, { TutorialStep } from '@/components/shared/PageTutorial';

type Guidance = { title: string; overview: string; workflow: string; overviewSelector?: string; workflowSelector?: string };

const PAGE_GUIDANCE: Record<string, Guidance> = {
  '/client/calendar': { title: 'Economic calendar', overview: 'Review scheduled economic releases, their importance and event times in the selected time zone.', workflow: 'Use the date and impact filters to focus on relevant events. Announcements can increase volatility, widen spreads and affect execution.', overviewSelector: 'main .grid > div:first-child', workflowSelector: 'main iframe, main [class*="tradingview-widget"], main .flex-grow' },
  '/client/ai': { title: 'Varban Assistant', overview: 'Use the assistant for platform guidance and general market information.', workflow: 'Do not share passwords, verification codes or private account credentials. Use account settings or official support for sensitive actions.', overviewSelector: '#ai-assistant', workflowSelector: '#ai-assistant textarea, #ai-assistant button' },
  '/client/alerts': { title: 'Price alerts', overview: 'Review active alerts, triggered notifications and the instruments you monitor.', workflow: 'Create an alert by selecting an instrument, condition and target price. Check its status and notification channels after saving.', overviewSelector: 'main h2, main h3', workflowSelector: 'main form, main button' },
  '/client/automations': { title: 'Trading automations', overview: 'Review available strategies, their market scope, account mode and current operating status.', workflow: 'Inspect strategy rules, risk limits and execution settings before enabling automation. Monitor running activity and pause it if its behaviour differs from your plan.', overviewSelector: 'main h1, main h2', workflowSelector: 'main button, main form' },
  '/client/bots': { title: 'Trading bots', overview: 'Compare the available bot strategies, their supported markets and their configuration requirements.', workflow: 'Read the strategy specification and risk settings before activation. Confirm account mode, stake and stop conditions; monitor bot activity and disable it when necessary.', overviewSelector: 'main h1, main h2', workflowSelector: 'main button, main form' },
  '/client/derived-history': { title: 'Derived contract history', overview: 'Review completed synthetic-market contracts, their duration, entry and exit ticks, and recorded outcomes.', workflow: 'Filter the contract history and inspect individual results. Tick contracts settle against the authoritative market tick sequence; do not treat an estimated countdown as a final result.', overviewSelector: 'main h1, main h2', workflowSelector: 'main table, main [role="tablist"], main button' },
  '/client/exchange': { title: 'Currency exchange', overview: 'Review the currencies, conversion quote and available exchange details.', workflow: 'Check the quoted rate, fees and final amount before confirming an exchange. Only submit after reviewing the complete transaction summary.', overviewSelector: 'main h2', workflowSelector: 'main form, main button' },
  '/client/history': { title: 'My trades', overview: 'Monitor live/open positions, pending orders and closed trade history. Compare entry time, timeframe, current price and running profit or loss.', workflow: 'Use the status filters to switch between open, pending and closed trades. Close or cash out only from the trade controls and review the confirmation before submitting.' },
  '/client/markets': { title: 'Markets directory', overview: 'Browse available instruments by asset class and review their current market status and reference prices.', workflow: 'Use search and category filters to find an instrument. Open its market view to inspect the live feed, trading availability and product-specific terms.', overviewSelector: 'main input, main [role="tablist"], main h1, main h2', workflowSelector: 'main input, main button, main a[href]' },
  '/client/markets/heatmaps': { title: 'Market heatmaps', overview: 'Compare relative movement across instruments in the selected market group and time range.', workflow: 'Change the time range and grouping to compare market activity. Open an instrument to inspect its chart and current quote before making a trading decision.', overviewSelector: 'main button, main iframe', workflowSelector: 'main iframe, main [class*="tradingview-widget"]' },
  '/client/markets/screener': { title: 'Market screener', overview: 'Filter instruments using the available asset, movement and market criteria.', workflow: 'Adjust the filters to create a focused instrument list, then open a result to verify its quote and trading availability.', overviewSelector: 'main input, main button, main iframe', workflowSelector: 'main iframe, main [class*="tradingview-widget"]' },
  '/client/news': { title: 'Market news', overview: 'Review market headlines and research grouped by topic and market relevance.', workflow: 'Use search and category filters to find relevant coverage. Headlines provide context and are not a trading signal or guarantee of future price movement.' },
  '/client/orders': { title: 'Pending orders', overview: 'Track pending orders, their instruments, direction, order type, trigger level and current status.', workflow: 'Review the order details before cancelling or changing an order. A pending order may fill when its conditions are met.', overviewSelector: 'main h2', workflowSelector: 'main table, main button' },
  '/client/portfolio': { title: 'Portfolio overview', overview: 'Review portfolio value, exposure, allocation and performance information.', workflow: 'Compare open exposure and performance over the selected period. Use the positions and history pages to inspect the underlying trades.' },
  '/client/positions': { title: 'Open positions', overview: 'Monitor active positions, their direction, size, entry price and current unrealised performance.', workflow: 'Review the latest verified quote and position risk before using a close or cash-out action. A stale quote is not a reliable valuation.', overviewSelector: 'main h2', workflowSelector: 'main table, main button' },
  '/client/referral': { title: 'Referral programme', overview: 'Review your referral information, eligible activity and programme status.', workflow: 'Use the referral link and review the programme terms before sharing it. Rewards are subject to the stated eligibility and verification rules.' },
  '/client/vps': { title: 'Trading VPS', overview: 'Compare the available VPS plans, specifications and included services.', workflow: 'Check the plan requirements, recurring charges and provisioning terms before ordering.', overviewSelector: '#plans-heading, main h1', workflowSelector: 'main button, main a[href]' },
  '/client/wallet': { title: 'Wallet and cashier', overview: 'Review your account funding options, withdrawals, balances and transaction records.', workflow: 'Select the relevant cashier action, review payment details and fees, then confirm. Use the transaction history to verify the recorded status.' },
  '/client/watchlist': { title: 'Market watchlist', overview: 'Keep a focused list of instruments you want to monitor.', workflow: 'Search for an instrument and add or remove it from the list. Open a market to review its chart and verified quote.' },
  '/client/account': { title: 'Account settings', overview: 'Manage your profile, verification, security, alerts, display, trading and device preferences.', workflow: 'Open the relevant settings section, make your changes and save. Confirm the saved state before leaving the page.', overviewSelector: 'main [role="tablist"], main h1, main h2', workflowSelector: 'main form, main button' },
};

interface Props {
  pathname: string;
}

function titleFromPath(pathname: string) {
  const last = pathname.split('/').filter(Boolean).pop() || 'workspace';
  return last.replace(/-/g, ' ').replace(/\b\w/g, letter => letter.toUpperCase());
}

export default function WorkspacePageTutorial({ pathname }: Props) {
  // The dashboard and terminals have dedicated, more detailed walkthroughs.
  if (['/client/dashboard', '/client/terminal', '/client/derived-terminal', '/client/history', '/client/portfolio', '/client/watchlist', '/client/news', '/client/referral', '/client/wallet'].includes(pathname)) return null;

  const guidance = PAGE_GUIDANCE[pathname] || (pathname.startsWith('/client/news/')
    ? { title: 'Market article', overview: 'Read the full market article and review its source, publication time and related instruments.', workflow: 'Use the article to understand the market context. Return to the market or news directory to compare other coverage; do not treat editorial commentary as an execution instruction.' }
    : { title: titleFromPath(pathname), overview: 'Use this workspace to review the information and account tools available in this section.', workflow: 'Review the details on screen, use the available filters and controls, and confirm any changes before leaving this page.' });

  const steps: TutorialStep[] = [
    {
      selector: 'header',
      title: 'Workspace navigation and account controls',
      description: 'Use the navigation menu to move between workspace sections. Your account menu contains profile and account controls; the active page is shown in the workspace header.',
    },
    {
      selector: guidance.overviewSelector || 'main [data-workspace-overview], main h1, main h2, main section',
      title: guidance.title,
      description: guidance.overview,
    },
    {
      selector: guidance.workflowSelector || 'main [data-workspace-primary], main button, main a[href], main form, main table',
      title: 'Use the available tools',
      description: guidance.workflow,
    },
  ];

  return <PageTutorial steps={steps} storageKey={`varban_page_tutorial_${pathname.replace(/[^a-z0-9]+/gi, '_')}`} delay={1200} />;
}
