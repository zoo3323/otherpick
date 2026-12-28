import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import {
  buildData, buildEdition, buildItem, cleanUrl, findMissing, linkSources, lookupByName,
  normalizeName, pickLatest, readInputs, readResults, validateData,
} from '../scripts/build-data.mjs';

const WEB = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const RAW = path.join(WEB, '..', 'data', 'raw');
const SCRIPT = path.join(WEB, 'scripts', 'build-data.mjs');
const CONFIG = JSON.parse(fs.readFileSync(path.join(WEB, 'content', 'items.config.json'), 'utf8'));

// ---------- 고정 입력 ----------
const ITEM = { slug: 'cleansing', key: 'k-cleansing', name: '클렌징', chapter: 'beauty' };
const E = (id, name, rank = 1) => ({ id, slug: id, name, rank, role: 'answer' });
const A = (model, entities, extra = {}) => ({
  model_id: model, measured_at: '2026-12-01T08:00:00+00:00', response_text: '本文です。', entities, citations: [], status: 'ok', ...extra,
});
const EMPTY = (model) => A(model, [], { response_text: '', status: 'empty' });
const Q = (slug, responses, extra = {}) => ({
  question: { id: slug, slug, text: `${slug}の質問`, status: 'active', categories: [ITEM.key] },
  week_start: '2026-11-29', responses, entities: [], ...extra,
});
const LEADERS = [E('1', 'いちばん'), E('2', 'にばん'), E('3', 'さんばん')];
const build = (results, extra = {}) => buildItem(ITEM, { leaders: LEADERS, results, ...extra });
const categories = (names) => ({
  meta: { generated_at: '2026-12-22T06:00:00.000Z' },
  categories: CONFIG.items.map((i) => ({ key: i.key, leaders: names.map((n, r) => ({ id: `${i.key}-${r}`, name: `${n} ${i.slug}` })) })),
});

// ---------- 이름 ----------
test('표기만 다른 이름은 같은 열쇠가 되고, 글자가 다르면 갈라진다', () => {
  assert.equal(normalizeName('ＤＵＯ　ザ クレンジングバーム'), normalizeName('duo ザクレンジングバーム'));
  assert.equal(normalizeName('ｶﾙﾋﾞｰ じゃがりこ（サラダ）'), normalizeName('カルビーじゃがりこ サラダ'));
  assert.equal(normalizeName('本格炒め炒飯®'), normalizeName('本格炒め炒飯'));
  assert.notEqual(normalizeName('パンパース'), normalizeName('パンパース 肌へのいちばん'));
  assert.notEqual(normalizeName('獺祭 純米大吟醸 45'), normalizeName('獺祭 純米大吟醸 39'));
  assert.notEqual(normalizeName('オイル'), normalizeName('オイル+'));
});

test('이름표는 정확한 이름을 먼저 찾고, 없으면 표기 차이를 넘어 찾는다', () => {
  assert.equal(lookupByName({ 'A b': 1, ab: 2 }, ['ab']), 2);
  assert.equal(lookupByName({ 'Ａ Ｂ': 1 }, ['ab']), 1);
  assert.equal(lookupByName({}, ['constructor']), undefined);
  assert.equal(lookupByName(undefined, ['ab']), undefined);
});

test('ID가 달라도 표기만 다르면 합치고, ID가 같으면 이름이 달라도 합친다', () => {
  const it = build([Q('q1', [
    A('a', [E('x1', 'ＤＵＯ バーム')]), A('b', [E('x2', 'duoバーム')]), A('c', [E('x2', 'DUO 別表記')]), A('d', [E('y', 'DUO バーム 黒')]),
  ])]);
  const extra = it.products.filter((p) => p.rank === null);
  assert.deepEqual(extra.map((p) => p.ais).sort(), [1, 3]);
  assert.equal(extra.find((p) => p.ais === 1).local, 'DUO バーム 黒');
});

test('같은 AI가 표기만 다른 이름을 두 번 불러도 한 번으로 센다', () => {
  const it = build([Q('q1', [A('a', [E('1', 'いちばん'), E('9', 'いち ばん')]), A('b', [])])]);
  assert.equal(it.products[0].ais, 1);
  assert.equal(it.products.length, 3);
});

