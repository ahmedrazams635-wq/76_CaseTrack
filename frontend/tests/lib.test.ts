import test from 'node:test';
import assert from 'node:assert/strict';
import { dayKey, groupByDay, monthGrid } from '../src/lib/calendar';
import { fileSize, hours, label, money, queryString } from '../src/lib/format';
import { NEXT_STATUS } from '../src/lib/options';
import { TRANSITIONS } from '../../backend/src/domain/caseRules';

test('month grid is six Monday-first weeks containing the whole month', () => {
  const days = monthGrid(2026, 11);
  assert.equal(days.length, 42);
  assert.equal(days[0].getDay(), 1);
  assert.equal(days.filter((d) => d.getMonth() === 11).length, 31);
});

test('events group by local day', () => {
  const at = new Date(2026, 11, 3, 15, 0).toISOString();
  assert.equal(groupByDay([{ startsAt: at }, { startsAt: at }]).get(dayKey(new Date(at)))!.length, 2);
});

test('formatting helpers', () => {
  assert.equal(label('on_hold'), 'On hold');
  assert.equal(money(123456), '$1,234.56');
  assert.equal(hours(90), '1.5 h');
  assert.equal(fileSize(2048), '2.0 KB');
  assert.equal(queryString({ page: 1, search: 'a b', status: '' }), '?page=1&search=a+b');
});

test('UI status options match the API transition rules', () => {
  assert.deepEqual(NEXT_STATUS, TRANSITIONS);
});
