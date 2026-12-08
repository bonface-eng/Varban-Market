"use client";

import { useTranslation } from "@/app/lib/i18n-context";

export default function LocalizedDate({ value }: { value: string }) {
  const { locale } = useTranslation();
  const date = new Date(/^\d{4}-\d{2}-\d{2}$/.test(value) ? `${value}T12:00:00` : value);
  if (Number.isNaN(date.getTime())) return <>{value}</>;
  return <>{new Intl.DateTimeFormat(locale, { year: "numeric", month: "long", day: "numeric" }).format(date)}</>;
}
