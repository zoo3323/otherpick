// data/raw 의 일본어 지수와 영어(북미) 지수, 답변을 읽어 src/data/jp.json, src/data/us.json 을 만든다. 네트워크와 .env 는 쓰지 않는다.
// local 은 현지어 원문(일본어 또는 영어), ko 는 한국어로 옮긴 말이다.
// 사용: node scripts/build-data.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const WEB = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const MAX_PRODUCTS = 5;
const MAX_SOURCES = 2;
/** 나라마다 읽을 파일. 새 나라는 여기에 한 줄, content/<나라>/ 폴더 하나면 된다. */
export const COUNTRIES = {
  jp: { index: 'categories_ja.json', answers: 'ja', samples: ['ja_cleansing_sample.json'] },
  us: { index: 'categories_en.json', answers: 'en', samples: [] },
};
const MIN_TITLE_MATCH = 8; // 출처 제목으로 이을 때 필요한 이름 길이. '明治' 같은 짧은 이름은 우연히 겹친다.

const cmp = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
const own = (o, k) => (o && Object.hasOwn(o, k) ? o[k] : undefined);

// ---------- 이름 ----------

/** 띄어쓰기, 전각·반각, 대소문자, 괄호·따옴표, 상표 기호 차이만 없앤다. 글자가 다르면 다른 제품으로 둔다. */
export function normalizeName(name) {
  return String(name ?? '')
    .replace(/[®™©]/g, '') // NFKC가 ™를 'TM'으로 바꾸기 전에 뺀다
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[\s\u200b\ufeff]+/g, '')
    .replace(/[()[\]{}「」『』【】〖〗〈〉《》"'“”‘’]/g, '');
}

/** content/<나라>/names.json 같은 표에서 표기가 조금 달라도 찾는다. 정확히 같은 이름이 먼저다. */
export function lookupByName(table, variants) {
  for (const v of variants) if (own(table, v) !== undefined) return table[v];
  const keys = new Set(variants.map(normalizeName));
  for (const k of Object.keys(table ?? {}).sort(cmp)) if (keys.has(normalizeName(k))) return table[k];
  return undefined;
}

// ---------- 답변 고르기 ----------

const responsesOf = (r) => r.responses ?? [];
const measuredAt = (r) => responsesOf(r).reduce((m, a) => (cmp(a.measured_at ?? '', m) > 0 ? a.measured_at : m), '');

/** 실제로 내용이 있는 답변만 남긴다. */
export const validResponses = (r) =>
  responsesOf(r).filter((a) => String(a.response_text ?? '').trim() !== '' && (a.status == null || a.status === 'ok'));

/** 같은 질문이 겹치면 측정 주, 측정 시각, 배열에서 뒤에 온 순서로 최신 하나만 남긴다. */
export function pickLatest(results) {
  const best = new Map();
  for (const r of results) {
    const slug = r?.question?.slug;
    if (!slug) continue;
    const old = best.get(slug);
    const order = old ? cmp(r.week_start ?? '', old.week_start ?? '') || cmp(measuredAt(r), measuredAt(old)) : 1;
    if (order >= 0) best.set(slug, r);
  }
  return [...best.values()].sort((a, b) => cmp(a.question.slug, b.question.slug));
}

// ---------- 출처 ----------

const stripUtm = (url) => {
  let prev;
  do {
    prev = url;
    url = url.replace(/([?&])utm_[a-z_]+=[^&#]*(&?)/i, (_, head, tail) => (tail ? head : ''));
  } while (url !== prev);
  return url;
};

/** 보여줘도 되는 출처면 { url, domain }, 아니면 null. 구글 검색 결과와 넘겨주기 주소는 읽을 수 있는 출처가 아니라서 뺀다. */
export function cleanUrl(raw) {
  let u;
  const url = stripUtm(String(raw ?? '').trim());
  try { u = new URL(url); } catch { return null; }
  if (u.protocol !== 'http:' && u.protocol !== 'https:') return null;
  const domain = u.hostname.replace(/^www\./, '');
  if (domain === 'genrank.com' || domain.endsWith('.genrank.com')) return null;
  if (/^(shopping\.)?google\.[a-z.]+$/.test(domain) && /^\/(search|goto|url|aclk|shopping)\b/.test(u.pathname)) return null;
  if (domain === 'vertexaisearch.cloud.google.com') return null;
  return { url, domain };
}

const urlKey = (url) => url.replace(/#.*$/, '').replace(/\/$/, '');
const LINK = /\]\((https?:\/\/[^\s)]+)[^)]*\)/g;
const readable = (text) => normalizeName(text.replace(LINK, ']').replace(/[*\\]/g, ''));

/** 글 안에 나온 제품 ID. 긴 이름부터 지워 가며 찾아 'Pasco 超熟'를 'Pasco'로도 세지 않게 한다. */
function mentioned(text, names) {
  let rest = readable(text);
  const found = new Set();
  for (const [norm, id] of names) {
    if (!rest.includes(norm)) continue;
    found.add(id);
    rest = rest.split(norm).join('\n');
  }
  return found;
}

/** 답변을 덩어리로 나눈다: 제목은 다음 제목 전까지, 그 밖의 줄은 더 들여 쓴 아랫줄까지. */
function blocksOf(text) {
  const lines = text.split(/\r?\n/);
  const indent = (l) => l.match(/^\s*/)[0].length;
  const isHeading = (l) => /^\s*#{1,6}\s/.test(l);
  return lines.flatMap((head, i) => {
    if (!head.trim()) return [];
    let end = i + 1;
    while (end < lines.length && !isHeading(lines[end])
      && (isHeading(head) || !lines[end].trim() || indent(lines[end]) > indent(head))) end++;
    return [{ start: i, end, head, body: lines.slice(i, end).join('\n') }];
  });
}

/**
 * 원문에는 제품과 출처를 잇는 칸이 없다(cells_4w.cited 는 늘 null).
 * 그래서 답변에 적힌 근거가 분명할 때만 잇는다.
 *   0: 제품 이름이 하나만 나오는 덩어리 안에 그 출처 링크가 붙어 있다. 다른 제품의 제목이나 항목 아래에 있으면 뺀다.
 *   1: 인용한 페이지 제목에 그 제품 이름이 통째로, 하나만 들어 있다.
 * 반환: Map(제품 ID => [{ title, domain, url, how }])
 */
export function linkSources(response, allEntities = response.entities ?? []) {
  const mine = new Set((response.entities ?? []).map((e) => e.id));
  const names = [...new Map([...allEntities, ...(response.entities ?? [])].map((e) => [normalizeName(e.name), e.id]))]
    .filter(([n]) => n)
    .sort((a, b) => b[0].length - a[0].length || cmp(a[0], b[0]));
  const cited = new Map();
  for (const c of response.citations ?? []) {
    const ok = cleanUrl(c.url);
    if (ok && !cited.has(urlKey(ok.url))) cited.set(urlKey(ok.url), { title: String(c.title ?? '').trim() || ok.domain, ...ok });
  }
  const out = new Map();
  const add = (id, key, how) => {
    if (!mine.has(id) || !cited.has(key)) return;
    if (!out.has(id)) out.set(id, new Map());
    if (!out.get(id).has(key)) out.get(id).set(key, { ...cited.get(key), how });
  };
  const blocks = blocksOf(String(response.response_text ?? '')).map((b) => ({ ...b, inHead: mentioned(b.head, names) }));
  for (const { start, body, inHead } of blocks) {
    if (inHead.size !== 1 || mentioned(body, names).size !== 1) continue;
    const [id] = inHead;
    if (blocks.some((up) => up.start < start && up.end > start && [...up.inHead].some((other) => other !== id))) continue;
    for (const [, url] of body.matchAll(LINK)) {
      const ok = cleanUrl(url);
      if (ok) add(id, urlKey(ok.url), 0);
    }
  }
  for (const [key, c] of cited) {
    const ids = [...mentioned(c.title, names)];
    if (ids.length === 1 && names.some(([n, id]) => id === ids[0] && n.length >= MIN_TITLE_MATCH && readable(c.title).includes(n))) add(ids[0], key, 1);
  }
  return new Map([...out].map(([id, m]) => [id, [...m.values()]]));
}

// ---------- 품목 하나 ----------

/** 엔티티 ID가 같거나 표기만 다른 이름을 한 묶음으로 만든다. 입력 순서와 상관없이 결과가 같다. */
function makeGroups(entities) {
  const parent = new Map();
  const find = (k) => {
    if (!parent.has(k)) parent.set(k, k);
    while (parent.get(k) !== k) k = parent.get(k);
    return k;
  };
  const keysOf = (e) => [e.id && `id:${e.id}`, normalizeName(e.name) && `n:${normalizeName(e.name)}`].filter(Boolean);
  for (const e of entities) {
    const [a, b] = keysOf(e).map(find);
    if (a && b && a !== b) parent.set(cmp(a, b) > 0 ? a : b, cmp(a, b) > 0 ? b : a);
  }
  return (e) => { const [k] = keysOf(e); return k && find(k); };
}

/** 묶음 하나를 가장 많은 AI가 부른 질문을 고른다. 같으면 답한 AI가 많은(더 박한) 쪽, 그다음 질문 slug 순. */
const betterAsk = (a, b) => b.ais - a.ais || b.aisTotal - a.aisTotal || cmp(a.slug, b.slug);

export function buildItem(item, { leaders = [], results = [], koTop = null, koPage = null, koLeaders = [], koWeeks = [], names = {}, questionsKo = {}, reasons = {} }) {
  const asked = results
    .map((r) => ({ q: r.question, entities: r.entities ?? [], answers: validResponses(r), nameOf: new Map((r.models ?? []).map((m) => [m.model_id, m.name])) }))
    .filter((x) => x.answers.length)
    .sort((a, b) => cmp(a.q.slug, b.q.slug));

  const groupOf = makeGroups([...leaders, ...asked.flatMap((x) => [...x.entities, ...x.answers.flatMap((a) => a.entities ?? [])])]);
  const groups = new Map();
  const group = (e) => {
    const k = groupOf(e);
    if (!k) return null;
    if (!groups.has(k)) groups.set(k, { rank: null, local: null, page: null, names: new Map(), asks: [], sources: new Map() });
    const g = groups.get(k);
    g.names.set(e.name, (g.names.get(e.name) ?? 0) + 1);
    g.page ??= e.slug ?? null; // GenRank.com 브랜드 페이지 주소에 들어가는 이름
    return g;
  };

  leaders.slice(0, 3).forEach((l, i) => {
    const g = group(l);
    if (g && g.rank === null) { g.rank = i + 1; g.local = l.name; g.page = l.slug ?? g.page; }
  });

  for (const { q, entities, answers, nameOf } of asked) {
    const aisTotal = new Set(answers.map((a) => a.model_id)).size;
    const asks = new Map();
    for (const a of answers) {
      const linked = linkSources(a, entities);
      const seen = new Set();
      for (const e of a.entities ?? []) {
        const g = group(e);
        if (!g) continue;
        if (!asks.has(g)) asks.set(g, { slug: q.slug, models: new Set(), ranks: [] });
        const ask = asks.get(g);
        ask.models.add(a.model_id);
        if (Number.isFinite(e.rank)) ask.ranks.push(e.rank);
        for (const s of linked.get(e.id) ?? []) {
          const key = urlKey(s.url);
          if (seen.has(key + '\n' + groupOf(e))) continue;
          seen.add(key + '\n' + groupOf(e));
          if (!g.sources.has(key)) g.sources.set(key, []);
          g.sources.get(key).push({ ...s, slug: q.slug });
        }
      }
    }
    for (const [g, ask] of asks) {
      g.asks.push({
        slug: ask.slug, ais: ask.models.size, aisTotal, by: [...ask.models].map((id) => nameOf.get(id) ?? id).sort(cmp),
        meanRank: ask.ranks.length ? ask.ranks.reduce((x, y) => x + y, 0) / ask.ranks.length : Infinity,
      });
    }
  }

  const list = [];
  const skipped = []; // 순위에는 있지만 매장에서 살 수 없어 뺀 것
  for (const g of groups.values()) {
    const byCount = [...g.names].sort((a, b) => b[1] - a[1] || cmp(a[0], b[0])).map(([n]) => n);
    g.local ??= byCount[0];
    g.variants = [g.local, ...byCount.filter((n) => n !== g.local)];
    if (g.rank === null && !g.asks.length) continue; // 질문 목록에만 있고 아무도 부르지 않은 이름
    const word = lookupByName(names, g.variants);
    if (g.variants.some((v) => own(names, v)?.drop === true) || word?.drop === true) {
      if (g.rank !== null) skipped.push({ rank: g.rank, ko: word?.ko ?? g.local });
      continue;
    }
    g.asks.sort(betterAsk);
    list.push(g);
  }
  // 순위 밖 제품은 한 질문에서 부른 AI 수, 나온 질문 수, 답변 안 평균 순서, 이름 순으로 줄 세운다.
  const extraOrder = (a, b) => b.asks[0].ais - a.asks[0].ais || b.asks.length - a.asks.length
    || (a.asks[0].meanRank === b.asks[0].meanRank ? 0 : a.asks[0].meanRank - b.asks[0].meanRank) || cmp(a.local, b.local);
  const ranked = list.filter((g) => g.rank !== null).sort((a, b) => a.rank - b.rank);
  const extra = list.filter((g) => g.rank === null).sort(extraOrder);

  const picked = [...ranked, ...extra].slice(0, MAX_PRODUCTS);
  const products = picked.map((g) => {
    const word = lookupByName(names, g.variants);
    const ask = g.asks[0];
    const sources = [...g.sources.values()]
      .map((hits) => {
        const best = [...hits].sort((a, b) => a.how - b.how || cmp(a.slug, b.slug) || cmp(a.title, b.title) || cmp(a.url, b.url))[0];
        return { ...best, here: hits.some((h) => h.slug === ask.slug), hits: hits.length };
      })
      .sort((a, b) => a.how - b.how || b.here - a.here || b.hits - a.hits || cmp(a.url, b.url))
      .slice(0, MAX_SOURCES)
      .map(({ title, domain, url }) => ({ title, domain, url }));
    return {
      rank: g.rank,
      local: word?.full ?? g.local, // full: 원문에 브랜드가 빠져 있어 사람이 채운 이름
      ko: word?.ko ?? null,
      kind: word?.kind === 'brand' ? 'brand' : 'product',
      what: word?.what ?? null,
      kr: word?.kr === true,
      ais: ask?.ais ?? null,
      aisTotal: ask?.aisTotal ?? null,
      by: ask?.by ?? [],
      questionKo: (ask && own(questionsKo, ask.slug)) ?? null,
      question: ask?.slug ?? null,
      page: g.page,
      reason: lookupByName(own(reasons, item.slug), g.variants) ?? null,
      sources,
    };
  });

  return {
    slug: item.slug, key: item.key, name: item.name, chapter: item.chapter,
    hasAnswers: asked.length > 0,
    questions: asked.map(({ q, answers }) => ({
      slug: q.slug, local: q.text, ko: own(questionsKo, q.slug) ?? null, aisTotal: new Set(answers.map((a) => a.model_id)).size,
      // 화면에 싣는 제품 가운데 이 질문에서 추천받은 것만 남긴다.
      picks: picked.map((g, at) => { const a = g.asks.find((x) => x.slug === q.slug); return { at, ais: a?.ais ?? 0, by: a?.by ?? [] }; }).filter((x) => x.ais).sort((a, b) => b.ais - a.ais || a.at - b.at),
    })),
    byAi: byAi(asked, picked), products, skipped: skipped.sort((a, b) => a.rank - b.rank), koTop, koPage, koLeaders, koWeeks, localTop: leaders[0]?.name ?? null,
  };
}

/** AI마다 이 품목 질문에서 가장 많이 추천한 제품. 화면에 싣는 제품(picked) 안에서만 센다. 하나도 없으면 at 은 null. */
function byAi(asked, picked) {
  const total = new Map();
  for (const { answers, nameOf } of asked) for (const id of new Set(answers.map((a) => a.model_id))) { const n = nameOf.get(id) ?? id; total.set(n, (total.get(n) ?? 0) + 1); }
  return [...total].sort((a, b) => cmp(a[0], b[0])).map(([ai, of]) => {
    const counts = picked.map((g, at) => ({ at, n: g.asks.filter((x) => x.by.includes(ai)).length })).filter((x) => x.n).sort((a, b) => b.n - a.n || a.at - b.at);
    return { ai, at: counts[0]?.at ?? null, n: counts[0]?.n ?? 0, of };
  });
}

// ---------- 전체 ----------

/** 답변의 측정 주와 달. 답변이 없으면 주는 null, 달은 지수를 받은 날로 정한다. 달은 한국·일본 시각 기준. */
export function buildEdition(results, generatedAt, country, runs = {}) {
  const answered = results.filter((r) => validResponses(r).length);
  const answerWeek = answered.reduce((m, r) => (cmp(r.week_start ?? '', m ?? '') > 0 ? r.week_start : m), null);
  const week = lastWeek(runs[COUNTRIES[country]?.answers]) ?? answerWeek;
  const at = answered.filter((r) => r.week_start === answerWeek).map(measuredAt).sort(cmp).at(-1) || generatedAt;
  const d = new Date(Date.parse(at) + 9 * 3600e3);
  const label = Number.isNaN(d.getTime()) ? null : `${d.getUTCFullYear()}년 ${d.getUTCMonth() + 1}월판`;
  return { week, koWeek: lastWeek(runs.ko), label, country, source: 'GenRank.com' };
}

/** 한 품목의 주별 순위(GET /categories/{key}/history)에서 그 주의 1~3위. 하나라도 빠졌으면 null. */
export function leadersAt(history, week) {
  const nameOf = new Map((history?.entities ?? []).map((e) => [e.id, e]));
  const top = (history?.points ?? []).filter((p) => p.week_start === week && p.rank <= 3).sort((a, b) => a.rank - b.rank);
  if (top.map((p) => p.rank).join() !== '1,2,3' || top.some((p) => !nameOf.has(p.entity_id))) return null;
  return top.map((p) => ({ name: nameOf.get(p.entity_id).name, slug: nameOf.get(p.entity_id).slug }));
}
/** 주마다 한국어 1위였던 이름. 오래된 주부터. */
const topsByWeek = (history) => (history?.weeks ?? []).map((w) => ({ week: w.week_start, name: leadersAt(history, w.week_start)?.[0].name })).filter((x) => x.name).sort((a, b) => cmp(a.week, b.week));

/** GET /runs 응답에서 측정이 끝난 마지막 주. 없으면 null. */
export const lastWeek = (runs = []) => runs.filter((r) => r.status === 'completed' && (r.scope ?? 'national') === 'national').map((r) => r.week_start).sort(cmp).at(-1) ?? null;

/**
 * 한 나라의 입력을 받아 화면 데이터를 돌려주는 순수 함수. 파일은 건드리지 않는다.
 * locals: 이 나라에서 다루는 품목 { slug: { name? } }. 이름을 붙이면 품목 이름을 바꾼다. 제품이 하나도 없는 품목은 뺀다.
 */
export function buildData({ country, config, locals, index, ko, history = null, results = [], names = {}, questionsKo = {}, reasons = {}, runs = {} }) {
  const byKey = (file) => new Map((file?.categories ?? []).map((c) => [c.key, c.leaders ?? []]));
  const [here, korea] = [index, ko].map(byKey);
  const latest = pickLatest(results);
  const edition = buildEdition(latest, index?.meta?.generated_at, country, runs);
  // 언어 차이만 보려고 한국어도 현지어와 같은 주의 순위를 쓴다. 한 품목이라도 그 주 순위가 없으면 모두 최신 순위를 쓴다.
  const mine = config.items.filter((item) => own(locals, item.slug) && korea.get(item.key)?.length);
  // 한국어 순위가 그 주보다 나중에 처음 생긴 품목은 견줄 값이 원래 없던 것이라, 다른 품목의 비교를 막지 않고 비워 둔다.
  const born = (key) => (history?.items?.[key]?.weeks ?? []).map((w) => w.week_start).sort(cmp)[0] ?? null;
  const newborn = (key) => Boolean(edition.week && born(key) && cmp(born(key), edition.week) > 0);
  const old = mine.filter((item) => !newborn(item.key));
  const sameWeek = edition.week && history && old.length > 0 && old.every((item) => leadersAt(history.items?.[item.key], edition.week));
  const koOf = (key) => (sameWeek ? leadersAt(history.items?.[key], edition.week) : korea.get(key)?.slice(0, 3)) ?? [];
  const items = config.items
    .filter((item) => own(locals, item.slug))
    .map((item) => buildItem({ ...item, name: locals[item.slug].name ?? item.name }, {
      leaders: here.get(item.key) ?? [],
      results: latest.filter((r) => (r.question.categories ?? []).includes(item.key)),
      koTop: koOf(item.key)[0]?.name ?? null, koPage: koOf(item.key)[0]?.slug ?? null, koLeaders: koOf(item.key).map((x) => x.name), koWeeks: sameWeek && newborn(item.key) ? [] : topsByWeek(history?.items?.[item.key]), names, questionsKo, reasons,
    }))
    .filter((item) => item.products.length);
  const slugs = new Set(items.map((i) => i.slug));
  return {
    edition: {
      ...edition, got: index?.meta?.generated_at ? new Date(Date.parse(index.meta.generated_at) + 9 * 3600e3).toISOString().slice(0, 10) : null, koWeek: sameWeek ? edition.week : edition.koWeek,
      ais: [...new Set(latest.flatMap((r) => (r.models ?? []).map((m) => m.name)))].sort(cmp),
    },
    chapters: config.chapters.map((c) => ({ id: c.id, name: c.name, color: c.color, tint: c.tint, items: c.items.filter((x) => slugs.has(x)) })),
    items,
  };
}

/** 전에 만든 데이터와 견주어 1위가 바뀐 품목. 측정 주가 같으면 전에 적어 둔 것을 그대로 둔다. */
export function findChanges(before, after) {
  if (!before?.edition?.week || !after.edition.week || before.edition.week > after.edition.week) return null;
  if (before.edition.week === after.edition.week) return before.edition.changes ?? null;
  const was = new Map(before.items.map((i) => [i.slug, i]));
  const rows = after.items.filter((i) => was.get(i.slug)?.localTop && i.localTop && was.get(i.slug).localTop !== i.localTop);
  return { since: before.edition.week, slugs: rows.map((i) => i.slug) };
}

/** 규칙서와 어긋난 곳을 글로 모아 돌려준다. 비어 있으면 정상. */
export function validateData(data, locals) {
  const errors = [];
  const check = (ok, msg) => { if (!ok) errors.push(msg); };
  const slugs = data.items.map((i) => i.slug);
  const empty = Object.keys(locals).filter((s) => !slugs.includes(s));
  check(!empty.length, `보여줄 제품이 없는 품목: ${empty.join(', ')}`);
  check(new Set(slugs).size === slugs.length, '품목 slug 중복');
  const inChapters = data.chapters.flatMap((c) => c.items.map((s) => `${c.id}/${s}`)).sort(cmp);
  check(inChapters.join() === data.items.map((i) => `${i.chapter}/${i.slug}`).sort(cmp).join(), '챕터 목록과 품목이 다름');
  for (const i of data.items) {
    check(i.products.length >= 1 && i.products.length <= MAX_PRODUCTS, `${i.slug}: 제품 ${i.products.length}개`);
    const ranks = i.products.map((p) => p.rank ?? 99);
    check(ranks.every((r, n) => n === 0 || r > ranks[n - 1] || (r === 99 && ranks[n - 1] === 99)), `${i.slug}: 순위 순서`);
    for (const p of i.products) {
      check((p.ais === null) === (p.aisTotal === null) && (p.ais === null || (p.ais >= 1 && p.ais <= p.aisTotal)), `${i.slug}/${p.local}: AI 수`);
      check(p.sources.length <= MAX_SOURCES && p.sources.every((s) => cleanUrl(s.url)), `${i.slug}/${p.local}: 출처`);
    }
  }
  return errors;
}

export function findMissing(data) {
  return {
    names: data.items.flatMap((i) => i.products.filter((p) => p.ko === null).map((p) => ({ slug: i.slug, local: p.local }))),
    questions: data.items.flatMap((i) => i.questions.filter((q) => q.ko === null && q.picks.length).map((q) => ({ slug: i.slug, local: q.local }))),
  };
}

// ---------- 파일 ----------

const readJson = (file) => {
  try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch (e) { throw new Error(`${file} 을 읽지 못함: ${e.message}`); }
};
const readOptional = (file, fallback) => (fs.existsSync(file) ? readJson(file) : fallback);

/** 시험 조회 파일을 먼저, 수집 파일을 받은 시각 순으로 읽는다. 같은 주면 나중 것이 이긴다. questions.json 은 답변이 아니라서 읽지 않는다. */
export function readResults(raw, country) {
  const { answers, samples } = COUNTRIES[country];
  const dir = path.join(raw, answers);
  const files = fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => /^a_.*\.json$/.test(f)) : [];
  files.sort((a, b) => (parseInt(a.slice(2), 10) || 0) - (parseInt(b.slice(2), 10) || 0) || cmp(a, b));
  const list = (j) => (Array.isArray(j) ? j : j.results ?? []);
  return [
    ...samples.flatMap((f) => list(readOptional(path.join(raw, f), []))),
    ...files.flatMap((f) => list(readJson(path.join(dir, f)))),
  ];
}

