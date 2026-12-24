import { useSyncExternalStore } from 'react';
import { Platform } from 'react-native';
import { readLanguage, writeLanguage } from './languageStore';
import { ms } from './ms';
import { createLookup, fill, type Language, type Values } from './translate';

export type { Language } from './translate';
export type Translate = (english: string, values?: Values) => string;

const malay = createLookup(ms);
const translators: Record<Language, Translate> = { en: fill, ms: malay };
const listeners = new Set<() => void>();
const onWeb = Platform.OS === 'web' && typeof window !== 'undefined';
let language: Language = 'en';

function apply(next: Language) {
  language = next;
  if (onWeb) document.documentElement.lang = next;
  listeners.forEach(run => run());
}

export const getLanguage = () => language;
export function setLanguage(next: Language) {
  apply(next);
  // The choice still works for this visit when the device cannot save it.
  void writeLanguage(next).catch(() => {});
}
/** Reads the saved choice before the first screen shows. English stays the default. */
export async function restoreLanguage() {
  try { if (await readLanguage() === 'ms') apply('ms'); } catch { /* Keep English. */ }
}
const subscribe = (run: () => void) => { listeners.add(run); return () => { listeners.delete(run); }; };
export const useLanguage = () => useSyncExternalStore(subscribe, getLanguage, () => 'en' as Language);
/** Translate at the moment of display. State, saved data and requests keep the English text. */
export const useTranslate = (): Translate => translators[useLanguage()];

// The management page and the demo guide use the same name for this on the web.
if (onWeb) Object.assign(window, { BioGuardLanguage: { get language() { return language; }, t: (english: string, values?: Values) => translators[language](english, values), setLanguage } });
