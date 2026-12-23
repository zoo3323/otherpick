// 직원에게 보여주는 화면이 쓰는 값. 단추마다 data-* 로 붙인다.
// next 는 직원이 "없어요"를 골랐을 때 이어서 보여줄 것. 같은 품목에서 쓰임이 같은 것만, 순위 순으로.
import { sameUse } from './uses.js';
export const card = (p) => ({ rank: p.rank, local: p.local, ko: p.ko, kind: p.kind, noun: p.noun, href: p.href, use: p.use });
export const nextOf = (item, p) => item.products.filter((x) => x !== p && sameUse(x.use, p.use)).map(card);
export const showData = (item, p) => ({ country: item.country, slug: item.slug, color: item.color, ...card(p), next: JSON.stringify(nextOf(item, p)) });
export const showAttrs = (item, p) => Object.fromEntries(Object.entries(showData(item, p)).filter(([, v]) => v !== null && v !== undefined).map(([k, v]) => [`data-${k}`, v]));
