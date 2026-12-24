import test from 'node:test';
import assert from 'node:assert/strict';
import { matchText, norm, prepare } from '../src/lib/shelf-match.js';
import { answerText, parseClose, parseRead } from '../src/lib/shelf-read.js';
import { deeper, around, confirm, mergeReads, place, soon, tilesOf, middle } from '../src/lib/shelf-merge.js';

const row = (local, must, extra = {}) => prepare({ item: 'energy', local, ko: null, kind: 'product', must, n: 5, of: 30, ai: 2, ofAi: 3, rank: null, page: null, ...extra });
const jp = [
  row('リポビタンD', [['リポビタンD']], { not: ['スーパー', 'ファイン'], lead: true, rank: 1 }),
  row('チオビタ・ドリンク', [['チオビタ', 'TIOVITA']], { not: ['2000'], lead: true }),
  row('ハーゲンダッツ ミニカップ バニラ', [['ハーゲンダッツ', 'Häagen-Dazs'], ['バニラ', 'Vanilla']], { item: 'icecream', not: ['サンド', 'Sandwich'] }),
  row('ハーゲンダッツ', [['ハーゲンダッツ', 'Häagen-Dazs']], { item: 'icecream', kind: 'brand' }),
];
const us = [row('Red Bull', [['RED'], ['BULL']], { loose: true }), row('Red Bull Sugarfree', [['RED'], ['BULL'], ['SUGARFREE']], { loose: true }), row('CeraVe Moisturizing Cream', [['CERAVE'], ['MOISTURIZING'], ['CREAM']], { item: 'moisturizer', loose: true })];
const best = (text, list) => { const m = matchText(text, list)[0]; return m ? `${m.tier} ${m.c.local}` : null; };