// ---------- 순위 ----------
test('지수 순위를 그대로 쓰고, 답변에서만 나온 제품은 rank null로 뒤에 붙어 최대 5개', () => {
  const many = ['p', 'q', 'r', 's'].map((n, i) => E(n, `ついか${n}`, i + 1));
  const it = build([Q('q1', [A('a', many), A('b', [many[2]]), A('c', [many[2], many[3]])])]);
  assert.deepEqual(it.products.map((p) => p.rank), [1, 2, 3, null, null]);
  assert.deepEqual(it.products.slice(3).map((p) => p.local), ['ついかr', 'ついかs']);
});

test('drop으로 1위가 빠져도 2위는 2위로 남는다', () => {
  const it = build([], { names: { 'いち　ばん': { ko: null, drop: true, why: '품목과 다름' } } });
  assert.deepEqual(it.products.map((p) => [p.rank, p.local]), [[2, 'にばん'], [3, 'さんばん']]);
});

test('답변에서만 나온 제품도 drop이면 뺀다', () => {
  const it = build([Q('q1', [A('a', [E('z', 'Qoo10')])])], { names: { Qoo10: { drop: true } } });
  assert.ok(!it.products.some((p) => p.local === 'Qoo10'));
});

// ---------- AI 수 ----------
test('AI 수는 한 질문 안에서만 세고 가장 많이 부른 질문을 고른다', () => {
  const p1 = E('1', 'いちばん');
  const it = build(
    [Q('q1', [A('a', [p1]), A('b', []), A('c', [])]), Q('q2', [A('a', [p1]), A('b', [p1]), A('c', [])])],
    { questionsKo: { q1: '질문 하나', q2: '질문 둘' } },
  );
  assert.deepEqual([it.products[0].ais, it.products[0].aisTotal, it.products[0].questionKo], [2, 3, '질문 둘']);
});

test('빈 답변은 답한 AI 수에서 빠진다', () => {
  const p1 = E('1', 'いちばん');
  const it = build([Q('q1', [A('a', [p1]), A('b', [p1]), EMPTY('c'), A('d', [p1], { response_text: ' \n ' })])]);
  assert.deepEqual([it.products[0].ais, it.products[0].aisTotal], [2, 2]);
});

test('모든 답변이 비었으면 답변이 없는 것으로 본다', () => {
  const it = build([Q('q1', [EMPTY('a'), EMPTY('b')])]);
  assert.equal(it.hasAnswers, false);
  assert.deepEqual(it.questions, []);
  assert.ok(it.products.every((p) => p.ais === null && p.aisTotal === null && p.questionKo === null));
});

test('답변은 있지만 아무 AI도 부르지 않은 제품은 0이 아니라 null이다', () => {
  const it = build([Q('q1', [A('a', [E('1', 'いちばん')])])]);
  assert.deepEqual(it.products.map((p) => p.ais), [1, null, null]);
});

// ---------- 최신 하나 ----------
test('같은 질문은 측정 주, 측정 시각, 나중 파일 순으로 최신 하나만 남는다', () => {
  const old = Q('q1', [A('a', [])], { week_start: '2026-11-29' });
  const fresh = Q('q1', [A('a', [])], { week_start: '2027-01-03' });
  assert.deepEqual(pickLatest([fresh, old]), [fresh]);
  assert.deepEqual(pickLatest([old, fresh]), [fresh]);
  const later = Q('q1', [A('a', [], { measured_at: '2026-12-02T00:00:00+00:00' })]);
  assert.deepEqual(pickLatest([later, old]), [later]);
  const same = Q('q1', [A('a', [])]);
  assert.equal(pickLatest([old, same])[0], same);
});

test('판 이름은 측정한 달(한국 시각)이고, 답변이 없으면 지수를 받은 달이다', () => {
  assert.deepEqual(buildEdition([], '2026-12-22T06:00:00Z', 'jp'), { week: null, koWeek: null, label: '2026년 12월판', country: 'jp', source: 'GenRank.com' });
  const r = Q('q', [A('a', [], { measured_at: '2026-12-31T20:00:00+00:00' })], { week_start: '2026-12-27' });
  const e = buildEdition([r], '2026-12-22T06:00:00Z', 'jp');
  assert.deepEqual([e.week, e.label], ['2026-12-27', '2027년 1월판']);
});

