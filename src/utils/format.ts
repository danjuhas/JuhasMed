import type { SupportedCurrency, SupportedLanguage } from '../types';

const LOCALE_MAP: Record<SupportedLanguage, string> = {
  pt: 'pt-BR',
  en: 'en-US',
  es: 'es-ES',
};

export function formatCurrency(
  value: number,
  language: SupportedLanguage = 'pt',
  currency: SupportedCurrency = 'BRL'
): string {
  const locale = LOCALE_MAP[language] ?? 'pt-BR';
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
}

export function formatQuantity(value: number, language: SupportedLanguage = 'pt'): string {
  const locale = LOCALE_MAP[language] ?? 'pt-BR';
  return new Intl.NumberFormat(locale, {
    maximumFractionDigits: 2,
  }).format(value);
}

export function formatShortDate(dateInput: string, language: SupportedLanguage = 'pt'): string {
  const locale = LOCALE_MAP[language] ?? 'pt-BR';
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateInput.trim());
  const date = match
    ? new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]))
    : new Date(dateInput);

  if (Number.isNaN(date.getTime())) {
    return dateInput;
  }

  return new Intl.DateTimeFormat(locale, {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

export function formatMonthYear(
  year: number,
  monthIndex: number,
  language: SupportedLanguage = 'pt'
): string {
  const locale = LOCALE_MAP[language] ?? 'pt-BR';
  const date = new Date(year, monthIndex, 1);
  return new Intl.DateTimeFormat(locale, {
    month: 'long',
    year: 'numeric',
  }).format(date);
}

export function formatFullTodayDate(
  language: SupportedLanguage = 'pt',
  date: Date = new Date()
): string {
  const locale = LOCALE_MAP[language] ?? 'pt-BR';
  const formatted = new Intl.DateTimeFormat(locale, {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  }).format(date);
  return formatted.charAt(0).toUpperCase() + formatted.slice(1);
}
