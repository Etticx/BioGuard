import type { Language, Translate } from '../i18n';
import { displayDate } from './displayDate';
import { plantName as nameIn } from './plantNames';
import type { Completion, FieldReport, WorkItem } from './reportContract';

const ended = new Set(['verified', 'cancelled']);

/** Today in Malaysia, as YYYY-MM-DD. */
export function malaysiaDay(at: number = Date.now()): string {
  return new Date(at + 8 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

/** Malaysia date of a stored timestamp, in plain words. */
export function eventDay(timestamp?: string): string {
  const at = Date.parse(timestamp ?? '');
  return Number.isFinite(at) ? displayDate(malaysiaDay(at)) : '';
}

/** The job this team should look at first. A finished job is used only when nothing is open. */
export function currentWork(report: FieldReport, teamId?: string | null): WorkItem | null {
  const jobs = report.work_items.filter(job => job.team_id === teamId);
  const open = jobs.filter(job => !ended.has(job.status));
  const waiting = open.filter(job => job.status !== 'awaiting_verification');
  return waiting.find(job => job.followup_of) ?? waiting[0] ?? open[0] ?? jobs.at(-1) ?? null;
}

export type DueLine = { text: string; state: 'normal' | 'overdue' | 'locked' };
export function dueLine(work: Pick<WorkItem, 'due_on' | 'overdue' | 'status' | 'followup_of'>, day: string): DueLine {
  if (!work.due_on) return { text: 'No visit date yet', state: 'normal' };
  const date = displayDate(work.due_on);
  if (ended.has(work.status) || work.status === 'awaiting_verification') return { text: `Due ${date}`, state: 'normal' };
  if (work.overdue || work.due_on < day) return { text: `Overdue, was due ${date}`, state: 'overdue' };
  if (work.due_on === day) return { text: `Due today, ${date}`, state: 'normal' };
  return work.followup_of ? { text: `Opens on ${date}`, state: 'locked' } : { text: `Due ${date}`, state: 'normal' };
}

export type PlantName = { name: string; scientific: string; confirmed: boolean };
/** The species approved by Management wins over the AI suggestion. */
export function plantName(report: FieldReport, approved?: string | null): PlantName {
  const suggested = report.prediction?.predicted_species ?? '', common = report.prediction?.common_name ?? '';
  if (approved?.trim()) {
    const known = !!common && approved.trim().toLowerCase() === suggested.toLowerCase();
    return { name: known ? common : approved, scientific: known ? approved : '', confirmed: true };
  }
  return { name: common || suggested || 'Plant to be reviewed', scientific: common ? suggested : '', confirmed: false };
}

/** The plant's name in the chosen language. A name that Management typed stays as typed. */
export function shownPlant(report: FieldReport, approved: string | null | undefined, language: Language, t: Translate): PlantName {
  const plant = plantName(report, approved), prediction = report.prediction;
  // An approved name is the AI's own only when it matched the scientific name.
  if (plant.confirmed && !plant.scientific) return plant;
  if (prediction && plant.name === prediction.common_name) return { ...plant, name: nameIn(prediction, language) };
  return prediction ? plant : { ...plant, name: t(plant.name) };
}

/** The first photo of the sighting itself, never a photo of the work. */
export function firstReportPhoto(report: FieldReport): string | null {
  return report.photos.find(photo => !photo.work_id)?.url ?? null;
}

/** The inspection result is sent before the restoration evidence. */
export function needsInspection(work: WorkItem): boolean {
  return !!work.inspection && !work.followup_of && !(work.inspections ?? []).length;
}

/** Steps for the strip at the top of a job. `current` equals the length when all steps are done. */
export function jobFlow(work: WorkItem): { steps: string[]; current: number } {
  const main: Record<string, string[]> = { restoration: ['Restore'], removal: ['Remove'], replanting: ['Replant'], inspection: [] };
  const tasks = main[work.work_type];
  if (!tasks || work.followup_of || work.legacy || work.requires_reassignment || work.status === 'cancelled') return { steps: [], current: 0 };
  const steps = ['Accept', ...(work.inspection || work.work_type === 'inspection' ? ['Inspect'] : []), ...tasks, 'Review'];
  const current = work.status === 'assigned' ? 0 : work.status === 'verified' ? steps.length
    : work.status === 'awaiting_verification' ? steps.length - 1 : needsInspection(work) ? 1 : steps.length - 2;
  return { steps, current };
}

export function taskSteps(work: WorkItem): string[] {
  if (work.followup_of) return ['Visit the restored site on the scheduled date.', 'Look for regrowth and check the new plants.', 'Take a photo of the site.', 'Send your findings to Management.'];
  const inspect = work.inspection?.location.block_ids.length ? ['Inspect the marked block.'] : work.inspection ? ['Inspect the area around the plant.'] : [];
  const send = 'Send photos to Management.';
  switch (work.work_type) {
    case 'restoration': return [...inspect, 'Remove the approved plant.', 'Plant the approved replacement.', send];
    case 'removal': return [...inspect, 'Remove the approved plant.', send];
    case 'replanting': return [...inspect, 'Plant the approved replacement.', send];
    case 'inspection': return [...(inspect.length ? inspect : ['Inspect the area around the plant.']), 'Record the species and the next step you recommend.', send];
    default: return [];
  }
}

export type VisitAnswers = {
  stage: Completion['stage']; restoration: boolean; followup: boolean; inspection: boolean; needsReview?: boolean; inspectionPending?: boolean;
  removalPhoto?: string; plantingPhoto?: string; visitPhoto?: string; notes: string; pendingReason: string; confirmed: boolean; quantity: string;
  regrowth?: Completion['regrowth']; condition?: Completion['replacement_condition']; other?: Completion['other_invasive']; pinned: boolean;
  species: string; recommendation: NonNullable<Completion['recommended_action']>; removalPlan: string; replacementPlan: string;
};
/** What is still missing, in screen order. `required` keeps Send disabled. `check` is refused later by the server. */
export function missingEvidence(visit: VisitAnswers): { required: string[]; check: string[] } {
  const required: string[] = [], check: string[] = [];
  const need = (when: boolean, text: string) => { if (when) required.push(text); };
  const removes = ['removal', 'both'].includes(visit.stage), plants = ['replanting', 'both'].includes(visit.stage);
  need(!!visit.needsReview, 'review the saved evidence');
  if (visit.inspectionPending) check.push('send the inspection result');
  if (visit.inspection && !visit.followup) {
    need(!visit.species.trim(), 'add the inspected species');
    need(visit.recommendation === 'removal' && !visit.removalPlan.trim(), 'describe the removal plan');
    need(visit.recommendation === 'replanting' && !visit.replacementPlan.trim(), 'describe the replacement plan');
  }
  if (visit.followup) {
    need(!visit.regrowth, 'answer question 1');
    need(!visit.condition, 'answer question 2');
    need(!visit.other, 'answer question 3');
    need(visit.other === 'yes' && !visit.plantingPhoto, 'add a photo of the other plant');
    need(visit.other === 'yes' && !visit.pinned, 'pin the other plant');
  }
  if (removes) {
    if (!visit.confirmed) check.push('tick the removal box');
    need(!visit.removalPhoto, 'add a removal photo');
  }
  if (plants) {
    if (!(Number(visit.quantity) >= 1)) check.push('enter the quantity planted');
    need(!visit.plantingPhoto, 'add a planting photo');
  }
  need(visit.restoration && visit.stage === 'removal' && !visit.pendingReason.trim(), 'say why planting is pending');
  need(visit.stage === 'observation' && !visit.visitPhoto, 'add a site photo');
  need(!visit.notes.trim(), 'write a visit note');
  return { required, check };
}

export function missingInspection(result: { outcome: 'found' | 'none' | 'unable' | null; notes: string; findings: { photo: boolean; pin: boolean }[] }): string[] {
  const missing: string[] = [];
  if (!result.outcome) missing.push('answer the question');
  if (result.outcome === 'found') {
    if (!result.findings.length) missing.push('add each extra plant');
    if (result.findings.some(item => !item.photo)) missing.push('add a photo of each extra plant');
    if (result.findings.some(item => !item.pin)) missing.push('pin each extra plant');
  }
  if (!result.notes.trim()) missing.push(result.outcome === 'unable' ? 'say why you could not inspect' : 'write an inspection note');
  return missing;
}

/** "a", "a and b", "a, b and c" */
export function joinList(items: string[]): string {
  return items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items.at(-1)}`;
}