export function readInputs(country, web = WEB) {
  const raw = path.join(web, '..', 'data', 'raw');
  const content = (...f) => path.join(web, 'content', ...f);
  return {
    country,
    config: readJson(content('items.config.json')),
    locals: readJson(content(country, 'items.json')),
    index: readJson(path.join(raw, COUNTRIES[country].index)),
    ko: readJson(path.join(raw, 'categories.json')),
    results: readResults(raw, country),
    names: readOptional(content(country, 'names.json'), {}),
    questionsKo: readOptional(content(country, 'questions.ko.json'), {}),
    reasons: readOptional(content(country, 'reasons.json'), {}),
    runs: readOptional(path.join(raw, 'runs.json'), {}),
    history: readOptional(path.join(raw, 'ko', 'history.json'), null),
  };
}

function main() {
  let failed = false;
  for (const country of Object.keys(COUNTRIES)) {
    const input = readInputs(country);
    const data = buildData(input);
    const errors = validateData(data, input.locals);
    if (errors.length) {
      console.error(`${country}.json 을 쓰지 않았습니다. 규칙에 맞지 않는 곳:\n` + errors.map((e) => '- ' + e).join('\n'));
      failed = true;
      continue;
    }
    const out = path.join(WEB, 'src', 'data', `${country}.json`);
    fs.mkdirSync(path.dirname(out), { recursive: true });
    data.edition.changes = findChanges(readOptional(out, null), data);
    fs.writeFileSync(out, JSON.stringify(data, null, 2) + '\n');
    report(country, data, input);
  }
  if (failed) process.exit(1);
  reportStale();
}

