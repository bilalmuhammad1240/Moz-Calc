import { test } from 'node:test';
import assert from 'node:assert/strict';
import { totals, monthStart, type Line } from '../lib/report.ts';

const l = (kind: string, amount_minor: string, business: string | null = null) => ({ kind, amount_minor, business }) as Line;

test('transferências não contam e estornos anulam', () => {
  const t = totals([l('cash', '-500'), l('cash', '500'), l('income', '-1000'), l('expense', '300'), l('expense', '-300'), l('expense', '50', 'Loja'), l('revenue', '-200', 'Loja')]);
  assert.deepEqual(t, { income: 1000n, expense: 0n, revenue: 200n, profit: 150n });
});
test('recua meses entre anos', () => assert.equal(monthStart('2027-01-15', 2), '2026-11-01'));
