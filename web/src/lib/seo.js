// 검색·공유에 쓰는 글과 구조화 데이터. 브라우저 없이 Node에서도 그대로 돈다.
import { t } from './copy.js';
import facts from '../../content/jp/answer-facts.json' with { type: 'json' };
export const SITE_NAME = t('site.name');
export const THEME_COLOR = '#FFFFFF';

const DESCRIPTION_MAX = 160;
const NOT_A_SURVEY = t('seo.notSurvey');

const clean = (value) => String(value ?? '').replace(/\s+/g, ' ').trim();

/** 화면에서 가장 앞에 둘 제품. 이름 정리 과정에서 1위가 빠졌으면 남은 첫 제품이고, 그때는 "1위"라고 부르지 않는다. */
export function topProduct(item) {
  const products = (item?.products ?? []).filter((p) => clean(p?.local) || clean(p?.ko));
  return products.find((p) => p.rank === 1) ?? products[0] ?? null;
}

/** "큐렐 거품 세안제(キュレル 泡洗顔料)". 한쪽이 없거나 같으면 하나만. */
export function bothNames(product) {
  const local = clean(product?.local);
  const ko = clean(product?.ko);
  if (!ko || ko === local) return local;
  return local ? `${ko}(${local})` : ko;
}

// 길면 뒤 문장부터 뺀다. 문장 중간에서 자르지 않는다.
function joinWithin(sentences, max = DESCRIPTION_MAX) {
  let out = '';
  for (const sentence of sentences.filter(Boolean)) {
    const next = out ? `${out} ${sentence}` : sentence;
    if (out && next.length > max) break;
    out = next;
  }
  return out;
}

export function homeSeo(book) {
  const description = joinWithin([
    t('seo.home.1', { country: book.name, tongue: book.tongue }),
    book.id === 'jp' && t('seo.home.fact', { tongue: book.tongue, answers: facts.answers, color: facts.color.length }), // 세어 본 것은 일본어 답뿐이다
    t('seo.home.2', { country: book.name, tongue: book.tongue }),
    NOT_A_SURVEY,
  ]);
  return {
    title: `${t('seo.home.title', { country: book.name, tongue: book.tongue })} | ${SITE_NAME}`,
    description,
    path: book.home,
    image: book.home === '/' ? '/og/home.png' : `/og/home-${book.id}.png`,
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'WebSite',
      name: SITE_NAME,
      url: book.home,
      inLanguage: 'ko',
      description,
    },
  };
}

/** book 은 나라 하나의 { id, name, home, tongue, edition } */
export function itemSeo(item, book) {
  const { edition } = book;
  const words = { country: book.name, tongue: book.tongue, item: item.name };
  const listName = t('seo.list.name', words);
  const path = `/${book.id}/${item.slug}/`;
  const top = topProduct(item);
  const lead = !top ? t('seo.item.none', words) : t(top.rank === 1 ? 'seo.item.first' : 'seo.item.other', { ...words, name: bothNames(top) });
  const counted = top && top.ais > 0 && top.aisTotal > 0;

  const description = joinWithin([
    lead,
    counted ? t('seo.item.votes', { total: top.aisTotal, ais: top.ais }) : null,
    NOT_A_SURVEY,
    edition?.label ? t('seo.source', { label: edition.label }) : null,
  ]);

  const products = (item.products ?? []).filter((p) => clean(p?.local) || clean(p?.ko));
  const graph = [];
  if (products.length) {
    graph.push({
      '@type': 'ItemList',
      name: listName,
      description: joinWithin([`${listName}.`, NOT_A_SURVEY, edition?.label ? t('seo.source', { label: edition.label }) : null]),
      url: path,
      numberOfItems: products.length,
      itemListElement: products.map((p, i) => {
        const name = clean(p.local) || clean(p.ko);
        const ko = clean(p.ko);
        return { '@type': 'ListItem', position: i + 1, name, ...(ko && ko !== name ? { alternateName: ko } : {}) };
      }),
    });
  }
  graph.push({
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: SITE_NAME, item: book.home },
      { '@type': 'ListItem', position: 2, name: item.name, item: path },
    ],
  });

  return {
    title: `${t('seo.item.title', words)} | ${SITE_NAME}`,
    description,
    path,
    image: `/og/${book.id}-${item.slug}.png`,
    jsonLd: { '@context': 'https://schema.org', '@graph': graph },
  };
}

