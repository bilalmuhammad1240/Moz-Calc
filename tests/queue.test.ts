import { test } from 'node:test';
import assert from 'node:assert/strict';
import { settle, type Item } from '../lib/queue.ts';

const q = [{ key: 'a' }, { key: 'b' }] as Item[];
test('sincronizado sai da fila', () => assert.equal(settle(q, 'a', 200).length, 1));
test('falha de rede não perde nada', () => assert.deepEqual(settle(q, 'a', 503), q));
test('recusado fica marcado', () => assert.equal(settle(q, 'b', 422, 'x')[1].error, 'x'));