// ---------- 출처 ----------
test('http(s)가 아닌 주소, genrank.com, 구글 검색 주소는 출처가 아니다', () => {
  for (const bad of ['javascript:alert(1)', 'ftp://a.jp/', '', null, 'https://www.genrank.com/x', 'https://genrank.com', 'https://www.google.com/search?q=a', 'https://www.google.com/goto?url=a'])
    assert.equal(cleanUrl(bad), null, String(bad));
  assert.deepEqual(cleanUrl('https://www.a.jp/p?utm_source=openai'), { url: 'https://www.a.jp/p', domain: 'a.jp' });
  assert.equal(cleanUrl('https://a.jp/p?x=1&utm_source=o&utm_medium=m&y=2#t').url, 'https://a.jp/p?x=1&y=2#t');
  assert.equal(cleanUrl('https://notgenrank.com/a').domain, 'notgenrank.com');
});

const C = (url, title) => ({ url, domain: 'x', title, type: 'other' });
test('제품 바로 옆 링크만 그 제품의 출처가 된다', () => {
  const r = A('a', [E('1', 'いちばん'), E('2', 'にばん')], {
    response_text: [
      '全体の話です。([z.jp](https://z.jp/all))',
      '- **いちばん**：よい ([a.jp](https://a.jp/1?utm_source=openai))',
      '- にばん',
      '  - 特徴: [記事](https://b.jp/2)',
      '- いちばんとにばんの比較 ([c.jp](https://c.jp/3))',
      '- にばん ([d.jp](https://d.jp/not-cited))',
    ].join('\n'),
    citations: [C('https://z.jp/all', '全体'), C('https://a.jp/1', 'A記事'), C('https://b.jp/2', 'B記事'), C('https://c.jp/3', 'C記事')],
  });
  const m = linkSources(r);
  assert.deepEqual(m.get('1').map((s) => s.url), ['https://a.jp/1']);
  assert.deepEqual(m.get('2').map((s) => s.url), ['https://b.jp/2']);
});

test('제목 묶음은 다음 제목 전까지이고, 여러 제품이 섞이면 잇지 않는다', () => {
  const r = A('a', [E('1', 'いちばん'), E('2', 'にばん')], {
    response_text: '### いちばん\n説明 ([a.jp](https://a.jp/1))\n\n### にばん\nいちばんとの違い ([b.jp](https://b.jp/2))',
    citations: [C('https://a.jp/1', 'A'), C('https://b.jp/2', 'B')],
  });
  assert.deepEqual([...linkSources(r)].map(([id, s]) => [id, s.map((x) => x.url)]), [['1', ['https://a.jp/1']]]);
});

test('본문 링크가 없으면 페이지 제목에 긴 제품 이름이 통째로 있을 때만 잇는다', () => {
  const r = A('a', [E('1', '肌ラボ 極潤 ヒアルロン泡洗顔'), E('2', '明治')], {
    citations: [C('https://a.jp/1', '肌ラボ 極潤ヒアルロン泡洗顔 | ロート製薬'), C('https://b.jp/2', '明治神宮の歩き方'), C('https://c.jp/3', '洗顔料ランキング')],
  });
  const m = linkSources(r);
  assert.deepEqual([...m.keys()], ['1']);
  assert.deepEqual(m.get('1').map((s) => s.url), ['https://a.jp/1']);
});

test('긴 이름 안에 든 짧은 이름을 따로 세지 않는다', () => {
  const r = A('a', [E('1', 'Pasco'), E('2', 'Pasco「超熟」')], {
    response_text: '- Pasco 超熟 ([a.jp](https://a.jp/1))', citations: [C('https://a.jp/1', 'パン')],
  });
  assert.deepEqual([...linkSources(r).keys()], ['2']);
});

test('출처는 겹침 없이 최대 2개, 없으면 빈 배열', () => {
  const cite = (n) => A(`m${n}`, [E('1', 'いちばん')], {
    response_text: `- いちばん ([x](https://s${n}.jp/a))`, citations: [C(`https://s${n}.jp/a`, `記事${n}`)],
  });
  const it = build([Q('q1', [cite(1), { ...cite(1), model_id: 'm9' }, cite(2), cite(3)])]);
  assert.deepEqual(it.products[0].sources.map((s) => s.domain), ['s1.jp', 's2.jp']);
  assert.deepEqual(it.products[1].sources, []);
});

