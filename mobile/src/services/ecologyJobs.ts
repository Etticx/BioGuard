import { reportStatuses, type FieldReport } from './reportContract';
import { currentWork } from './workVisit';

export type EcologyJobGroup = 'active' | 'review' | 'past' | 'upcoming';
const ended = new Set(['verified', 'cancelled']);
const closed = new Set(['completed', 'closed', 'cancelled', 'duplicate']);

export function ecologyJobGroup(report: FieldReport, teamId?: string | null): EcologyJobGroup {
  if (closed.has(report.status)) return 'past';
  const jobs = report.work_items.filter(job => job.team_id === teamId);
  const unfinished = jobs.filter(job => !ended.has(job.status));
  if (unfinished.some(job => job.followup_of && job.status !== 'awaiting_verification')) return 'upcoming';
  if (unfinished.some(job => job.status !== 'awaiting_verification')) return 'active';
  if (unfinished.length) return 'review';
  if (jobs.length) return 'past';
  return report.status === 'awaiting_verification' ? 'review' : 'active';
}

export function ecologyJobLabel(report: FieldReport, teamId?: string | null): string {
  if (report.status === 'completed' || report.status === 'closed') return 'Completed';
  if (report.status === 'cancelled' || report.status === 'duplicate') return reportStatuses[report.status];
  const group = ecologyJobGroup(report, teamId);
  if (group === 'review') return 'Waiting for review';
  if (group === 'past') return report.work_items.filter(job => job.team_id === teamId).every(job => job.status === 'verified') ? 'Previous work approved' : 'Previous assignment';
  const job = currentWork(report, teamId);
  if (group === 'upcoming' && !['blocked', 'correction_requested'].includes(job?.status ?? '')) return 'Follow-up inspection';
  return ({ assigned: 'New job', accepted: 'Accepted', in_progress: 'In progress', blocked: 'Problem reported', correction_requested: 'Changes requested' } as Record<string, string>)[job?.status ?? ''] ?? reportStatuses[report.status];
}

/** Colour of the status label: warning needs attention, neutral is waiting or finished. */
export function statusTone(label: string): 'green' | 'warning' | 'neutral' {
  if (['New job', 'Waiting for review', 'More info needed', 'Problem reported', 'Changes requested'].includes(label)) return 'warning';
  return ['Accepted', 'In progress', 'Work in progress', 'Assigned to Ecology', 'Work being checked', 'Completed', 'Previous work approved'].includes(label) ? 'green' : 'neutral';
}
