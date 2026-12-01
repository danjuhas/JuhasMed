import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import ptCommon from '../locales/pt/common.json';
import enCommon from '../locales/en/common.json';
import esCommon from '../locales/es/common.json';
import type { SupportedLanguage } from '../types';

const STORAGE_KEY = 'juhasmed.language';

function detectInitialLanguage(): SupportedLanguage {
  if (typeof window !== 'undefined') {
    const stored =
      typeof window.localStorage?.getItem === 'function'
        ? window.localStorage.getItem(STORAGE_KEY)
        : null;
    if (stored === 'pt' || stored === 'en' || stored === 'es') {
      return stored;
    }
    const browserLang = window.navigator.language.slice(0, 2).toLowerCase();
    if (browserLang === 'pt' || browserLang === 'en' || browserLang === 'es') {
      return browserLang;
    }
  }
  return 'pt';
}

void i18n.use(initReactI18next).init({
  resources: {
    pt: { common: ptCommon },
    en: { common: enCommon },
    es: { common: esCommon },
  },
  lng: detectInitialLanguage(),
  fallbackLng: 'pt',
  defaultNS: 'common',
  interpolation: {
    escapeValue: false,
  },
});

export function setAppLanguage(lang: SupportedLanguage): void {
  void i18n.changeLanguage(lang);
  if (typeof window !== 'undefined') {
    window.localStorage.setItem(STORAGE_KEY, lang);
    document.documentElement.lang = lang;
  }
}

export default i18n;