// ---------- 사람이 쓰는 파일 ----------
test('번역, 설명, 이유를 붙이고 없으면 null로 두고 목록에 남긴다', () => {
  const it = build([], {
    names: { いちばん: { ko: '첫째', kind: 'brand', what: '한 줄', drop: false } }, reasons: { cleansing: { いちばん: '이유' } },
  });
  assert.deepEqual([it.products[0].ko, it.products[0].kind, it.products[0].what, it.products[0].reason], ['첫째', 'brand', '한 줄', '이유']);
  assert.deepEqual([it.products[1].ko, it.products[1].kind, it.products[1].what, it.products[1].reason], [null, 'product', null, null]);
  assert.deepEqual(findMissing({ items: [it] }).names.map((n) => n.local), ['にばん', 'さんばん']);
});

// ---------- 전체 ----------
const LOCALS = Object.fromEntries(CONFIG.items.map((i) => [i.slug, {}]));
const base = { country: 'jp', config: CONFIG, locals: LOCALS, index: categories(['一', '二', '三']), ko: categories(['한국']) };

test('답변이 0개여도 45개 품목이 나온다', () => {
  const d = buildData(base);
  assert.deepEqual(validateData(d, LOCALS), []);
  assert.equal(d.items.length, 45);
  assert.ok(d.items.every((i) => !i.hasAnswers && i.products.every((p) => p.ais === null && p.aisTotal === null)));
});

test('한국·미국 지수에 분야가 없거나 비어 있으면 null', () => {
  const d = buildData({ ...base, ko: { categories: [] } });
  assert.equal(d.items[0].koTop, null);
});

test('한국어 1위는 현지어와 같은 주의 순위를 쓰고, 그 주 순위가 없으면 최신 순위를 쓴다', () => {
  const point = (week, id, rank) => ({ week_start: week, entity_id: id, rank });
  const one = { weeks: [{ week_start: '2026-12-20' }, { week_start: '2026-11-29' }], entities: ['가', '나', '다'].map((name) => ({ id: name, name, slug: name })), points: [point('2026-11-29', '나', 1), point('2026-11-29', '가', 2), point('2026-11-29', '다', 3), point('2026-12-20', '가', 1), point('2026-12-20', '나', 2), point('2026-12-20', '다', 3)] };
  const history = { items: Object.fromEntries(CONFIG.items.map((i) => [i.key, one])) }, ko = categories(['가', '나', '다']);
  const runs = (week) => ({ ja: [{ status: 'completed', week_start: week }], ko: [{ status: 'completed', week_start: '2026-12-20' }] });
  const same = buildData({ ...base, ko, history, runs: runs('2026-11-29') });
  assert.deepEqual([same.edition.koWeek, same.items[0].koTop, same.items[0].koLeaders], ['2026-11-29', '나', ['나', '가', '다']]);
  assert.deepEqual(same.items[0].koWeeks, [{ week: '2026-11-29', name: '나' }, { week: '2026-12-20', name: '가' }]);
  const late = buildData({ ...base, ko, history, runs: runs('2026-10-04') });
  assert.deepEqual([late.edition.koWeek, late.items[0].koTop], ['2026-12-20', '가 cleansing']);
  // 한국어 순위가 나중에 처음 생긴 품목은 비워 두고, 다른 품목은 같은 주로 계속 견준다.
  const young = { ...one, weeks: [{ week_start: '2026-12-20' }], points: one.points.filter((p) => p.week_start === '2026-12-20') };
  const mixed = buildData({ ...base, ko, history: { items: { ...history.items, [CONFIG.items[0].key]: young } }, runs: runs('2026-11-29') });
  assert.deepEqual([mixed.edition.koWeek, mixed.items[0].koTop, mixed.items[0].koWeeks, mixed.items[1].koTop], ['2026-11-29', null, [], '나']);
});