/** 사람이 적은 짝(ko-known)이 새 데이터와 어긋나면 알린다. 어긋난 것은 화면에 쓰지 않으니 멈추지는 않는다. */
function reportStale() {
  const at = (f) => path.join(WEB, f), items = Object.fromEntries(Object.keys(COUNTRIES).map((c) => [c, readJson(at(`src/data/${c}.json`)).items]));
  const find = (c, slug) => items[c].find((i) => i.slug === slug), stale = [];
  for (const [c, rows] of Object.entries(readOptional(at('content/ko-known.json'), {}))) if (items[c]) for (const [slug, list] of Object.entries(rows)) for (const r of list) {
    const i = find(c, slug);
    if (!i?.koLeaders.includes(r.ko) || !i.products.some((p) => p.local === r.local)) stale.push(`ko-known ${c}/${slug}: ${r.ko}`);
  }
  // 새로 1위가 된 이름은 나라를 적기 전까지 비교에서 빠진다.
  const made = readOptional(at('content/origin.json'), { brands: {} }).brands;
  for (const i of [...items.jp.flatMap((x) => [[x.slug, x.koTop], [x.slug, x.localTop]]), ...items.us.map((x) => [x.slug, x.localTop])]) if (i[1] && !made[i[1]]) stale.push(`origin ${i[0]}: ${i[1]}`);
  console.log(`\n다시 확인할 손글 ${stale.length}개`); for (const s of stale) console.log(`- ${s}`);
}

