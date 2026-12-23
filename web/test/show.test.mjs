// 담기, 다음 순위, 한국 제품 연결, 바뀐 1위
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { findChanges } from '../scripts/build-data.mjs';
import { showAttrs } from '../src/lib/show.js';
import { mixedText, useOf } from '../src/lib/uses.js';
import { findProducts } from '../src/lib/search.js';
import { questionSeo } from '../src/lib/seo.js';
const read = (f) => JSON.parse(readFileSync(new URL(`../${f}`, import.meta.url), 'utf8'));
const data = { jp: read('src/data/jp.json'), us: read('src/data/us.json') };

const store = new Map();
globalThis.localStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)) };
globalThis.dispatchEvent ??= () => true;
const list = await import('../src/scripts/list.js');

test('같은 브랜드도 품목이 다르면 따로 담기고 따로 빠진다', () => {
  const ice = { country: 'us', slug: 'icecream', local: 'Tillamook' }, cheese = { ...ice, slug: 'dairy' };
  list.toggle(ice); assert.equal(list.has(cheese), false);
  list.toggle(cheese); assert.equal(list.read().length, 2);
  list.toggle(cheese); assert.equal(list.has(ice), true); assert.equal(list.read().length, 1);
});
test('직원의 답은 담은 것에만 남는다', () => {
  list.note({ country: 'us', slug: 'icecream', local: 'Tillamook' }, '없어요');
  assert.equal(list.read()[0].reply, '없어요');
  list.note({ country: 'us', slug: 'beer', local: 'x' }, '있어요');
  assert.equal(list.read().length, 1);
});
test('없어요 다음에 보여줄 것은 같은 품목의 다른 제품뿐이고 순위가 앞선다', () => {
  const p = (rank, local) => ({ rank, local, ko: local, kind: 'product', noun: 'n', href: '/' });
  const item = { country: 'jp', slug: 's', color: '#000', products: [p(1, 'a'), p(2, 'b'), p(null, 'c')] };
  const next = JSON.parse(showAttrs(item, item.products[0])['data-next']);
  assert.deepEqual(next.map((x) => x.local), ['b', 'c']);
});
test('사람이 적은 한국어와 현지어의 짝: 품목이 있고 값이 채워져 있다', () => {
  const known = read('content/ko-known.json');
  for (const id of ['jp', 'us']) for (const [slug, rows] of Object.entries(known[id])) for (const r of rows) {
    assert.ok(data[id].items.some((i) => i.slug === slug), `${id}/${slug}`);
    assert.ok(r.ko && r.local && ['제품', '브랜드', '다른 제품'].includes(r.same), `${id}/${slug}: ${r.ko}`);
  }
});
test('쓰임이 다르거나 모르는 제품은 대신 보여주지 않는다', () => {
  const p = (rank, local, use) => ({ rank, local, ko: local, kind: 'product', noun: 'n', href: '/', use });
  const item = { country: 'jp', slug: 's', color: '#000', products: [p(1, '세탁', '빨래 세제'), p(2, '주방', '주방세제'), p(3, '브랜드', null), p(null, '세탁2', '빨래 세제')] };
  const next = (n) => JSON.parse(showAttrs(item, item.products[n])['data-next']).map((x) => x.local);
  assert.deepEqual(next(0), ['세탁2']);
  assert.deepEqual(next(1), []);
  assert.deepEqual(next(2), []);
});
test('쓰임표: 품목이 있고, 한 제품을 두 쓰임에 넣지 않는다', () => {
  for (const [slug, groups] of Object.entries(read('content/uses.json'))) {
    if (slug.startsWith('_')) continue;
    assert.ok(data.jp.items.some((i) => i.slug === slug), slug);
    const all = Object.values(groups).flat();
    assert.equal(new Set(all).size, all.length, slug);
  }
  assert.equal(useOf('cleaning', '자연퐁 스팀워시'), '주방세제');
  assert.equal(useOf('cleaning', '처음 보는 것'), null);
  assert.equal(useOf('suncare', '아무거나'), '');
});
test('1위의 쓰임이 갈리면 까닭을 한 문장으로 적는다', () => {
  assert.equal(mixedText('cleaning', [['한국어', '자연퐁 스팀워시'], ['일본어', '어택 항균 EX 세탁세제'], ['영어', '타이드 프리 앤 젠틀 액체 세탁세제']]), '한국어는 주방세제, 일본어와 영어는 빨래 세제예요.');
  assert.equal(mixedText('suncare', [['한국어', 'a'], ['일본어', 'b']]), null);
});
test('측정 주가 바뀌면 1위가 달라진 품목만 남긴다', () => {
  const at = (week, top, changes) => ({ edition: { week, changes }, items: [{ slug: 'a', localTop: top }, { slug: 'b', localTop: 'same' }] });
  assert.equal(findChanges(null, at('2026-12-27', 'x')), null);
  assert.deepEqual(findChanges(at('2026-11-29', 'x'), at('2026-12-27', 'y')), { since: '2026-11-29', slugs: ['a'] });
  assert.deepEqual(findChanges(at('2026-12-27', 'y', { since: '2026-11-29', slugs: ['a'] }), at('2026-12-27', 'y')), { since: '2026-11-29', slugs: ['a'] });
});
test('한국에서 쓰던 제품 이름으로 찾는다', () => {
  assert.equal(findProducts([{ ko: '라운드랩 자작나무 수분 선크림' }, { ko: '구달' }], '라운드랩').length, 1);
});
test('질문은 자기 공유 그림을 쓴다', () => {
  const seo = questionSeo({ slug: 'q-1', ko: '뭐가 좋아요?', aisTotal: 5, href: '/jp/q/q-1/' }, [], { slug: 'cleansing' }, { id: 'jp', tongue: '일본어' });
  assert.equal(seo.image, '/og/q/jp-q-1.png');
});