test('답변 560개를 섞어 넣어도 결과가 글자까지 같고 원문은 새지 않는다', () => {
  const results = Array.from({ length: 560 }, (_, n) => {
    const item = CONFIG.items[n % 45];
    const responses = Array.from({ length: 6 }, (_, m) => (n + m) % 7 === 0 ? EMPTY(`m${m}`) : A(`m${m}`, [
      E(`${item.key}-${(n + m) % 3}`, `${'一二三'[(n + m) % 3]} ${item.slug}`), E(`x${(n * m) % 11}`, `追加${(n * m) % 11}`, 2),
    ], { response_text: `ひみつの原文${n}` }));
    const r = Q(`q${n}`, responses);
    return { ...r, question: { ...r.question, categories: [item.key] } };
  });
  const text = JSON.stringify(buildData({ ...base, results }));
  const shuffled = results.map((r, i) => [(i * 211) % 560, { ...r, responses: [...r.responses].reverse() }]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
  assert.equal(JSON.stringify(buildData({ ...base, results: shuffled })), text);
  assert.ok(!text.includes('ひみつの原文'));
  const d = JSON.parse(text);
  assert.deepEqual(validateData(d, LOCALS), []);
  assert.ok(d.items.every((i) => i.hasAnswers));
});

test('import만 하면 파일을 쓰지 않고, 직접 실행하면 쓴다', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), '데이터-'));
  try {
    const web = path.join(dir, 'web'); const raw = path.join(dir, 'data', 'raw');
    for (const d of [path.join(web, 'scripts'), path.join(web, 'content', 'jp'), path.join(web, 'content', 'us'), path.join(raw, 'ja')]) fs.mkdirSync(d, { recursive: true });
    fs.copyFileSync(SCRIPT, path.join(web, 'scripts', 'build-data.mjs'));
    fs.writeFileSync(path.join(web, 'content', 'items.config.json'), JSON.stringify(CONFIG));
    fs.writeFileSync(path.join(web, 'content', 'jp', 'items.json'), JSON.stringify(LOCALS));
    fs.writeFileSync(path.join(web, 'content', 'us', 'items.json'), JSON.stringify({ cleansing: {} }));
    for (const [f, d] of [['categories_ja', base.index], ['categories_en', categories(['One'])], ['categories', base.ko]]) fs.writeFileSync(path.join(raw, `${f}.json`), JSON.stringify(d));
    fs.writeFileSync(path.join(raw, 'ja', 'questions.json'), JSON.stringify([{ slug: '답변이 아닌 파일' }]));
    const out = path.join(web, 'src', 'data', 'jp.json');

    await import(pathToFileURL(path.join(web, 'scripts', 'build-data.mjs')));
    assert.equal(fs.existsSync(out), false);

    execFileSync(process.execPath, [path.join(web, 'scripts', 'build-data.mjs')]);
    assert.equal(JSON.parse(fs.readFileSync(out, 'utf8')).items.length, 45);
    const us = JSON.parse(fs.readFileSync(out.replace('jp.json', 'us.json'), 'utf8'));
    assert.deepEqual([us.edition.country, us.items.map((i) => i.slug), us.chapters[0].items], ['us', ['cleansing'], ['cleansing']]);

    const file = (ts, week) => fs.writeFileSync(path.join(raw, 'ja', `a_${ts}.json`), JSON.stringify([Q('q1', [A('a', [])], { week_start: week })]));
    file(1000, '2026-11-29'); file(999, '2026-11-29');
    assert.equal(readResults(raw, 'jp').length, 2);
    assert.equal(readInputs('jp', web).results.length, 2);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('나라 목록에 없는 품목과 제품이 하나도 없는 품목은 빠지고, 이름을 바꿀 수 있다', () => {
  const [a, b] = CONFIG.items;
  const d = buildData({ ...base, country: 'us', locals: { [a.slug]: { name: '새 이름' }, [b.slug]: {} }, index: { categories: [{ key: a.key, leaders: [E('1', 'One')] }] } });
  assert.deepEqual(d.items.map((i) => [i.slug, i.name]), [[a.slug, '새 이름']]);
  assert.deepEqual(d.chapters.flatMap((c) => c.items), [a.slug]);
  assert.equal(d.edition.country, 'us');
  assert.equal(validateData(d, { [a.slug]: {}, [b.slug]: {} }).length, 1); // 다루기로 했는데 비어 버린 품목은 알려 준다
});

// ---------- 실제 생성물 ----------
const isStr = (v) => typeof v === 'string' && v.trim() !== '';
const strOrNull = (v) => v === null || isStr(v);
for (const country of ['jp', 'us']) {
  const OUT = path.join(WEB, 'src', 'data', `${country}.json`);
  const data = fs.existsSync(OUT) ? JSON.parse(fs.readFileSync(OUT, 'utf8')) : null;
  const need = { skip: data ? false : `${country}.json 이 없음. 먼저 node scripts/build-data.mjs` };
  const locals = data && JSON.parse(fs.readFileSync(path.join(WEB, 'content', country, 'items.json'), 'utf8'));

test(`${country}.json: 필드와 타입, 챕터 5개`, need, () => {
  assert.deepEqual(Object.keys(data), ['edition', 'chapters', 'items']);
  assert.deepEqual(Object.keys(data.edition), ['week', 'koWeek', 'label', 'country', 'source', 'got', 'ais', 'changes']);
  assert.equal(data.edition.source, 'GenRank.com');
  assert.match(data.edition.label, /^20\d\d년 (1?\d)월판$/);
  assert.equal(data.chapters.length, 5);
  assert.deepEqual(data.items.map((i) => i.slug), CONFIG.items.map((i) => i.slug).filter((s) => locals[s]));
  assert.deepEqual(validateData(data, locals), []);
  assert.equal(data.edition.country, country);
  for (const c of data.chapters) assert.deepEqual(Object.keys(c), ['id', 'name', 'color', 'tint', 'items']);
  for (const i of data.items) {
    assert.deepEqual(Object.keys(i), ['slug', 'key', 'name', 'chapter', 'hasAnswers', 'questions', 'byAi', 'products', 'skipped', 'koTop', 'koPage', 'koLeaders', 'koWeeks', 'localTop']);
    assert.equal(i.hasAnswers, i.questions.length > 0);
    for (const s of i.skipped) assert.ok([1, 2, 3].includes(s.rank) && isStr(s.ko) && !i.products.some((p) => p.rank === s.rank));
    assert.ok(strOrNull(i.koTop));
    for (const q of i.questions) {
      assert.ok(isStr(q.slug) && isStr(q.local) && strOrNull(q.ko) && q.aisTotal > 0);
      for (const k of q.picks) assert.ok(k.ais > 0 && k.ais <= q.aisTotal && i.products[k.at], `${i.slug} ${q.slug}`);
    }
    for (const p of i.products) {
      assert.deepEqual(Object.keys(p), ['rank', 'local', 'ko', 'kind', 'what', 'kr', 'ais', 'aisTotal', 'by', 'questionKo', 'question', 'page', 'reason', 'sources']);
      assert.ok([1, 2, 3, null].includes(p.rank) && isStr(p.local) && ['product', 'brand'].includes(p.kind));
      assert.ok([p.ko, p.what, p.questionKo, p.reason].every(strOrNull));
      assert.ok(p.ais === null ? p.aisTotal === null : Number.isInteger(p.ais) && p.ais <= p.aisTotal && p.aisTotal <= 6);
      assert.ok(p.sources.length <= 2);
      for (const s of p.sources) {
        assert.deepEqual(Object.keys(s), ['title', 'domain', 'url']);
        assert.ok(isStr(s.title) && isStr(s.domain) && /^https?:\/\//.test(s.url) && !/(^|\.)genrank\.com$/.test(s.domain));
      }
    }
  }
});

test(`${country}.json: 답변 원문 문장이 들어 있지 않다`, { skip: need.skip || (fs.existsSync(RAW) ? false : 'data/raw 가 없음') }, () => {
  const text = fs.readFileSync(OUT, 'utf8');
  const allowed = new Set(data.items.flatMap((i) => [...i.questions.map((q) => q.local), ...i.products.flatMap((p) => [p.local, ...p.sources.flatMap((s) => [s.title, s.url])])]));
  let checked = 0;
  for (const r of readResults(RAW, country)) for (const a of r.responses ?? []) {
    for (const s of String(a.response_text ?? '').split(/[。\n]/).map((x) => x.trim())) {
      if (s.length < 25 || allowed.has(s)) continue;
      checked++;
      assert.ok(!text.includes(JSON.stringify(s).slice(1, -1)), `원문이 들어감: ${s.slice(0, 40)}`);
    }
  }
  assert.ok(checked > 0 || readResults(RAW, country).length === 0);
});
}
