import jpData from '../data/jp.json';
import usData from '../data/us.json';
import koNames from '../../content/names.ko.json';
import jpItems from '../../content/jp/items.json';
import jpShelves from '../../content/jp/shelves.json';
import jpNotes from '../../content/jp/notes.json';
import jpMatch from '../../content/jp/ko-match.json';
import usItems from '../../content/us/items.json';
import usShelves from '../../content/us/shelves.json';
import usNotes from '../../content/us/notes.json';
import usMatch from '../../content/us/ko-match.json';
import origin from '../../content/origin.json';
import known from '../../content/ko-known.json';
import { COUNTRIES, OTHER } from './countries.js';
import { t } from './copy.js';
import { genrank } from './genrank.js';
import { nounOf, productId } from './product.js';
import { mixedText, sameUse, useOf } from './uses.js';

const files = import.meta.glob('../assets/items/*.png', { eager: true });
export const imageOf = Object.fromEntries(
  Object.entries(files).map(([path, mod]) => [path.split('/').pop().replace('.png', ''), mod.default]),
);
const DIFFERENT = t('diff.none');
/** 브랜드가 처음 나온 나라. 이번 데이터의 1위 이름과 똑같이 적힌 것만 안다. */
const madeIn = (name) => origin.brands[name] ?? null;
const placeOf = (code, ko = '') => {
  if (!code) return null;
  const now = Object.entries(origin.now).find(([brand]) => ko?.startsWith(brand))?.[1];
  return now ? t('origin.now', { country: origin.names[code], now }) : t('origin.brand', { country: origin.names[code] });
};

/** 한국어 1위가 바뀐 주만 남긴다. [{ from: 처음 1위가 된 주, to: 마지막 주, name }] */
function runsOf(weeks = []) {
  const runs = [];
  for (const { week, name } of weeks) { const last = runs.at(-1), ko = koNames[name] ?? name; if (last?.name === ko) last.to = week; else runs.push({ from: week, to: week, name: ko }); }
  return runs;
}

