import { useCallback, useEffect, useMemo, useState } from 'react';
import { HTML_LANG, REACH_FIGURE, strings } from './strings';
import { I18nContext, localeFor } from './context';

// One language choice for the whole product.
//
// The user picks a reply language; the interface follows it. Having the app
// answer in Hindi while every button stays in English would be a strange
// thing to ship — and for a user who cannot read English, a useless one.
//
//   mode 'auto'  →  interface in romanised Hinglish, replies follow speech
//   mode 'hi'    →  interface and replies in Devanagari
//   mode 'en'    →  interface and replies in English
//
// The choice is remembered on the device, because our users should not have
// to set it twice.

const STORAGE_KEY = 'bolobill.lang';

function readStoredMode() {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    return stored === 'hi' || stored === 'en' || stored === 'auto' ? stored : 'auto';
  } catch {
    // Private browsing can throw on localStorage; the default is fine.
    return 'auto';
  }
}

export function LanguageProvider({ children }) {
  const [mode, setModeState] = useState(readStoredMode);
  const locale = localeFor(mode);

  const setMode = useCallback((next) => {
    setModeState(next);
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // Not being able to remember the choice is not worth failing over.
    }
  }, []);

  // Screen readers pick pronunciation from this, so it has to track the
  // language actually on screen rather than staying at whatever index.html
  // shipped with.
  useEffect(() => {
    document.documentElement.lang = HTML_LANG[locale] || 'en';
  }, [locale]);

  const value = useMemo(() => {
    const table = strings[locale] || strings.hinglish;

    // t('key') for plain strings, t('key', arg) for the ones that take a
    // name or a number. Missing keys return the key itself, which shows up
    // loudly in review rather than rendering an empty element.
    const t = (key, ...args) => {
      const entry = table[key];
      if (entry === undefined) return key;
      return typeof entry === 'function' ? entry(...args) : entry;
    };

    return { mode, setMode, locale, t, reachFigure: REACH_FIGURE[locale] };
  }, [locale, mode, setMode]);

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}
