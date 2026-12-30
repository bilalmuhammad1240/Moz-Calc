import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseMT, formatMT } from '../lib/money.ts';

test('lê valores', () => {
  assert.equal(parseMT('1 000,01'), 100001n);
  assert.equal(parseMT('0.5'), 50n);
});
test('rejeita ambíguos e negativos', () => {
  for (const v of ['1.000', '-5', '', '1,234', 'abc']) assert.throws(() => parseMT(v));
});
test('formata', () => {
  assert.equal(formatMT(100001n), '1\u00a0000,01\u00a0MT');
  assert.equal(formatMT(-5n), '-0,05\u00a0MT');
});
