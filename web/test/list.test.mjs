import test from 'node:test';
import assert from 'node:assert/strict';
const box = new Map();
globalThis.localStorage = { getItem: (k) => box.get(k) ?? null, setItem: (k, v) => box.set(k, v) };
globalThis.dispatchEvent ??= () => {};
const { addAfter, read, write } = await import('../src/scripts/list.js');
const a = { country: 'jp', slug: 'icecream', local: 'A' }, b = { ...a, local: 'B' }, c = { ...a, local: 'C' };

test('직원이 대신 보여준 것을 있다고 하면 원래 것 바로 뒤에 남긴다', () => {
  write([a, c]);
  assert.equal(addAfter(a, b, '있습니다'), true);
  assert.deepEqual(read().map((x) => [x.local, x.reply]), [['A', undefined], ['B', '있습니다'], ['C', undefined]]);
});
test('이미 담았거나 원래 것을 담지 않았으면 넣지 않는다', () => {
  write([a, b]);
  assert.equal(addAfter(a, b, '있습니다'), false);
  assert.equal(addAfter(c, { ...a, local: 'D' }, '있습니다'), false);
  assert.equal(read().length, 2);
});
