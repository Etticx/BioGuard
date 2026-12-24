import type { FieldReport, Notice, WorkItem } from './reportContract';

/** Follow-up visits appear on the Jobs screen this many days before their date. */
export const reminderDays = 3;

export type RemovalMessage = { report: FieldReport; noticeIds: string[] };

export const isRemovalNotice = (notice: Notice) => !!notice.event_key?.startsWith('removed_') && !!notice.report_id;

/** Removals the reporter has not opened or closed yet, newest first. One message for each report. */
export function removalMessages(notices: Notice[], reports: FieldReport[]): RemovalMessage[] {
  const waiting = new Map<string, string[]>();
  for (const notice of notices) if (isRemovalNotice(notice) && !notice.read_at) waiting.set(notice.report_id!, [...(waiting.get(notice.report_id!) ?? []), notice.id]);
  return [...waiting].flatMap(([id, noticeIds]) => {
    const report = reports.find(item => item.id === id);
    return report?.removal?.removed_on ? [{ report, noticeIds }] : [];
  });
}

const dayNumber = (day: string) => Date.parse(`${day}T00:00:00Z`) / 86_400_000;
const closed = new Set(['completed', 'closed', 'cancelled', 'duplicate']);
const settled = new Set(['verified', 'cancelled', 'awaiting_verification']);

export type VisitReminder = { report: FieldReport; work: WorkItem; days: number };

/** This team's follow-up visits that are due soon, due today or overdue, earliest first. `days` is negative when overdue. */
export function visitReminders(reports: FieldReport[], teamId: string | null | undefined, today: string): VisitReminder[] {
  return reports.filter(report => !closed.has(report.status)).flatMap(report => report.work_items.flatMap(work => {
    if (work.team_id !== teamId || !work.followup_of || !work.due_on || settled.has(work.status)) return [];
    const days = dayNumber(work.due_on) - dayNumber(today);
    return days <= reminderDays ? [{ report, work, days }] : [];
  })).sort((a, b) => a.days - b.days);
}

/** English text with its number kept apart, so that it can be translated. */
export function reminderText(days: number): { text: string; values?: { count: number } } {
  if (days === 0) return { text: 'Follow-up visit today' };
  if (days === 1) return { text: 'Follow-up visit tomorrow' };
  if (days === -1) return { text: 'Follow-up visit overdue by 1 day' };
  return days > 0 ? { text: 'Follow-up visit in {count} days', values: { count: days } } : { text: 'Follow-up visit overdue by {count} days', values: { count: -days } };
}
