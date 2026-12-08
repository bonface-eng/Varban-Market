'use client';

/**
 * @fileOverview High-Performance Localization Context Provider for Varban Workspace.
 * Hardened deep-null guards to prevent runtime crashes during key lookup.
 */

import React, { createContext, useContext, useState, useEffect } from 'react';
import { LocaleCode, DICTIONARY } from './i18n-dictionary';
import { WORKSPACE_TRANSLATIONS } from './workspace-translations';

interface i18nContextType {
  locale: LocaleCode;
  setLocale: (code: LocaleCode) => void;
  t: (path: string) => string;
  formatNumber: (value: number, options?: Intl.NumberFormatOptions) => string;
  formatDate: (date: Date) => string;
}

const i18nContext = createContext<i18nContextType | null>(null);
const reportedMissingTranslations = new Set<string>();

function reportMissingTranslation(locale: string, key: string) {
  if (process.env.NODE_ENV === 'production') return;
  const identifier = `${locale}:${key}`;
  if (reportedMissingTranslations.has(identifier)) return;
  reportedMissingTranslations.add(identifier);
  console.warn(`[i18n] Missing ${locale} translation for "${key}"; English fallback is being shown.`);
}

export function I18nProvider({ children }: { children: React.ReactNode }) {
  const [locale, setLocaleState] = useState<LocaleCode>('en');

  useEffect(() => {
    const saved = localStorage.getItem('varban_workspace_locale') as LocaleCode;
    if (saved && DICTIONARY[saved]) {
      setLocaleState(saved);
    } else if (typeof navigator !== 'undefined') {
      const browserLang = navigator.language.slice(0, 2);
      if (browserLang === 'fr' || browserLang === 'es' || browserLang === 'pt') {
        setLocaleState(browserLang as LocaleCode);
      } else if (navigator.language.startsWith('zh')) {
        setLocaleState('zh-CN');
      }
    }
  }, []);

  useEffect(() => {
    if (typeof document !== 'undefined') document.documentElement.lang = locale;
  }, [locale]);

  const setLocale = (code: LocaleCode) => {
    if (DICTIONARY[code]) {
      setLocaleState(code);
      localStorage.setItem('varban_workspace_locale', code);
      if (typeof document !== 'undefined') {
        document.documentElement.lang = code;
      }
    }
  };

  const t = (path: string): string => {
    if (!path) return '';

    // Accept legacy uppercase keys emitted by older workspace components.
    const trimmedPath = path.trim();
    const canonicalPath = trimmedPath.replace(/^workspace\\./i, 'workspace.');
    const lookupPath = trimmedPath === trimmedPath.toUpperCase()
      ? canonicalPath.toLowerCase()
      : canonicalPath;

    if (lookupPath.startsWith('workspace.')) {
      const suffix = lookupPath.slice('workspace.'.length);
      const leaf = suffix.split('.').pop() || suffix;
      const aliases: Record<string, string> = {
        'menu.demo': 'practiceMode',
        'menu.live': 'realEnvironment',
        'menu.balance': 'balance',
        'menu.accountcontext': 'accountContext',
        'menu.authority': 'authority',
        'menu.rootauthority': 'rootAuthority',
        'sections.overview': 'overview',
        'sections.trade': 'trade',
        'sections.analysis': 'analysis',
        'sections.account': 'account',
        'sections.administration': 'administration',
        'market.search': 'searchInstruments',
        'market.settlementactive': 'settlementActive',
        'client.wallet': 'wallet',
        'client.calendar': 'calendar',
        'client.exchange': 'exchange',
        'client.terminal': 'terminal',
        'client.derived': 'derived',
        'client.vps': 'vps',
        'client.positions': 'positions',
        'client.orders': 'orders',
        'client.markets': 'markets',
        'client.heatmaps': 'heatmaps',
        'client.screener': 'screener',
        'client.accounthub': 'accountHub',
        'client.referral': 'referral',
        'admin.oversightnode': 'oversightNode',
        'admindescriptions.oversightnode': 'oversightDesc',
        'admin.aicommand': 'aiCommand',
        'admindescriptions.aicommand': 'aiCommand',
        'admin.userdirectory': 'userDirectory',
        'admindescriptions.userdirectory': 'userDirectory',
        'admin.kycapprovals': 'kycApprovals',
        'admindescriptions.kycapprovals': 'kycApprovals',
        'admin.intelligencedesk': 'intelligenceDesk',
        'admindescriptions.intelligencedesk': 'intelligenceDesk',
        'admin.depositqueue': 'depositQueue',
        'admindescriptions.depositqueue': 'depositQueue',
        'admin.withdrawalqueue': 'withdrawalQueue',
        'admindescriptions.withdrawalqueue': 'withdrawalQueue',
        'admin.storagenode': 'storageNode',
        'admindescriptions.storagenode': 'storageNode',
        'admin.auditlogs': 'auditLogs',
        'admindescriptions.auditlogs': 'auditLogs',
        'admin.supportinbox': 'supportInbox',
        'admindescriptions.supportinbox': 'supportInbox',
        'admin.platformledger': 'platformLedger',
        'admindescriptions.platformledger': 'platformLedger',
        'admin.marketswitches': 'marketSwitches',
        'admindescriptions.marketswitches': 'marketSwitches',
        'admin.certificates': 'certificates',
        'admindescriptions.certificates': 'certificates',
        'admin.platformsettings': 'platformSettings',
        'admindescriptions.platformsettings': 'platformSettings'
      };
      const candidates = [aliases[suffix], suffix, leaf];
      for (const candidate of candidates) {
        if (!candidate) continue;
        const localized = WORKSPACE_TRANSLATIONS[locale]?.[candidate];
        const exact = localized || WORKSPACE_TRANSLATIONS.en[candidate];
        if (!localized && exact) reportMissingTranslation(locale, `workspace.${candidate}`);
        if (exact) return exact;
        const insensitiveKey = Object.keys(WORKSPACE_TRANSLATIONS.en).find(key => key.toLowerCase() === candidate.toLowerCase());
        if (insensitiveKey) {
          const localized = WORKSPACE_TRANSLATIONS[locale]?.[insensitiveKey];
          const translated = localized || WORKSPACE_TRANSLATIONS.en[insensitiveKey];
          if (!localized && translated) reportMissingTranslation(locale, `workspace.${insensitiveKey}`);
          if (translated) return translated;
        }
      }
      // Never expose internal translation tokens when a workspace label is missing.
      return leaf.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/([a-z])Desc$/i, '').replace(/([a-z])([A-Z])/g, '$1 $2');
    }

    const keys = lookupPath.split('.');
    const resolve = (dictionary: any): unknown => {
      let current = dictionary;
      for (const key of keys) {
        if (!current || typeof current !== 'object') return undefined;
        const actualKey = Object.keys(current).find(item => item.toLowerCase() === key.toLowerCase());
        if (!actualKey || current[actualKey] === undefined || current[actualKey] === null) return undefined;
        current = current[actualKey];
      }
      return current;
    };

    const active = resolve(DICTIONARY[locale]);
    if (typeof active === 'string') return active;
    const fallback = resolve(DICTIONARY.en);
    if (typeof fallback === 'string') {
      reportMissingTranslation(locale, lookupPath);
      return fallback;
    }

    // Return a readable fallback instead of leaking a dotted translation key.
    const leaf = lookupPath.split('.').pop() || lookupPath;
    return leaf.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/[_-]/g, ' ');
  };

  const formatNumber = (value: number, options?: Intl.NumberFormatOptions) => {
    if (value === null || value === undefined || isNaN(value)) return '0';
    const formatLocale = locale === 'zh-CN' ? 'zh-CN' : locale;
    try {
      return new Intl.NumberFormat(formatLocale, options).format(value);
    } catch (e) {
      return value.toString();
    }
  };

  const formatDate = (date: Date) => {
    if (!date || isNaN(date.getTime())) return '--/--/--';
    const formatLocale = locale === 'zh-CN' ? 'zh-CN' : locale;
    try {
      return new Intl.DateTimeFormat(formatLocale, {
        dateStyle: 'short',
        timeStyle: 'medium'
      }).format(date);
    } catch (e) {
      return date.toLocaleDateString();
    }
  };

  return (
    <i18nContext.Provider value={{ locale, setLocale, t, formatNumber, formatDate }}>
      {children}
    </i18nContext.Provider>
  );
}

export function useTranslation() {
  const context = useContext(i18nContext);
  if (!context) {
    throw new Error('useTranslation must be loaded within an I18nProvider structure.');
  }
  return context;
}