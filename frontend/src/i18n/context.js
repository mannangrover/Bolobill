import { createContext } from 'react';

// Split from the provider so that file exports only a component, which is
// what React Fast Refresh needs to hot-reload it cleanly.
export const I18nContext = createContext(null);

export function localeFor(mode) {
  if (mode === 'hi') return 'hi';
  if (mode === 'en') return 'en';
  return 'hinglish';
}