test('띄어쓰기, 전각, 가나 차이는 같은 이름으로 본다', () => {
  assert.equal(norm('リポビタン　Ｄ'), norm('りぽびたんD'));
  assert.equal(best('指定医薬部外品 リポビタン D', jp), 'hit リポビタンD');
});
test('종류가 다르면 추천 제품이라고 하지 않는다', () => {
  assert.equal(best('リポビタンD スーパー 2000mg', jp), 'near リポビタンD');
  assert.equal(best('TIOVITA 2000', jp), 'near チオビタ・ドリンク');
  assert.equal(best('Häagen-Dazs Crispy Sandwich Vanilla', jp), 'brand ハーゲンダッツ');
  assert.equal(best('Häagen-Dazs Vanilla', jp), 'hit ハーゲンダッツ ミニカップ バニラ');
  assert.equal(best('メガシャキ', jp), null);
});
test('영어는 낱말로 맞춘다', () => {
  assert.equal(best('Red Bull ENERGY DRINK', us), 'hit Red Bull');
  assert.equal(best('Red Bull ZERO CALORIES', us), 'brand Red Bull');
  assert.equal(best('RED BULL SUGARFREE', us), 'hit Red Bull Sugarfree');
  assert.equal(best('CeraVe Foaming Facial Cleanser', us), null);
});
test('모델 답이 중간에 끊겨도 읽은 데까지 쓰고, 같은 이름은 한 번만 쓴다', () => {
  const r = parseRead('{"リポビタンD": [100, 200, 300, 400], "リポビタンD": [1,2,3,4], "A [ymin, xmin": [0,0,10,10], "アリナミン": [5');
  assert.deepEqual(r.map((x) => x.text), ['リポビタンD', 'A']);
  assert.deepEqual(r[0].box, [0.2, 0.1, 0.4, 0.3]);
  assert.equal(parseClose(' "NONE" '), ''); assert.equal(parseClose('リポビタン D\n100ml'), 'リポビタン D 100ml');
  assert.equal(answerText({ choices: [{ message: { content: 'x' } }] }), 'x');
});
test('칸은 사진 전체를 덮고, 칸 안의 자리를 사진 자리로 바꾼다', () => {
  for (const [W, H] of [[4032, 3024], [1200, 1600], [2914, 1050], [1000, 1000]]) {
    const t = tilesOf(W, H);
    assert.equal(Math.min(...t.map((x) => x.x)), 0); assert.ok(Math.max(...t.map((x) => x.x + x.w)) >= W - 1); assert.ok(Math.max(...t.map((x) => x.y + x.h)) >= H - 1);
    const c = around({ x: 0.95, y: 0.95, w: 0.04, h: 0.04 }, W, H); assert.ok(c.x >= 0 && c.y >= 0 && c.x + c.w <= W + 1 && c.y + c.h <= H + 1);
  }
  assert.deepEqual(place([0, 0.5, 0.5, 0.9], { x: 100, y: 0, w: 100, h: 100 }, 200, 100), { x: 0.5, y: 0.5, w: 0.25, h: 0.4, cut: true });
});
const hit = { tier: 'hit', item: 'energy', local: 'リポビタンD', rank: 1, n: 5, of: 30 }, box = { x: 0.1, y: 0.1, w: 0.1, h: 0.1, cut: false };
test('두 번 다 같은 제품으로 읽혀야 추천 제품으로 보여준다', async () => {
  const reads = [{ text: 'リポビタンD', box, match: [hit] }, { text: 'メガシャキ', box, match: [] }];
  assert.equal((await confirm(reads, async () => ({ match: [hit] }))).reads.length, 2);
  const none = await confirm(reads, async () => ({ match: [] }));
  assert.deepEqual(none.reads.map((r) => r.text), ['メガシャキ']); // 지어낸 이름은 '목록에 없는 제품'에도 넣지 않는다
  assert.equal((await confirm(reads, async () => ({ text: 'リポビタンD スーパー', match: [{ ...hit, tier: 'near' }] }))).reads.find((r) => r.match[0]).text, 'リポビタンD スーパー');
  assert.equal((await confirm(reads, async () => ({ error: 'spent' }))).error, 'spent');
});
test('겹치는 칸에서 두 번 읽은 제품은 하나로 합친다', () => {
  const m = mergeReads([{ text: 'リポビタンD', box, match: [hit] }, { text: 'リポビタン D', box: { ...box, w: 0.2 }, match: [hit] }, { text: 'メガシャキ', box, match: [] }]);
  assert.equal(m.item, 'energy'); assert.equal(m.hits.length, 1); assert.equal(m.hits[0].box.w, 0.2); assert.deepEqual(m.others, ['メガシャキ']);
});
test('답이 늦거나 실패하면 한 번 더 보내고 먼저 온 답을 쓴다', async () => {
  const late = (ms, v) => new Promise((r) => setTimeout(r, ms, v)), run = async (list, opt) => { let n = 0; const r = await soon(() => late(...list[n++]), opt); return [r, n]; };
  assert.deepEqual(await run([[1, 'a'], [1, 'b']], { wait: 50, limit: 200 }), ['a', 1]);
  assert.deepEqual(await run([[150, 'a'], [5, 'b']], { wait: 20, limit: 400 }), ['b', 2]);
  assert.deepEqual(await run([[1, { error: 'model' }], [5, 'b']], { wait: 20, limit: 400 }), ['b', 2]);
  assert.deepEqual(await run([[150, 'a'], [150, 'b']], { wait: 10, limit: 40 }), [{ error: 'model' }, 2]);
  assert.deepEqual(await run([[1, { error: 'spent' }], [5, 'b']], { wait: 20, limit: 400 }), [{ error: 'spent' }, 1]); // 하루치를 다 썼으면 다시 보내지 않는다
});
test('일본어를 사이에 둔 로마자 두 낱말을 한 이름으로 잇지 않는다', () => {
  const list = [prepare({ item: 'softdrinks', local: 'キリンレモン', kind: 'product', must: [['キリンレモン', 'KIRIN LEMON']], n: 4 })];
  assert.equal(matchText('KIRIN 午後の紅茶 Lemon Tea', list).length, 0);
  assert.equal(matchText('KIRIN LEMON', list).length, 1); assert.equal(matchText('キリンレモン 450ml', list).length, 1);
});
test('짧은 이름은 한 글자도 봐주지 않는다', () => {
  const list = [prepare({ item: 'chuhai', local: '角ハイボール缶', kind: 'product', must: [['角ハイボール']], n: 4 })];
  assert.equal(matchText('サントリー ハイボール レモン', list).length, 0); assert.equal(matchText('サントリー 角ハイボール', list).length, 1);
});
test('이름 뒤에 붙은 숫자와 크기 표시는 버린다', () => {
  assert.deepEqual(parseRead('{"KIRIN 午後の紅茶 [575, 258, 1000, 425]": [1,2,30,40], "BOSS (small 2)": [1,2,30,40]}').map((r) => r.text), ['KIRIN 午後の紅茶', 'BOSS']);
});
test('바짝 비춘 제품은 가운데를 두 번 읽어 같을 때만 믿는다', async () => {
  const hit = (local, tier = 'hit') => ({ item: 'energy', local, tier }), look = (...said) => { let n = 0; return async () => said[n++]; };
  assert.equal((await middle(look({ text: 'A', match: [hit('A')] }, { text: 'A', match: [hit('A')] }))).read.match[0].local, 'A');
  assert.equal((await middle(look({ text: 'A', match: [hit('A')] }, { text: 'B', match: [hit('B')] }))).read, null);
  assert.equal((await middle(look({ text: 'A', match: [hit('A')] }, { text: 'A', match: [hit('A', 'near')] }))).read.match[0].tier, 'near');
  assert.deepEqual(await middle(look({ error: 'spent' }, { text: 'A', match: [hit('A')] })), { read: null, error: 'spent' });
});
test('모델이 이름 뒤 대괄호에 적은 색은 버린다', () => {
  assert.deepEqual(parseRead('{"Celsius [orange/green]": [10,20,300,400], "Celsius [peach": [10,500,300,700]}').map((r) => r.text), ['Celsius']);
});
test('여러 자리에서 읽혔으면 크게 다시 읽어 확인한 자리에 표시를 건다', async () => {
  const m = { tier: 'hit', item: 'energy', local: 'Celsius', n: 3, of: 5, power: 100 }, small = { x: 0, y: 0, w: 0.1, h: 0.2, cut: false }, big = { x: 0.6, y: 0, w: 0.3, h: 0.4, cut: false }, reads = [{ text: 'Celsius', box: small, match: [m] }, { text: 'Celsius red', box: big, match: [m] }];
  const { reads: out } = await confirm(reads, async (b) => (b === small ? { text: 'Celsius', match: [m] } : { text: 'Red Bull', match: [] }));
  assert.equal(mergeReads(out).hits[0].box.x, 0);
});
test('회사 이름만 읽힌 제품은 크게 두 번 다시 읽어 같을 때만 추천 제품으로 넣는다', async () => {
  const box = { x: 0.1, y: 0.1, w: 0.02, h: 0.04, cut: false }, kirin = { tier: 'hit', item: 'beer', local: 'キリン 一番搾り', power: 100 }, dry = { tier: 'hit', item: 'beer', local: 'アサヒ スーパードライ', power: 89 };
  const reads = [{ text: 'KIRIN BEER', box, match: [] }, { text: 'Asahi', box: { ...box, x: 0.5 }, match: [] }, { text: 'SAPPORO', box: { ...box, x: 0.8 }, match: [] }, { text: 'Asahi Super Dry', box: { ...box, x: 0.6 }, match: [dry] }];
  const out = await deeper(reads, async (b) => (b.x === 0.1 ? { text: 'KIRIN BEER 一番搾り', match: [kirin] } : b.x === 0.5 ? { text: 'Asahi Super Dry', match: [dry] } : { error: 'model' }));
  assert.deepEqual(out.map((r) => r.text), ['SAPPORO', 'Asahi Super Dry', 'KIRIN BEER 一番搾り']);
  assert.equal(out.at(-1).box.sure, true);
  const once = await deeper([reads[0]], async (b, room) => (room === 1.2 ? { text: 'KIRIN 一番搾り', match: [kirin] } : { text: 'KIRIN', match: [] }));
  assert.deepEqual(once, [reads[0]]);
});
