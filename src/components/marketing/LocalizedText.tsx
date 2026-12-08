"use client";

import { useTranslation } from "@/app/lib/i18n-context";
import { marketingCopy } from "@/app/lib/marketing-copy";

export default function LocalizedText({
  copyKey,
  vars
}: {
  copyKey: string;
  vars?: Record<string, string | number>;
}) {
  const { locale } = useTranslation();
  return <>{marketingCopy(locale, copyKey, vars)}</>;
}
