import assert from 'node:assert/strict';
import test from 'node:test';
import { currentWork, dueLine, eventDay, firstReportPhoto, jobFlow, joinList, malaysiaDay, missingEvidence, missingInspection, plantName, shownPlant, taskSteps, type VisitAnswers } from '../src/services/workVisit';
import type { FieldReport, WorkItem } from '../src/services/reportContract';

const work = (value: Partial<WorkItem> = {}) => ({ status: 'accepted', work_type: 'restoration', team_id: 'eco', due_on: '2026-12-23', overdue: false, ...value } as WorkItem);
const plan = { location: { kind: 'block', block_ids: ['B15'] } } as WorkItem['inspection'];
const answers = (value: Partial<VisitAnswers> = {}): VisitAnswers => ({ stage: 'both', restoration: true, followup: false, inspection: false,
  notes: 'Done', pendingReason: '', confirmed: true, quantity: '3', pinned: false, species: '', recommendation: 'none', removalPlan: '', replacementPlan: '',
  removalPhoto: 'a', plantingPhoto: 'b', ...value });

test('dates follow the Malaysia calendar', () => {
  assert.equal(malaysiaDay(Date.parse('2026-12-22T15:59:00Z')), '2026-12-22');
  assert.equal(malaysiaDay(Date.parse('2026-12-22T16:00:00Z')), '2026-12-23');
  assert.equal(eventDay('2026-12-22T16:00:00Z'), '23 Dec 2026');
  assert.equal(eventDay(undefined), '');
});

test('every job says when it is due, and a follow-up stays locked until its date', () => {
  const day = '2026-12-23';
  assert.deepEqual(dueLine(work(), day), { text: 'Due today, 23 Dec 2026', state: 'normal' });
  assert.equal(dueLine(work({ due_on: '2026-12-25' }), day).text, 'Due 25 Dec 2026');
  assert.deepEqual(dueLine(work({ due_on: '2026-12-20', overdue: true }), day), { text: 'Overdue, was due 20 Dec 2026', state: 'overdue' });
  assert.deepEqual(dueLine(work({ due_on: '2027-01-06', followup_of: 'x' }), day), { text: 'Opens on 6 Jan 2027', state: 'locked' });
  assert.equal(dueLine(work({ due_on: '2027-01-06', followup_of: 'x' }), '2027-01-06').state, 'normal');
  assert.equal(dueLine(work({ due_on: '2027-01-06', followup_of: 'x' }), '2027-01-07').state, 'overdue');
  assert.equal(dueLine(work({ due_on: '2026-12-20', status: 'awaiting_verification' }), day).state, 'normal');
  assert.equal(dueLine(work({ due_on: null }), day).text, 'No visit date yet');
});

test('the current job is the open one for this team', () => {
  const jobs = [work({ id: 'old', status: 'verified' }), work({ id: 'other', team_id: 'x' }), work({ id: 'next', followup_of: 'old', status: 'assigned' })];
  assert.equal(currentWork({ work_items: jobs } as FieldReport, 'eco')?.id, 'next');
  assert.equal(currentWork({ work_items: jobs.slice(0, 2) } as FieldReport, 'eco')?.id, 'old');
  assert.equal(currentWork({ work_items: [] as WorkItem[] } as FieldReport, 'eco'), null);
});

test('an approved species is never replaced by a different AI suggestion', () => {
  const report = { prediction: { common_name: 'Touch-me-not', predicted_species: 'Mimosa pudica' } } as FieldReport;
  assert.deepEqual(plantName(report, 'Mimosa pudica'), { name: 'Touch-me-not', scientific: 'Mimosa pudica', confirmed: true });
  assert.deepEqual(plantName(report, 'Leucaena leucocephala'), { name: 'Leucaena leucocephala', scientific: '', confirmed: true });
  assert.equal(plantName(report).confirmed, false);
  assert.equal(plantName({ prediction: null } as FieldReport).name, 'Plant to be reviewed');
});

test('the thumbnail is the sighting photo, not work evidence', () => {
  assert.equal(firstReportPhoto({ photos: [{ id: '1', kind: 'work_evidence', url: '/w', work_id: 'w' }, { id: '2', kind: 'identification', url: '/p' }] } as FieldReport), '/p');
  assert.equal(firstReportPhoto({ photos: [] as FieldReport['photos'] } as FieldReport), null);
});

