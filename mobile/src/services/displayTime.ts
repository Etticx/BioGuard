import { displayDate } from './displayDate';

/** Shows a saved moment in the phone's own time, like "23 Dec 2026, 09:05". */
export function displayTime(value: string): string {
  const moment = new Date(value);
  if (!Number.isFinite(moment.getTime())) return value;
  const two = (part: number) => String(part).padStart(2, '0');
  return `${displayDate(`${moment.getFullYear()}-${two(moment.getMonth() + 1)}-${two(moment.getDate())}`)}, ${two(moment.getHours())}:${two(moment.getMinutes())}`;
}
