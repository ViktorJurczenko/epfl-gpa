import { createContext, useContext, useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { en } from './en';
import { fr } from './fr';

// Lightweight in-house i18n: no external library, just a flat key -> string
// dictionary per language plus a React context so any component can call
// useTranslation() without prop-drilling. Scope is deliberately limited to
// UI chrome (labels, buttons, messages) -- EPFL data itself (bachelor names,
// course names, bloc/requirement names) is left untranslated, since those
// are catalog data/proper nouns sourced from EPFL's own study plans, not
// application text.
export type Language = 'en' | 'fr';

const translations = { en, fr };

export type TranslationKey = keyof typeof en;

interface LanguageContextValue {
  language: Language;
  setLanguage: (language: Language) => void;
  t: (key: TranslationKey, vars?: Record<string, string | number>) => string;
}

const LanguageContext = createContext<LanguageContextValue | null>(null);

// Wraps the whole app (see App.tsx) so every component can call
// useTranslation() below without prop-drilling language state through
// Calculator/BlocPanel/SummaryBar/etc. Persists the choice the same way
// App.tsx's theme state does.
export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, setLanguage] = useState<Language>(() =>
    localStorage.getItem('language') === 'fr' ? 'fr' : 'en',
  );

  useEffect(() => {
    localStorage.setItem('language', language);
    document.documentElement.lang = language;
  }, [language]);

  const t: LanguageContextValue['t'] = (key, vars) => {
    let str: string = translations[language][key] ?? translations.en[key] ?? key;
    if (vars) {
      for (const [name, value] of Object.entries(vars)) {
        str = str.replace(`{${name}}`, String(value));
      }
    }
    return str;
  };

  return (
    <LanguageContext.Provider value={{ language, setLanguage, t }}>
      {children}
    </LanguageContext.Provider>
  );
}

// This file exports both the LanguageProvider component and this hook,
// which react-refresh's "only export components" rule flags as unsafe for
// fast refresh -- harmless here since the hook is a thin, stable wrapper
// around the context, not something that itself needs hot-reloading.
// eslint-disable-next-line react-refresh/only-export-components
export function useTranslation(): LanguageContextValue {
  const ctx = useContext(LanguageContext);
  if (!ctx) {
    throw new Error('useTranslation must be used within a LanguageProvider');
  }
  return ctx;
}
