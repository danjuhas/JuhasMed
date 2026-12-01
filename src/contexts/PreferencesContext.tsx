import { createContext, useCallback, useContext, useState, type ReactNode } from 'react';
import { setAppLanguage } from '../lib/i18n';
import type { SupportedCurrency, SupportedLanguage } from '../types';

interface PreferencesState {
  language: SupportedLanguage;
  currency: SupportedCurrency;
  expiryWarningDays: number;
}

interface PreferencesContextValue extends PreferencesState {
  setLanguage: (lang: SupportedLanguage) => void;
  setCurrency: (currency: SupportedCurrency) => void;
  setExpiryWarningDays: (days: number) => void;
}

const PREFS_KEY = 'juhasmed.preferences';

function loadPreferences(): PreferencesState {
  if (typeof window === 'undefined') {
    return { language: 'pt', currency: 'BRL', expiryWarningDays: 30 };
  }
  try {
    const raw = window.localStorage.getItem(PREFS_KEY);
    if (!raw) return { language: 'pt', currency: 'BRL', expiryWarningDays: 30 };
    const parsed = JSON.parse(raw) as Partial<PreferencesState>;
    const language: SupportedLanguage =
      parsed.language === 'en' || parsed.language === 'es' || parsed.language === 'pt'
        ? parsed.language
        : 'pt';
    const currency: SupportedCurrency =
      parsed.currency === 'BRL' || parsed.currency === 'USD' || parsed.currency === 'EUR'
        ? parsed.currency
        : 'BRL';
    const expiryWarningDays =
      typeof parsed.expiryWarningDays === 'number' && parsed.expiryWarningDays >= 1
        ? Math.min(365, Math.round(parsed.expiryWarningDays))
        : 30;
    return { language, currency, expiryWarningDays };
  } catch {
    return { language: 'pt', currency: 'BRL', expiryWarningDays: 30 };
  }
}

const PreferencesContext = createContext<PreferencesContextValue | null>(null);

export function PreferencesProvider({ children }: { children: ReactNode }) {
  const [prefs, setPrefs] = useState<PreferencesState>(() => {
    const initial = loadPreferences();
    setAppLanguage(initial.language);
    return initial;
  });

  const persist = useCallback((next: PreferencesState) => {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(PREFS_KEY, JSON.stringify(next));
    }
  }, []);

  const setLanguage = useCallback(
    (language: SupportedLanguage) => {
      setAppLanguage(language);
      setPrefs((prev) => {
        const next = { ...prev, language };
        persist(next);
        return next;
      });
    },
    [persist]
  );

  const setCurrency = useCallback(
    (currency: SupportedCurrency) => {
      setPrefs((prev) => {
        const next = { ...prev, currency };
        persist(next);
        return next;
      });
    },
    [persist]
  );

  const setExpiryWarningDays = useCallback(
    (days: number) => {
      const clamped = Math.max(1, Math.min(365, Math.round(days)));
      setPrefs((prev) => {
        const next = { ...prev, expiryWarningDays: clamped };
        persist(next);
        return next;
      });
    },
    [persist]
  );

  return (
    <PreferencesContext.Provider
      value={{
        ...prefs,
        setLanguage,
        setCurrency,
        setExpiryWarningDays,
      }}
    >
      {children}
    </PreferencesContext.Provider>
  );
}

export function usePreferences(): PreferencesContextValue {
  const context = useContext(PreferencesContext);
  if (!context) {
    throw new Error('usePreferences must be used within a PreferencesProvider');
  }
  return context;
}
