import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { Alert, I18nManager, Platform, View, ViewProps } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { en, he, StringKey } from './strings';

export type Lang = 'en' | 'he';
export type { StringKey };

const LANG_KEY = 'coveredai.lang.v1';
const TABLES: Record<Lang, Record<StringKey, string>> = { en, he };

// The current language also lives at module level so plain helpers
// (formatDate, statusLabel, the mock AI) can read it outside React.
let current: Lang = 'en';

export const getLang = (): Lang => current;
export const isRTL = (): boolean => current === 'he';

/** Translate a key, filling {placeholders} from params. */
export function t(key: StringKey, params?: Record<string, string | number>): string {
  let text = TABLES[current][key] ?? en[key] ?? key;
  if (params) {
    for (const [k, v] of Object.entries(params)) text = text.split(`{${k}}`).join(String(v));
  }
  return text;
}

function deviceLang(): Lang {
  try {
    const locale = Intl.DateTimeFormat().resolvedOptions().locale ?? '';
    return locale.toLowerCase().startsWith('he') || locale.toLowerCase().startsWith('iw') ? 'he' : 'en';
  } catch {
    return 'en';
  }
}

/** Applies the reading direction. Returns true when a native restart is needed. */
function applyDirection(lang: Lang): boolean {
  const rtl = lang === 'he';
  if (Platform.OS === 'web') {
    if (typeof document !== 'undefined') {
      document.documentElement.dir = rtl ? 'rtl' : 'ltr';
      document.documentElement.lang = lang;
    }
    return false;
  }
  I18nManager.allowRTL(true);
  if (I18nManager.isRTL !== rtl) {
    I18nManager.forceRTL(rtl);
    return true; // Native layout direction changes after the app restarts.
  }
  return false;
}

type LangState = { lang: Lang; setLang: (lang: Lang) => void; toggle: () => void };
const Ctx = createContext<LangState | null>(null);

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<Lang | null>(null);

  useEffect(() => {
    AsyncStorage.getItem(LANG_KEY)
      .then((saved) => (saved === 'he' || saved === 'en' ? saved : deviceLang()))
      .catch(() => deviceLang())
      .then((initial) => {
        current = initial;
        applyDirection(initial);
        setLangState(initial);
      });
  }, []);

  const setLang = useCallback((next: Lang) => {
    current = next;
    const needsRestart = applyDirection(next);
    setLangState(next);
    AsyncStorage.setItem(LANG_KEY, next).catch(() => {});
    if (needsRestart) Alert.alert(t('lang.restartTitle'), t('lang.restartBody'));
  }, []);

  const toggle = useCallback(() => setLang(current === 'he' ? 'en' : 'he'), [setLang]);
  const value = useMemo(() => ({ lang: lang ?? 'en', setLang, toggle }), [lang, setLang, toggle]);

  if (!lang) return null;
  // Every screen calls useLang(), so it re-renders in the new language and keeps its state
  // (typed text, an open chat). A new screen that shows text must call it too.
  // On the web, react-native-web reads the direction from a `dir` on an ancestor View,
  // which also flips logical styles such as marginInlineEnd. Native uses I18nManager.
  const dirProps = (Platform.OS === 'web' ? { dir: lang === 'he' ? 'rtl' : 'ltr' } : {}) as ViewProps;
  return (
    <Ctx.Provider value={value}>
      <View style={{ flex: 1 }} {...dirProps}>
        {children}
      </View>
    </Ctx.Provider>
  );
}

export function useLang(): LangState {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useLang must be used inside LanguageProvider');
  return ctx;
}

/** Back/forward chevrons point the other way in right-to-left layouts. */
export const backIcon = () => (isRTL() ? 'chevron-forward' : 'chevron-back') as 'chevron-forward' | 'chevron-back';
export const forwardIcon = () => (isRTL() ? 'chevron-back' : 'chevron-forward') as 'chevron-forward' | 'chevron-back';
