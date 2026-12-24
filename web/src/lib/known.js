// 한국에서 쓰던 제품을 찾을 때 쓰는 값. 한국어 1~3위만 안다.
import { day } from './genrank.js';
import { card } from './show.js';
export const knownOf = (book) => book.items.flatMap((i) => i.known.map((k) => ({ ...k, slug: i.slug })));
export const leadsOf = (book) => Object.fromEntries(book.items.map((i) => [i.slug, { name: i.name, line: i.color, tint: i.tint, week: day(book.edition.week, false), koFrom: i.koFrom, from: i.from, href: i.href, cards: i.products.map(card) }]));
