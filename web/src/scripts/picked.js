import { has, read, write, same as sameAs } from './list.js';
import { nameNodes } from './names.js';
import { NO, YES, nextText, send, startTour } from './app.js';
import { t } from '../lib/copy-ui.js';
const map = JSON.parse(document.querySelector('#item-map').textContent);
const ul = document.querySelector('[data-picked]'), tpl = document.querySelector('#row');
/** 담은 뒤에 순위가 바뀌었으면 알린다 */
const moved = (x, it) => { const now = it?.ranks[x.local] ?? null; return !x.rank || !it || now === x.rank ? '' : now ? t('list.moved', { before: x.rank, now }) : t('list.gone', { before: x.rank }); };
const same = (a, b) => sameAs(a)(b);
/** 안내판에 띄울 값. 담을 때 적어 둔 것에 지금 데이터의 색과 다른 순위를 붙인다. */
const asShow = (x) => { const it = map[`${x.country}/${x.slug}`], at = it?.cards.find((c) => c.local === x.local); return { country: x.country, slug: x.slug, local: x.local, ko: x.ko || '', kind: x.kind || 'product', noun: x.noun || '', color: it?.color || '', use: at?.use ?? '', next: at ? it.cards.filter((c) => c !== at && c.use !== null && c.use === at.use) : [] }; };
function draw() {
  const list = read();
  ul.replaceChildren(...list.map((x) => {
    const li = tpl.content.firstElementChild.cloneNode(true), it = map[`${x.country}/${x.slug}`], q = (s) => li.querySelector(s);
    q('.picked-img').href = x.href || (it ? `/${x.country}/${x.slug}/` : '/');
    q('.picked-img').setAttribute('aria-label', it?.name || t('list.pick'));
    if (it) { q('.picked-img').style.setProperty('--tint', it.tint); q('.picked-img').append(Object.assign(new Image(96, 96), { src: it.img, alt: '' })); }
    const lang = x.country === 'us' ? 'en' : 'ja';
    q('.local').lang = lang; q('.local').replaceChildren(...nameNodes(x.local, lang)); q('.ko span').textContent = x.ko || ''; q('.place').textContent = it?.place || '';
    if (it) { Object.assign(q('.from a'), { href: it.from, textContent: it.fromText }); q('.from span').textContent = it.week; } else q('.from').remove();
    q('.moved').textContent = moved(x, it); q('.moved').hidden = !q('.moved').textContent;
    q('.replied').textContent = x.reply ? t('show.reply', { answer: x.reply }) : ''; q('.replied').hidden = !x.reply;
    const { next, ...data } = asShow(x); Object.assign(q('[data-show]').dataset, data, { next: JSON.stringify(next) });
    // 직원이 없다고 했으면 쓰임이 같은 다음 제품을 바로 꺼내게 한다.
    const swap = q('[data-swap]'), others = next.filter((c) => !has({ ...x, local: c.local })), to = !list.some((y) => y !== x && y.country === x.country && y.slug === x.slug && YES.includes(y.reply)) && others[0]; // 대신할 것을 이미 찾았으면 더 권하지 않는다
    if (NO.includes(x.reply) && !x.done && to) { swap.textContent = nextText(to); Object.assign(swap.dataset, { ...data, ...to, rank: to.rank ?? '', ko: to.ko ?? '', next: JSON.stringify(others.slice(1)) }); } else swap.remove();
    q('[data-done]').setAttribute('aria-pressed', !!x.done); li.classList.toggle('done', !!x.done);
    q('[data-done]').onclick = () => { write(read().map((y) => (same(x, y) ? { ...y, done: !y.done } : y))); draw(); ul.children[list.indexOf(x)]?.querySelector('[data-done]').focus(); };
    q('[data-remove]').onclick = () => { write(read().filter((y) => !same(x, y))); draw(); (ul.querySelector('[data-remove]') || document.querySelector('[data-empty] a')).focus(); };
    return li;
  }));
  document.querySelector('[data-empty]').hidden = list.length > 0;
  for (const el of document.querySelectorAll('[data-list-lead]')) el.hidden = list.length === 0;
  for (const s of ['[data-tour]', '[data-send-list]']) document.querySelector(s).hidden = !list.some((x) => !x.done);
}
draw();
addEventListener('list-change', draw);
document.querySelector('[data-tour]').addEventListener('click', () => startTour(read().filter((x) => !x.done).map(asShow)));
addEventListener('pageshow', (e) => { if (e.persisted) draw(); });
document.querySelector('[data-send-list]').addEventListener('click', (e) => {
  const left = read().filter((x) => !x.done), text = [t('list.shareTitle'), ...left.map((x) => `${x.ko || x.local} (${x.local}) ${x.href ? new URL(x.href, location.origin).href : ''}`.trim())].join('\n');
  send(e.currentTarget, { title: t('list.shareTitle'), text });
});
