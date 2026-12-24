import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';
import { ms } from '../src/i18n/ms';
import { reminderText, removalMessages, visitReminders } from '../src/services/homeMessages';
import type { FieldReport, Notice, WorkItem } from '../src/services/reportContract';

const notice = (value: Partial<Notice> = {}): Notice => ({ id: 'n1', event_key: 'removed_job', report_id: 'r1', message: '', created_at: '', read_at: null, ...value });
const sighting = (value: Partial<FieldReport> = {}) => ({ id: 'r1', status: 'follow_up', work_items: [], removal: { species: 'Mimosa pudica', removed_on: '2026-12-20' }, ...value } as unknown as FieldReport);
const visit = (value: Partial<WorkItem> = {}) => ({ id: 'w1', team_id: 'eco', followup_of: 'w0', status: 'assigned', due_on: '2026-12-27', ...value } as WorkItem);
const today = '2026-12-24';
const days = (...jobs: WorkItem[]) => visitReminders([sighting({ work_items: jobs })], 'eco', today).map(item => item.days);

test('the reporter gets one message for each removed plant until it is read', () => {
  assert.deepEqual(removalMessages([notice(), notice({ id: 'n2' })], [sighting()]).map(item => item.noticeIds), [['n1', 'n2']]);
  assert.equal(removalMessages([notice({ read_at: today })], [sighting()]).length, 0);
  assert.equal(removalMessages([notice({ event_key: 'verified_job' })], [sighting()]).length, 0);
  assert.equal(removalMessages([notice({ event_key: undefined })], [sighting()]).length, 0);
});

test('nothing is announced when the report is missing or the plant came back', () => {
  assert.equal(removalMessages([notice()], []).length, 0);
  assert.equal(removalMessages([notice()], [sighting({ removal: null })]).length, 0);
  assert.equal(removalMessages([notice()], [sighting({ removal: { species: 'Mimosa pudica', removed_on: null } })]).length, 0);
});

test('a follow-up visit is announced three days before, on the day and while overdue', () => {
  assert.deepEqual(days(visit()), [3]);
  assert.deepEqual(days(visit({ due_on: '2026-12-28' })), []);
  assert.deepEqual(days(visit({ due_on: today })), [0]);
  assert.deepEqual(days(visit({ due_on: '2026-12-22' }), visit({ due_on: '2026-12-25' })), [-2, 1]);
  assert.deepEqual(visitReminders([sighting({ work_items: [visit({ due_on: '2027-01-01' })] })], 'eco', '2026-12-30').map(item => item.days), [2]);
});

test('the reminder goes away once the visit is recorded, and never shows other jobs', () => {
  for (const status of ['awaiting_verification', 'verified', 'cancelled'] as const) assert.deepEqual(days(visit({ status })), []);
  assert.deepEqual(days(visit({ team_id: 'other' }), visit({ followup_of: undefined }), visit({ due_on: null })), []);
  assert.equal(visitReminders([sighting({ status: 'cancelled', work_items: [visit()] })], 'eco', today).length, 0);
});

test('every reminder reads naturally and has Malay text', () => {
  assert.deepEqual([3, 1, 0, -1, -2].map(value => reminderText(value).text), ['Follow-up visit in {count} days', 'Follow-up visit tomorrow', 'Follow-up visit today', 'Follow-up visit overdue by 1 day', 'Follow-up visit overdue by {count} days']);
  for (const value of [3, 1, 0, -1, -2]) assert.ok(Object.hasOwn(ms, reminderText(value).text));
  assert.equal(reminderText(-2).values?.count, 2);
});

test('the message saved by the server has Malay text', () => {
  const [, saved] = /"removed_"\+removal\["work_id"\],row\["id"\],"([^"]+)"/.exec(readFileSync(join(import.meta.dirname, '../../backend/operations.py'), 'utf8')) ?? [];
  assert.ok(saved && Object.hasOwn(ms, saved));
});
