import { allocate, balances, settleUp, type Group } from './split.ts';

// Run with: npm test  (uses Node's built-in test runner)
import { test } from 'node:test';
import assert from 'node:assert/strict';

test('allocate keeps every paisa', () => {
  const parts = allocate(1000, { a: 1, b: 1, c: 1 });
  assert.equal(Object.values(parts).reduce((s, v) => s + v, 0), 1000);
  assert.deepEqual(Object.values(parts).sort(), [333, 333, 334]);
});

test('allocate respects shares', () => {
  assert.deepEqual(allocate(900, { a: 2, b: 1 }), { a: 600, b: 300 });
});

test('balances and settle-up', () => {
  const group: Group = {
    id: 'g',
    name: 'Trip',
    currency: 'PKR',
    members: [{ id: 'a', name: 'A' }, { id: 'b', name: 'B' }, { id: 'c', name: 'C' }],
    expenses: [
      { id: '1', title: 'Hotel', amount: 9000, paidBy: 'a', splitType: 'equal', split: { a: 1, b: 1, c: 1 }, category: 'Stay', date: '' },
      { id: '2', title: 'Fuel', amount: 3000, paidBy: 'b', splitType: 'equal', split: { a: 1, b: 1, c: 1 }, category: 'Travel', date: '' },
    ],
    settlements: [],
  };
  const bal = balances(group);
  assert.deepEqual(bal, { a: 5000, b: -1000, c: -4000 });
  const t = settleUp(bal);
  assert.equal(t.length, 2);
  assert.equal(t.reduce((s, x) => s + x.amount, 0), 5000);
  group.settlements = t.map((x, i) => ({ id: String(i), ...x, date: '' }));
  assert.ok(Object.values(balances(group)).every((v) => v === 0));
});