function makeBook(id, data, { locals, shelves, notes, match }) {
  const country = COUNTRIES[id];
  const chapterOf = Object.fromEntries(data.chapters.map((c) => [c.id, c]));
  // 한국어로 물은 1위와 같은 제품. 두 이름이 모두 이번 달 데이터와 같을 때만 인정한다.
  const sameAsKorea = (i) => {
    const m = match[i.slug];
    return m && m.ko === i.koTop ? i.products.find((p) => p.local === m.local) : undefined;
  };
  /** 한국어 순위에 있는 제품이 현지어 추천에도 있으면 그 짝. hit 은 1~3위일 때의 순위, seen 은 1~3위 밖이지만 답에 나왔을 때 그 질문. */
  const pairsOf = (i) => (i.koLeaders ?? []).map((ko, n) => {
    const m = n === 0 ? match[i.slug] : known[id][i.slug]?.find((x) => x.ko === ko);
    const twin = m && m.ko === ko ? i.products.find((p) => p.local === m.local) : null;
    // at: 대신 보여줄 제품. 짝이 있으면 그 짝, 없으면 쓰임이 같은 것 가운데 순위가 가장 높은 것.
    const name = koNames[ko] ?? ko, use = useOf(i.slug, name), other = i.products.findIndex((p) => sameUse(use, useOf(i.slug, p.ko)));
    return { ko: name, id: productId(ko), use, rank: n + 1, hit: twin?.rank ?? null, same: twin ? m.same : null, at: twin ? i.products.indexOf(twin) : other < 0 ? null : other, seen: twin && !twin.rank && twin.questionKo ? { ais: twin.ais, total: twin.aisTotal, question: twin.questionKo, href: `/${id}/q/${twin.question}/` } : null };
  });
  const versusOf = (i) => {
    const hit = sameAsKorea(i);
    if (!hit) return DIFFERENT;
    if (hit.rank !== 1) return hit.rank ? t('diff.rank', { tongue: country.tongue, rank: hit.rank }) : t('diff.seen', { tongue: country.tongue });
    return match[i.slug].same !== '제품' ? t('diff.brand') : t('diff.same');
  };
  const items = data.items.map((i) => {
    const { shelf: text, read } = locals[i.slug];
    const base = { text, read }, pairs = pairsOf(i);
    return {
      ...i,
      country: id, lang: country.lang, href: `/${id}/${i.slug}/`,
      shelf: base,
      color: chapterOf[i.chapter].color, tint: chapterOf[i.chapter].tint,
      koTop: i.koTop && (koNames[i.koTop] || i.koTop),
      from: genrank(country.lang, 'c', i.key),
      koFrom: genrank('ko', 'c', i.key),
      versus: versusOf(i), known: pairs,
      differs: versusOf(i) === DIFFERENT,
      koMade: madeIn(i.koTop), koPlace: placeOf(madeIn(i.koTop)), koRuns: runsOf(i.koWeeks),
      made: madeIn(i.localTop), place: i.products[0].rank === 1 ? placeOf(madeIn(i.localTop), i.products[0].ko) : null,
      byAi: i.byAi.map((a) => ({ ...a, p: a.at === null ? null : i.products[a.at] })),
      questions: i.questions.filter((q) => q.ko && q.picks.length).map((q) => ({ ...q, href: `/${id}/q/${q.slug}/`, from: genrank(country.lang, 'q', q.slug) })),
      note: notes.items[i.slug]?.text ?? null,
      products: i.products.map((p) => {
        const own = shelves[`${i.slug}/${p.local}`] ?? shelves[p.local], shelf = own ?? base;
        return {
          ...p, use: useOf(i.slug, p.ko), shelf, href: `/${id}/${i.slug}/${productId(p.page)}/`,
          from: p.page && genrank(country.lang, 'e', p.page),
          asked: p.question && p.questionKo ? `/${id}/q/${p.question}/` : null,
          askedFrom: p.question && genrank(country.lang, 'q', p.question),
          korea: (() => { const k = p.rank && pairs.find((x) => x.hit === p.rank); return k ? t(k.same !== '제품' ? 'item.koBrand' : 'item.koSame', { rank: k.rank }) : null; })(),
          noun: nounOf(id, i, p, { locals, shelves }), // 직원에게 물을 때 문장에 넣는 말
          note: notes.products[p.local]?.text ?? null,
          korean: p.kr ? t('item.korean') : null,
        };
      }),
    };
  });
  // 한국어로 물은 1위가 현지어 추천 1~3위 안에 없는 품목 수. 한국어 1위가 비어 있는 품목은 빼고 센다.
  const compared = data.items.filter((i) => i.koTop);
  return {
    ...country, edition: data.edition, chapters: data.chapters, items,
    bySlug: Object.fromEntries(items.map((i) => [i.slug, i])),
    diff: { total: compared.length, away: compared.filter((i) => !sameAsKorea(i)?.rank).length },
  };
}

export const books = {
  jp: makeBook('jp', jpData, { locals: jpItems, shelves: jpShelves, notes: jpNotes, match: jpMatch }),
  us: makeBook('us', usData, { locals: usItems, shelves: usShelves, notes: usNotes, match: usMatch }),
};
export const otherBook = (book) => books[OTHER[book.id]];
/** 데이터가 하나라도 바뀌면 달라지는 번호. 오프라인 저장분을 새로 받는 기준이다. */
const print = (s) => { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193) >>> 0; return h.toString(36); };
export const version = [...Object.values(books).map((b) => b.edition.week ?? b.edition.label), print(JSON.stringify([jpData, usData, koNames, jpNotes, usNotes]))].join('_');

/**
 * 세 언어에 모두 1위가 있는 품목을 한 줄씩 견준다. home 은 1위 브랜드가 그 언어를 쓰는 나라에서 처음 나왔는지.
 * 브랜드가 나온 나라를 아직 모르는 품목은 뺀다.
 */
