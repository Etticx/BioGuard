import type { Language } from '../i18n/translate';
import { displayDate } from './displayDate';

/** Shows a saved moment in the phone's own time, like "23 Dec 2026, 09:05". */
export function displayTime(value: string, language: Language = 'en'): string {
  const moment = new Date(value);
  if (!Number.isFinite(moment.getTime())) return value;
  const two = (part: number) => String(part).padStart(2, '0');
  return `${displayDate(`${moment.getFullYear()}-${two(moment.getMonth() + 1)}-${two(moment.getDate())}`, language)}, ${two(moment.getHours())}:${two(moment.getMinutes())}`;
}
