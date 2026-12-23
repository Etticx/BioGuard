import assert from 'node:assert/strict';
import test from 'node:test';
import { monthGrid, shiftMonth } from '../src/services/calendar';

test('a month starts under the right weekday and contains every day once', () => {
  const weeks = monthGrid(2026, 12);
  assert.equal(weeks[0].indexOf('2026-12-01'), 1);
  assert.ok(weeks.every(week => week.length === 7));
  assert.equal(weeks.flat().filter(Boolean).length, 31);
  assert.equal(monthGrid(2028, 2).flat().filter(Boolean).length, 29);
});

test('moving between months crosses the year boundary', () => {
  assert.deepEqual(shiftMonth(2026, 12, 1), { year: 2027, month: 1 });
  assert.deepEqual(shiftMonth(2026, 1, -1), { year: 2025, month: 12 });
});
