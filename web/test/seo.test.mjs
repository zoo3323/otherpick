import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import {
  SITE_NAME, absolutizeJsonLd, bothNames, buildRobots, buildSitemap,
  homeSeo, isIndexable, itemSeo, jsonLdToHtml, pageSeo, topProduct,
} from '../src/lib/seo.js';
import { COUNTRIES } from '../src/lib/countries.js';
import { t } from '../src/lib/copy.js';

const SITE = 'https://example.com';
const edition = { week: '2026-11-29', label: '2026년 12월판', country: 'jp', source: 'GenRank.com' };
const jp = { ...COUNTRIES.jp, edition }, us = { ...COUNTRIES.us, edition };
const product = (extra = {}) => ({
  rank: 1, local: 'キュレル 潤浸保湿 泡洗顔料', ko: '큐렐 윤침보습 거품 세안제', kind: 'product', what: null,
  ais: 4, aisTotal: 6, questionKo: '세안제 추천해 줘', reason: null, sources: [], ...extra,
});
const item = (extra = {}) => ({
  slug: 'cleansing', key: 'products-beauty-cleansing', name: '클렌징', chapter: 'beauty', hasAnswers: true, questions: [],
  products: [product(), product({ rank: 2, local: 'ファンケル', ko: '판클', kind: 'brand' })], koTop: null, ...extra,
});
const BROKEN = /null|undefined|NaN|\(\)|\s{2}|—/;

function checkCommon(seo) {
  assert.deepEqual(Object.keys(seo).sort(), ['description', 'image', 'jsonLd', 'path', 'title']);
  assert.ok(seo.title.length >= 10 && seo.title.length <= 60, `제목 ${seo.title.length}자: ${seo.title}`);
  assert.ok(seo.description.length >= 20 && seo.description.length <= 160, `설명 ${seo.description.length}자: ${seo.description}`);
  assert.doesNotMatch(seo.title + seo.description, BROKEN);
  assert.match(seo.path, /^\/(.*\/)?$/);
  assert.match(seo.image, /^\/og\/[a-z-]+\.png$/);
}
function checkItem(seo, book = jp) {
  checkCommon(seo);
  assert.ok(seo.title.startsWith(`${book.name} `) && seo.title.includes('추천') && seo.title.endsWith(SITE_NAME));
  assert.ok(new RegExp(`${book.tongue}로 (AI에게 )?(물|질문)`).test(seo.description), seo.description);
}
const FORBIDDEN = new Set(['price', 'offers', 'availability', 'review', 'reviewRating', 'ratingValue', 'aggregateRating']);
function walk(node, visit) {
  if (Array.isArray(node)) return node.forEach((n) => walk(n, visit));
  if (node && typeof node === 'object') for (const [k, v] of Object.entries(node)) { visit(k, v); walk(v, visit); }
}
function checkJsonLd(jsonLd) {
  walk(jsonLd, (key, value) => {
    assert.ok(!FORBIDDEN.has(key), `쓰면 안 되는 필드 ${key}`);
    if (key === '@type') assert.ok(!/Review|Rating|Offer/.test(value), `쓰면 안 되는 종류 ${value}`);
    assert.notEqual(value, null, `${key}가 비어 있음`);
  });
}

test('홈: 출처를 밝히고 WebSite를 준다', () => {
  const seo = homeSeo(jp);
  checkCommon(seo);
  assert.equal(seo.path, '/');
  assert.ok(seo.title.includes(SITE_NAME) && seo.description.includes('일본어로') && seo.description.includes(t('seo.notSurvey')));
  assert.equal(seo.jsonLd['@type'], 'WebSite');
  checkJsonLd(seo.jsonLd);
});

test('품목: 1위의 두 이름, AI 수, 출처가 설명에 들어간다', () => {
  const seo = itemSeo(item(), jp);
  checkItem(seo);
  assert.equal(seo.title, `${t('seo.item.title', { country: '일본', item: '클렌징', tongue: '일본어' })} | ${SITE_NAME}`);
  for (const part of ['1위', '큐렐 윤침보습 거품 세안제', 'キュレル 潤浸保湿 泡洗顔料', 'AI 6개 중 4개', t('seo.notSurvey')]) {
    assert.ok(seo.description.includes(part), `${part} 없음: ${seo.description}`);
  }
  const types = seo.jsonLd['@graph'].map((n) => n['@type']);
  assert.deepEqual(types, ['ItemList', 'BreadcrumbList']);
  assert.equal(seo.jsonLd['@graph'][0].itemListElement.length, 2);
  checkJsonLd(seo.jsonLd);
});

test('빈 값이 있어도 문장이 깨지지 않는다', () => {
  const noAnswers = itemSeo(item({ hasAnswers: false, products: [product({ ais: null, aisTotal: null, questionKo: null })] }), jp);
  checkItem(noAnswers);
  assert.doesNotMatch(noAnswers.description, /개 중/);

  const noKorean = itemSeo(item({ products: [product({ ko: null })] }), jp);
  checkItem(noKorean);
  assert.ok(noKorean.description.includes('キュレル 潤浸保湿 泡洗顔料'));
  checkJsonLd(noKorean.jsonLd);

  for (const seo of [itemSeo(item({ products: [] }), jp), itemSeo(item({ products: undefined }), { ...COUNTRIES.jp })]) {
    checkItem(seo);
    assert.doesNotMatch(seo.description, /1위/);
    assert.deepEqual(seo.jsonLd['@graph'].map((n) => n['@type']), ['BreadcrumbList']);
  }
  assert.equal(bothNames({ local: 'SUNAO', ko: 'SUNAO' }), 'SUNAO');
});

