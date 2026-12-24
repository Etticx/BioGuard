import type { Language } from '../i18n/translate';

const names: Record<Language, string[]> = {
  en: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
  ms: ['Jan', 'Feb', 'Mac', 'Apr', 'Mei', 'Jun', 'Jul', 'Ogo', 'Sep', 'Okt', 'Nov', 'Dis'],
};

/** Shows a stored YYYY-MM-DD date as "23 Dec 2026". Anything else is returned unchanged. */
export function displayDate(value?: string | null, language: Language = 'en'): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value ?? '');
  const month = match && names[language][Number(match[2]) - 1];
  return match && month ? `${Number(match[3])} ${month} ${match[1]}` : value ?? '';
}