const HOME = { ko: 'KR', jp: 'JP', us: 'US' };
export const compared = books.jp.items.flatMap((jp) => {
  const us = books.us.bySlug[jp.slug];
  if (!us || !jp.koMade || !jp.made || !us.made) return [];
  const cell = (id, name, made, href, from, dropped) => ({ id, name, made, place: placeOf(made, name), home: made === HOME[id], href, from, dropped });
  const topOf = (i) => [i.products[0].rank === 1 ? i.products[0].ko || i.products[0].local : i.skipped[0].ko, i.made, i.href, i.from, i.products[0].rank !== 1];
  const cells = [cell('ko', jp.koTop, jp.koMade, null, jp.koFrom, false), cell('jp', ...topOf(jp)), cell('us', ...topOf(us))];
  return [{ slug: jp.slug, name: jp.name, chapter: jp.chapter, color: jp.color, tint: jp.tint, near: Object.fromEntries([jp, us].map((i) => [i.country, i.known[0]?.hit ?? null])), mixed: mixedText(jp.slug, ['한국어', '일본어', '영어'].map((tongue, n) => [tongue, cells[n].name])), alike: cells.every((c) => sameUse(useOf(jp.slug, cells[0].name), useOf(jp.slug, c.name))), cells }];
});
export const homeCount = Object.fromEntries(['ko', 'jp', 'us'].map((id, n) => [id, compared.filter((r) => r.cells[n].home).length]));
/** 세 언어 1위의 종류가 다르면 그 까닭. 노선도 바로 아래에 적는다. */
export const mixedOf = (slug) => compared.find((r) => r.slug === slug)?.mixed ?? null;
/** 묶음마다 자기 나라 브랜드가 1위인 품목 수 [한국어, 일본어, 영어] */
export const byChapter = jpData.chapters.map((c) => { const rows = compared.filter((r) => r.chapter === c.id); return { id: c.id, name: c.name, color: c.color, tint: c.tint, rows, home: [0, 1, 2].map((n) => rows.filter((r) => r.cells[n].home).length) }; }).filter((c) => c.rows.length);
/** 한국어 1위가 현지어 1~3위에도 있는 품목 */
export const nearCount = Object.fromEntries(['jp', 'us'].map((id) => [id, compared.filter((r) => r.near[id]).length]));
/** 1위 제품의 종류까지 같은 품목만 다시 센 값 */
const alike = compared.filter((r) => r.alike);
export const strict = { total: alike.length, mixed: compared.length - alike.length, ...Object.fromEntries(['ko', 'jp', 'us'].map((id, n) => [id, alike.filter((r) => r.cells[n].home).length])) };
/** 첫머리가 이 이름인 브랜드를 자기 나라 브랜드로 세면 달라지는 값. 처음 나온 나라와 지금 회사가 다른 브랜드를 밝힐 때 쓴다. */
export const alsoHome = Object.keys(origin.now).map((brand) => ({ brand, now: origin.now[brand], jp: homeCount.jp + compared.filter((r) => !r.cells[1].home && r.cells[1].name?.startsWith(brand)).length })).filter((x) => x.jp > homeCount.jp);
/** 세 언어를 모두 같은 주에 측정했는지 */
export const sameWeek = books.jp.edition.koWeek === books.jp.edition.week && books.jp.edition.week === books.us.edition.week;
/** 가장 최근 한국어 측정에서 1위가 지난주와 달라진 품목. 이 언어만 매주 측정한다. */
const lastTwo = books.jp.items.filter((i) => i.koRuns.length && i.koWeeks.length > 1);
export const moved = { week: lastTwo[0]?.koWeeks.at(-1).week ?? null, before: lastTwo[0]?.koWeeks.at(-2).week ?? null, total: lastTwo.length, rows: lastTwo.filter((i) => i.koWeeks.at(-1).name !== i.koWeeks.at(-2).name).map((i) => ({ slug: i.slug, name: i.name, href: i.href, from: i.koFrom, color: i.color, tint: i.tint, was: koNames[i.koWeeks.at(-2).name] ?? i.koWeeks.at(-2).name, now: koNames[i.koWeeks.at(-1).name] ?? i.koWeeks.at(-1).name })) };
