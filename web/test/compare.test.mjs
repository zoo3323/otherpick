import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { productId } from '../src/lib/product.js';
import { buildSame, settle } from '../scripts/build-same.mjs';
const json = (p) => JSON.parse(readFileSync(new URL('../' + p, import.meta.url), 'utf8'));
const data = { jp: json('src/data/jp.json'), us: json('src/data/us.json') }, origin = json('content/origin.json');

test('제품 주소: 한 품목 안에서 겹치지 않고, 영문과 숫자만 쓴다', () => {
  for (const { items } of Object.values(data)) for (const i of items) {
    const ids = i.products.map((p) => productId(p.page));
    assert.equal(new Set(ids).size, ids.length, i.slug);
    for (const id of ids) assert.match(id, /^[a-z0-9-]+$/);
  }
});
test('제품 주소: 같은 이름이면 언제나 같다', () => {
  assert.equal(productId('elta-md-uv-clear'), 'elta-md-uv-clear');
  assert.equal(productId('キュレル-潤浸保湿-スキンリペアuvセラム'), productId('キュレル-潤浸保湿-スキンリペアuvセラム'.normalize('NFD')));
});
test('브랜드 나라: 나라 이름이 모두 있고, 세 언어 1위 가운데 모르는 이름은 다섯에 하나를 넘지 않는다', () => {
  for (const [name, code] of Object.entries(origin.brands)) assert.ok(origin.names[code], `${name}: ${code}`);
  const tops = data.jp.items.flatMap((i) => [i.koTop, i.localTop]).concat(data.us.items.map((i) => i.localTop)).filter(Boolean);
  const unknown = tops.filter((n) => !origin.brands[n]);
  assert.ok(unknown.length <= tops.length / 5, '나라를 적어야 할 1위: ' + unknown.join(', '));
});
test('같은 질문 비교: 같은 주의 답만 쓰고, 다시 물은 한국어 답과 견준다', () => {
  const answer = (slug, week, name) => ({ question: { slug, text: slug, categories: ['k'] }, week_start: week, models: [{ model_id: 'm', name: 'AI' }], responses: [{ model_id: 'm', status: 'ok', entities: [{ name: '가게', rank: 1 }, { name, rank: 2 }] }] });
  const names = { 가게: { shop: true }, 새우깡: { ko: '새우깡', brand: '농심', from: 'KR' }, 신라면: { ko: '신라면', brand: '농심', from: 'KR' }, ポッキー: { ko: '포키', brand: '글리코', from: 'JP' }, "Lay's": { ko: '레이즈', brand: '레이즈', from: 'US' } };
  const all = { ko: [answer('a-ko', '2026-11-29', '새우깡')], ja: [answer('a-ja', '2026-11-29', 'ポッキー')], en: [answer('a', '2026-11-29', "Lay's")] };
  const d = buildSame(all, names, { k: 'snacks' }, [answer('a-ko', '2026-12-20', '신라면')]);
  assert.deepEqual([d.week, d.questions.length, d.questions[0].rows[0].kinds, d.missing], ['2026-11-29', 1, 3, []]);
  assert.deepEqual(d.repeat, { week: '2026-12-20', total: 1, ko: 1, jp: 0, us: 0 });
  assert.equal(buildSame({ ...all, ja: [answer('a-ja', '2026-11-22', 'ポッキー')] }, names, { k: 'snacks' }).questions.length, 0);
});

test('브랜드를 적지 않은 이름이 있으면 같은 주의 전 결과를 그대로 둔다', () => {
  const before = { week: '2026-11-29', repeat: 1 }, made = { week: '2026-11-29', repeat: 2 };
  assert.equal(settle(before, made, ['새 이름']), before);
  assert.equal(settle(before, made, []), made);
  assert.equal(settle({ week: '2026-10-04' }, made, ['새 이름']), made);
  assert.equal(settle(null, made, ['새 이름']), made);
});