function report(country, data, input) {
  const products = data.items.flatMap((i) => i.products);
  const answered = data.items.filter((i) => i.hasAnswers);
  console.log(`\n[${country}] ${data.edition.label} (측정 주 ${data.edition.week ?? '없음'}), 품목 ${data.items.length}, 제품 ${products.length}`);
  console.log(`답변 있는 품목 ${answered.length}, 질문 ${answered.reduce((n, i) => n + i.questions.length, 0)}, 출처가 붙은 제품 ${products.filter((p) => p.sources.length).length}`);
  const weeks = [...new Set(pickLatest(input.results).map((r) => r.week_start))].sort(cmp);
  if (weeks.length > 1) console.log(`주의: 측정 주가 섞여 있음: ${weeks.join(', ')}`);
  const missing = findMissing(data);
  for (const [title, rows] of [['번역 빠진 이름', missing.names], ['번역 빠진 질문', missing.questions]]) {
    console.log(`${title} ${rows.length}개`);
    for (const r of rows) console.log(`- [${r.slug}] ${r.local}`);
  }
}

// 직접 실행했을 때만 파일을 쓴다. 한글 경로는 자모가 풀린 형태로 올 수 있어 맞춰서 비교한다.
const real = (p) => fs.realpathSync(p).normalize('NFC');
if (process.argv[1] && fs.existsSync(process.argv[1]) && real(process.argv[1]) === real(fileURLToPath(import.meta.url))) main();
