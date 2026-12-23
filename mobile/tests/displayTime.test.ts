import assert from 'node:assert/strict';
import test from 'node:test';
import { displayTime } from '../src/services/displayTime';

test('saved moments show in local time with a plain date', () => {
  assert.equal(displayTime(new Date(2026, 11, 23, 9, 5).toISOString()), '23 Dec 2026, 09:05');
  assert.equal(displayTime('soon'), 'soon');
});
