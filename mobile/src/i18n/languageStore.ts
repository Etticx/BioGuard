import AsyncStorage from '@react-native-async-storage/async-storage';
import type { Language } from './translate';
export const LANGUAGE_KEY = 'bioguard-language';
export const readLanguage = async (): Promise<string | null> => AsyncStorage.getItem(LANGUAGE_KEY);
export const writeLanguage = async (language: Language) => AsyncStorage.setItem(LANGUAGE_KEY, language);
