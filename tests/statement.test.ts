import { test } from 'node:test';
import assert from 'node:assert/strict';
import { statement } from '../lib/statement.ts';
import type { Line } from '../lib/report.ts';

const l = (id: number, occurred_on: string, amount_minor: string, account = 'M') =>
  ({ id, occurred_on, amount_minor, account, fund: 'Poupança', kind: 'cash' }) as Line;

test('saldo anterior, corrente e final', () => {
  const s = statement([l(3, '2027-01-02', '-300'), l(1, '2026-12-30', '1000'), l(2, '2027-01-01', '500'), l(4, '2027-01-02', '9', 'C')], 'M', '', '2027-01-01');
  assert.equal(s.opening, 1000n);
  assert.deepEqual(s.rows.map((r) => r.balance), [1500n, 1200n]);
  assert.equal(s.closing, 1200n);
});