/** 제품 하나. 공유 그림은 직원에게 보여줄 이름 그대로다. */
export function productSeo(p, item, book) {
  const words = { country: book.name, tongue: book.tongue, item: item.name, name: clean(p.ko) || clean(p.local) };
  const path = p.href, twice = (book.items ?? []).flatMap((i) => i.products).filter((x) => (clean(x.ko) || clean(x.local)) === words.name).length > 1;
  return {
    // 같은 브랜드가 여러 품목에 있으면 품목 이름을 붙여 제목이 겹치지 않게 한다.
    title: `${twice ? `${item.name} ` : ''}${t('seo.product.title', words)} | ${SITE_NAME}`,
    description: joinWithin([
      t('seo.product.1', { ...words, local: clean(p.local) }),
      p.what ? `${clean(p.what)}.` : null,
      p.rank ? t('seo.product.rank', { ...words, rank: p.rank }) : null,
      NOT_A_SURVEY,
    ]),
    path,
    image: `/og/p/${path.split('/').filter(Boolean).join('-')}.png`,
    jsonLd: { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [[SITE_NAME, book.home], [item.name, item.href], [words.name, path]].map(([name, at], i) => ({ '@type': 'ListItem', position: i + 1, name, item: at })) },
  };
}

/** 질문 하나. rows: [{ p, ais }] */
export function questionSeo(q, rows, item, book) {
  const words = { tongue: book.tongue, question: q.ko, total: q.aisTotal };
  return {
    title: `${t('seo.question.title', words)} | ${SITE_NAME}`,
    description: joinWithin([t('seo.question.1', words), rows[0] ? t('seo.question.top', { name: rows[0].p.ko || rows[0].p.local, ais: rows[0].ais, total: q.aisTotal }) : null, NOT_A_SURVEY]),
    path: q.href,
    image: `/og/q/${book.id}-${q.slug}.png`,
    jsonLd: null,
  };
}

export function pageSeo({ title, description, path, image = '/og/home.png' }) {
  const name = clean(title);
  return {
    title: !name ? SITE_NAME : name.includes(SITE_NAME) ? name : `${name} | ${SITE_NAME}`,
    description: clean(description) || t('seo.default'),
    path,
    image,
    jsonLd: null,
  };
}

/** 개인 목록과 404는 검색에 내보내지 않는다. */
export const isIndexable = (path) => !/^\/(list|404)(\/|\.html|$)/.test(path ?? '/');

const URL_KEYS = new Set(['url', 'item', 'image', '@id']);
/** jsonLd 안의 "/"로 시작하는 주소를 배포 주소로 바꾼다. */
export function absolutizeJsonLd(value, site) {
  if (Array.isArray(value)) return value.map((v) => absolutizeJsonLd(v, site));
  if (!value || typeof value !== 'object') return value;
  return Object.fromEntries(Object.entries(value).map(([key, v]) => [
    key,
    URL_KEYS.has(key) && typeof v === 'string' && v.startsWith('/') ? new URL(v, site).href : absolutizeJsonLd(v, site),
  ]));
}

/** <script> 안에 넣어도 태그가 끝나지 않는 JSON 문자열. */
export const jsonLdToHtml = (value) => JSON.stringify(value).replace(/</g, '\\u003c');

const escapeXml = (s) => String(s).replace(/[<>&'"]/g, (c) => `&#${c.charCodeAt(0)};`);

/** 제품과 질문의 주소 */
const extrasOf = (b) => [...new Set(b.items.flatMap((i) => [...(i.products ?? []), ...(i.questions ?? [])].map((x) => x.href).filter(Boolean)))];

export function buildSitemap(books, site) {
  const dateOf = ({ edition }) => (/^\d{4}-\d{2}-\d{2}$/.test(edition?.week ?? '') ? edition.week : null);
  const entry = (path, date) =>
    `  <url><loc>${escapeXml(new URL(path, site).href)}</loc>${date ? `<lastmod>${date}</lastmod>` : ''}</url>`;
  const rows = [...books.flatMap((b) => [entry(b.home, dateOf(b)), ...b.items.map((it) => entry(`/${b.id}/${it.slug}/`, dateOf(b))), ...extrasOf(b).map((path) => entry(path, dateOf(b)))]), ...(books.length > 1 ? ['/shelf/', '/us/shelf/', '/diff/', '/ai/', '/my/'].map((path) => entry(path, dateOf(books[0]))) : []), entry('/about/', null)];
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${rows.join('\n')}\n</urlset>\n`;
}

export const buildRobots = (site) => `User-agent: *\nAllow: /\n\nSitemap: ${new URL('/sitemap.xml', site).href}\n`;
