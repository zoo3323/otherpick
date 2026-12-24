// 쪽 나누기: 한 쪽이 화면을 넘지 않고, 줄이 빠지거나 겹치지 않아야 한다.
import test from 'node:test';
import assert from 'node:assert/strict';
import { pagesOf } from '../src/lib/pages.js';

const rows = (...h) => { let y = 0; return h.map((n) => { const r = { top: y, bottom: y + n }; y += n; return r; }); };
test('다 들어가면 한 쪽이다', () => assert.deepEqual(pagesOf(rows(40, 40, 40), 120), [[0, 1, 2]]));
test('쪽마다 줄 수를 고르게 나눈다', () => assert.deepEqual(pagesOf(rows(...Array(12).fill(50)), 260).map((p) => p.length), [4, 4, 4]));
test('높이가 들쭉날쭉해도 화면을 넘지 않고 빠지는 줄이 없다', () => {
  const list = rows(90, 40, 120, 60, 60, 150, 30, 30, 80), pages = pagesOf(list, 200);
  for (const p of pages) assert.ok(list[p.at(-1)].bottom - list[p[0]].top <= 201);
  assert.deepEqual(pages.flat(), list.map((_, n) => n));
});
test('화면보다 큰 줄은 혼자 한 쪽을 쓴다', () => assert.deepEqual(pagesOf(rows(300, 50, 50), 200), [[0], [1, 2]]));
test('줄이 없어도 멈추지 않는다', () => assert.deepEqual(pagesOf([], 100), [[]]));
