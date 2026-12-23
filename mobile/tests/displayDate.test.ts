import assert from 'node:assert/strict';
import test from 'node:test';
import { displayDate } from '../src/services/displayDate';

test('stored dates read as plain dates and unknown values are left alone', () => {
  assert.equal(displayDate('2026-12-23'), '23 Dec 2026');
  assert.equal(displayDate('2027-01-06T08:00:00Z'), '6 Jan 2027');
  assert.equal(displayDate('2026-13-01'), '2026-13-01');
  assert.equal(displayDate(null), '');
});
