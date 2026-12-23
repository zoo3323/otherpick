// 한국에서 쓰던 제품이면: 한국어로 몇 위인지, 현지어로도 나오는지, 그래서 무엇을 보여주면 되는지
import { t } from '../lib/copy-ui.js';
import { COUNTRIES } from '../lib/countries.js';
import { nameNodes } from './names.js';

const sameUse = (a, b) => a.use !== null && a.use === b.use;
/** 직원에게 보여줄 값. 없다고 하면 쓰임이 같은 다른 제품으로 이어진다. */
export const showOf = (k, lead, country) => {
  const p = lead.cards[k.at];
  return { country, slug: k.slug, color: lead.line, ...p, rank: p.rank ?? '', ko: p.ko ?? '', next: JSON.stringify(lead.cards.filter((c) => c !== p && sameUse(c, p))) };
};
/** k: 한국 제품 { ko, rank, hit, seen, same, slug, use, at }, lead: 그 품목 { name, line, week, koFrom, from, href, cards } */
export function knownCard(k, lead, country) {
  const box = document.querySelector('#known-row').content.firstElementChild.cloneNode(true), q = (s) => box.querySelector(s), [ko, local] = box.querySelectorAll('.stop-in');
  const { tongue, lang } = COUNTRIES[country], twin = k.same === '제품', shown = k.at === null ? null : showOf(k, lead, country);
  box.style.setProperty('--line', lead.line);
  q('.route-q').textContent = k.ko;
  ko.firstElementChild.textContent = t('known.in', { tongue: '한국어' }); local.firstElementChild.textContent = t('known.in', { tongue });
  ko.href = lead.koFrom; ko.lastElementChild.textContent = t('known.rank', { item: lead.name, rank: k.rank });
  local.href = lead.from; local.lastElementChild.textContent = k.hit ? t(twin ? 'known.rank' : k.same === '브랜드' ? 'known.brand' : 'known.brandOther', { item: lead.name, rank: k.hit }) : t('known.none');
  q('.known-say').textContent = k.seen ? t(twin ? 'known.seen' : k.same === '브랜드' ? 'known.seenBrand' : 'known.seenOther', k.seen) : twin ? t('known.same') : k.hit ? t('known.sameBrand') : !shown ? t(k.use ? 'known.noUse' : 'known.unsure', { tongue, use: k.use }) : t(shown.rank ? (k.use ? 'known.otherUse' : 'known.other') : 'known.extra', { tongue, rank: shown.rank, use: k.use });
  if (shown) {
    q('.known-ko').textContent = shown.ko; q('.known-ko').hidden = !shown.ko;
    q('.known-local').lang = lang; q('.known-local').append(...nameNodes(shown.local, lang));
    Object.assign(q('[data-show]').dataset, shown);
  } else for (const s of ['.known-ko', '.known-local', '[data-show]']) q(s).remove();
  Object.assign(q('a.second'), { href: lead.href, textContent: t('known.more', { item: lead.name }) });
  q('.from').textContent = t('known.from', { week: lead.week });
  return box;
}