test('the step strip follows the job from accept to review', () => {
  const at = (value: Partial<WorkItem>) => { const flow = jobFlow(work({ inspection: plan, ...value })); return flow.steps[flow.current]; };
  assert.deepEqual(jobFlow(work({ inspection: plan })).steps, ['Accept', 'Inspect', 'Restore', 'Review']);
  assert.equal(at({ status: 'assigned' }), 'Accept');
  assert.equal(at({}), 'Inspect');
  assert.equal(at({ inspections: [{}] as WorkItem['inspections'] }), 'Restore');
  assert.equal(at({ status: 'awaiting_verification' }), 'Review');
  assert.equal(at({ status: 'verified' }), undefined);
  assert.deepEqual(jobFlow(work({ work_type: 'inspection', inspection: plan, inspections: [{}] as WorkItem['inspections'] })), { steps: ['Accept', 'Inspect', 'Review'], current: 1 });
  assert.deepEqual(jobFlow(work({ work_type: 'monitoring', legacy: true })).steps, []);
});

test('task lists match the job type and a follow-up never asks for removal', () => {
  assert.deepEqual(taskSteps(work({ inspection: plan })), ['Inspect the marked block.', 'Remove the approved plant.', 'Plant the approved replacement.', 'Send photos to Management.']);
  assert.ok(!taskSteps(work({ work_type: 'inspection', followup_of: 'x' })).join(' ').match(/remov/i));
  assert.ok(!taskSteps(work({ work_type: 'replanting' })).join(' ').match(/remov/i));
  assert.deepEqual(taskSteps(work({ work_type: 'monitoring' })), []);
});

test('restoration evidence lists only what is still missing', () => {
  assert.deepEqual(missingEvidence(answers()), { required: [], check: [] });
  assert.deepEqual(missingEvidence(answers({ plantingPhoto: undefined })).required, ['add a planting photo']);
  assert.deepEqual(missingEvidence(answers({ stage: 'removal', plantingPhoto: undefined })).required, ['say why planting is pending']);
  assert.deepEqual(missingEvidence(answers({ stage: 'removal', restoration: false, plantingPhoto: undefined })).required, []);
  assert.deepEqual(missingEvidence(answers({ stage: 'replanting', removalPhoto: undefined })).required, []);
  assert.deepEqual(missingEvidence(answers({ confirmed: false, quantity: '' })), { required: [], check: ['tick the removal box', 'enter the quantity planted'] });
});

test('follow-up and inspection findings list missing answers', () => {
  const visit = { stage: 'observation' as const, restoration: false, inspection: true, removalPhoto: undefined, plantingPhoto: undefined };
  assert.deepEqual(missingEvidence(answers({ ...visit, followup: true, notes: '' })).required, ['answer question 1', 'answer question 2', 'answer question 3', 'add a site photo', 'write a visit note']);
  assert.deepEqual(missingEvidence(answers({ ...visit, followup: true, visitPhoto: 'a', regrowth: 'no', condition: 'healthy', other: 'yes' })).required, ['add a photo of the other plant', 'pin the other plant']);
  assert.deepEqual(missingEvidence(answers({ ...visit, visitPhoto: 'a', recommendation: 'removal' })).required, ['add the inspected species', 'describe the removal plan']);
  assert.deepEqual(missingInspection({ outcome: null, notes: '', findings: [] }), ['answer the question', 'write an inspection note']);
  assert.deepEqual(missingInspection({ outcome: 'found', notes: 'x', findings: [{ photo: true, pin: false }] }), ['pin each extra plant']);
  assert.deepEqual(missingInspection({ outcome: 'none', notes: 'x', findings: [] }), []);
});

test('missing items read as one sentence', () => {
  assert.equal(joinList(['a']), 'a');
  assert.equal(joinList(['a', 'b', 'c']), 'a, b and c');
});

test('a plant name typed by Management is not replaced in Malay', () => {
  const report = { prediction: { common_name: 'Touch-me-not', predicted_species: 'Mimosa pudica' } } as FieldReport;
  const t = (text: string) => text;
  assert.equal(shownPlant(report, 'Touch-me-not', 'ms', t).name, 'Touch-me-not');
  assert.equal(shownPlant(report, 'Mimosa pudica', 'ms', t).name, 'Semalu');
  assert.equal(shownPlant(report, null, 'ms', t).name, 'Semalu');
  assert.equal(shownPlant(report, 'Mimosa pudica', 'en', t).name, 'Touch-me-not');
});