test('1위가 빠진 품목은 1위라고 부르지 않는다', () => {
  const seo = itemSeo(item({ products: [product({ rank: 2 }), product({ rank: 3 })] }), jp);
  checkItem(seo);
  assert.doesNotMatch(seo.description, /1위/);
  assert.equal(topProduct(item({ products: [product({ rank: null, local: 'B' }), product({ local: 'A' })] })).local, 'A');
});

test('문구: 자리표시가 모두 채워지고, 쓰지 않기로 한 말투가 없다', () => {
  const read = (f) => JSON.parse(readFileSync(new URL(`../content/${f}.json`, import.meta.url), 'utf8'));
  const notes = ['jp', 'us'].flatMap((c) => Object.values(read(`${c}/notes`)).filter((g) => typeof g === 'object').flatMap((g) => Object.entries(g).map(([k, v]) => [`${c} ${k}`, v.text ?? v])));
  const all = [...Object.entries({ ...read('copy'), ...read('copy-ui') }), ...notes.filter(([, v]) => typeof v === 'string')];
  for (const [key, text] of all) {
    assert.ok(text.trim(), `${key}가 비어 있음`);
    assert.doesNotMatch(text, /—|!|(?<!필)요(?=[\s.,?!)”’"]|$)|\p{Extended_Pictographic}/u, `${key}: ${text}`);
  }
  assert.throws(() => t('home.stat', {}));
  assert.throws(() => t('없는.문구'));
});

test('이름이 아주 길어도 설명은 160자를 넘지 않고 출처가 남는다', () => {
  checkItem(itemSeo(item({ products: [product({ local: 'AQUA SAVON 大好きなせっけんの香り オードトワレ', ko: '아쿠아 사봉 정말 좋아하는 비누 향 오드투왈렛' })] }), jp));
});

test('다른 쪽: 이름은 한 번만 붙고 설명이 비면 채운다', () => {
  assert.equal(pageSeo({ title: '데이터 설명', description: 'x', path: '/about/' }).title, `데이터 설명 | ${SITE_NAME}`);
  assert.equal(pageSeo({ title: SITE_NAME, path: '/' }).title, SITE_NAME);
  checkCommon(pageSeo({ title: '데이터 설명', path: '/about/' }));
  assert.equal(isIndexable('/about/'), true);
  assert.equal(isIndexable('/jp/cleansing/'), true);
  for (const path of ['/list/', '/404', '/404/', '/404.html']) assert.equal(isIndexable(path), false);
});

test('JSON-LD: 태그를 끊을 수 없고, 되읽으면 같고, 주소는 절대 주소다', () => {
  const nasty = '</script><script>alert(1)</script>';
  const { jsonLd } = itemSeo(item({ products: [product({ local: nasty })] }), jp);
  const html = jsonLdToHtml(absolutizeJsonLd(jsonLd, SITE));
  assert.ok(!html.includes('<'));
  const parsed = JSON.parse(html);
  assert.equal(parsed['@graph'][0].itemListElement[0].name, nasty);
  assert.equal(parsed['@graph'][0].url, `${SITE}/jp/cleansing/`);
  assert.deepEqual(parsed['@graph'][1].itemListElement.map((x) => x.item), [`${SITE}/`, `${SITE}/jp/cleansing/`]);
});

test('sitemap과 robots', () => {
  const xml = buildSitemap([{ ...jp, items: [item(), item({ slug: 'toner' })] }, { ...us, items: [item()] }], SITE);
  const locs = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  assert.deepEqual(locs, ['/', '/jp/cleansing/', '/jp/toner/', '/us/', '/us/cleansing/', '/shelf/', '/us/shelf/', '/diff/', '/ai/', '/my/', '/about/'].map((p) => SITE + p));
  assert.ok(buildRobots(SITE).includes(`Sitemap: ${SITE}/sitemap.xml`));
});

test('미국: 주소, 제목, 공유 그림이 일본과 섞이지 않는다', () => {
  const home = homeSeo(us);
  checkCommon(home);
  assert.equal(home.path, '/us/');
  assert.equal(home.image, '/og/home-us.png');
  assert.equal(home.jsonLd.url, '/us/');
  const seo = itemSeo(item({ products: [product({ local: 'CeraVe Hydrating Cleanser', ko: '세라비 하이드레이팅 클렌저' })] }), us);
  checkItem(seo, us);
  assert.equal(seo.path, '/us/cleansing/');
  assert.equal(seo.image, '/og/us-cleansing.png');
  assert.doesNotMatch(JSON.stringify(seo), /일본|jp/);
  assert.equal(seo.jsonLd['@graph'][1].itemListElement[0].item, '/us/');
});

for (const country of [jp, us]) {
  const real = new URL(`../src/data/${country.id}.json`, import.meta.url);
  test(`실제 데이터의 모든 품목: ${country.name}`, { skip: !existsSync(real) && '데이터 파일이 아직 없음' }, () => {
    const data = JSON.parse(readFileSync(real, 'utf8'));
    const titles = new Set();
    for (const it of data.items) {
      const seo = itemSeo(it, { ...country, edition: data.edition });
      checkItem(seo, country);
      checkJsonLd(seo.jsonLd);
      titles.add(seo.title);
      assert.ok(existsSync(new URL(`../public${seo.image}`, import.meta.url)), `공유 그림 없음 ${seo.image}`);
    }
    assert.equal(titles.size, data.items.length);
  });
}
