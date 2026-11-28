import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import en from './en.json';
import hi from './hi.json';
import mr from './mr.json';

export type Language = 'en' | 'hi' | 'mr';

export const SPEECH_LANG_MAP: Record<Language, string> = {
  en: 'en-IN',
  hi: 'hi-IN',
  mr: 'mr-IN',
};

const STORAGE_KEY = 'munim.lang';

const DICTIONARIES: Record<Language, Record<string, string>> = {
  en,
  hi,
  mr,
};

function getInitialLanguage(): Language {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === 'en' || saved === 'hi' || saved === 'mr') {
      return saved;
    }
  } catch {
    // Ignore storage access failures
  }
  return 'en';
}

export type TranslateFn = (
  key: string,
  params?: Record<string, string | number>,
) => string;

interface I18nContextValue {
  lang: Language;
  setLang: (lang: Language) => void;
  t: TranslateFn;
}

const I18nContext = createContext<I18nContextValue | null>(null);

export function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Language>(getInitialLanguage);

  useEffect(() => {
    document.documentElement.lang = lang;
    try {
      localStorage.setItem(STORAGE_KEY, lang);
    } catch {
      // Ignore storage access failures
    }
  }, [lang]);

  const setLang = useCallback((next: Language) => {
    setLangState(next);
  }, []);

  const t: TranslateFn = useCallback(
    (key, params) => {
      const template = DICTIONARIES[lang][key] ?? DICTIONARIES.en[key] ?? key;
      if (!params) {
        return template;
      }
      return template.replace(/\{(\w+)\}/g, (_, token: string) =>
        Object.prototype.hasOwnProperty.call(params, token)
          ? String(params[token])
          : `{${token}}`,
      );
    },
    [lang],
  );

  const value = useMemo(
    () => ({ lang, setLang, t }),
    [lang, setLang, t],
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useT(): I18nContextValue {
  const ctx = useContext(I18nContext);
  if (!ctx) {
    throw new Error('useT must be used within an I18nProvider');
  }
  return ctx;
}
