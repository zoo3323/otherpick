import test from 'node:test';
import assert from 'node:assert/strict';
import { WIDE, colsOf, shelfRows } from '../src/lib/shelves.js';
import { readFileSync } from 'node:fs';
const real = ['jp', 'us'].map((id) => JSON.parse(readFileSync(new URL(`../src/data/${id}.json`, import.meta.url), 'utf8')).chapters);
const chapter = (id, n) => ({ id, items: Array.from({ length: n }, (_, i) => `${id}${i}`) });

test('진열대: 단마다 아홉 칸이 꼭 맞게 차고 품목이 빠지지 않는다', () => {
  for (const chapters of [...real, [chapter('a', 12), chapter('b', 5), chapter('c', 4), chapter('d', 1)], [chapter('a', 9)], [chapter('a', 3), chapter('b', 3)]]) {
    const rows = shelfRows(chapters).flatMap((c) => c.rows).sort((a, b) => a.order - b.order);
    assert.deepEqual(shelfRows(chapters).flatMap((c) => c.rows.flatMap((r) => r.items)), chapters.flatMap((c) => c.items));
    let at = 0;
    for (const r of rows) { at += r.span; assert.ok(at <= WIDE, '한 단을 넘었어요'); if (at === WIDE) at = 0; }
    assert.equal(at, 0, '끝에 빈칸이 있어요');
  }
});
test('진열대: 휴대폰에서 한 줄에 셋이나 넷', () => {
  assert.deepEqual([12, 9, 7, 6, 2, 1].map(colsOf), [4, 3, 4, 3, 2, 1]);
});
