import { t } from '../lib/copy-ui.js';
import { send, refreshList } from './app.js';
import { knownCard, showOf } from './known.js';
import { has, toggle } from './list.js';
import { openTab } from './tabs.js';

const data = JSON.parse(document.querySelector('#my-data').textContent), $ = (s) => document.querySelector(s), chips = [...document.querySelectorAll('[data-chip]')];
const asked = new URLSearchParams(location.search);
let country = data[asked.get('in')] ? asked.get('in') : 'jp';
let picked = (asked.get('p') ?? '').split(',').filter((id) => chips.some((c) => c.dataset.chip === id));
/** 고른 것 가운데 이 나라에도 있는 품목만. 술처럼 한 나라에만 있는 품목이 있다. */
const rows = () => picked.map((id) => data[country].known.find((k) => `${k.slug}.${k.id}` === id)).filter(Boolean);
const address = () => {
  const q = new URLSearchParams({ ...(country === 'jp' ? {} : { in: country }), ...(picked.length ? { p: picked.join(',') } : {}) }).toString().replaceAll('%2C', ',');
  return `/my/${q ? `?${q}` : ''}`;
};
/** 직원에게 보여줄 것이 있는 줄만 담을 수 있다. 두 제품이 같은 것으로 이어지면 하나로 센다. */
const picks = () => [...new Map(rows().filter((k) => k.at !== null).map((k) => { const { next, color, use, ...p } = showOf(k, data[country].leads[k.slug], country); return [`${p.slug}/${p.local}`, { ...p, rank: Number(p.rank) || null }]; })).values()];
function saveLabel() {
  const b = $('[data-mine-save]'), all = picks(), rest = all.filter((p) => !has(p)).length;
  b.hidden = !all.length; b.disabled = !rest; b.querySelector('span').textContent = rest ? t('my.save', { n: rest }) : t('my.saved');
}

function draw() {
  const { tongue, leads } = data[country], list = rows(), hit = list.filter((k) => k.hit).length, other = list.filter((k) => k.hit && k.same === '다른 제품').length, seen = list.filter((k) => k.seen).length;
  for (const b of document.querySelectorAll('[data-in]')) b.setAttribute('aria-pressed', b.dataset.in === country);
  for (const c of chips) c.setAttribute('aria-pressed', picked.includes(c.dataset.chip));
  $('[data-mine]').hidden = !list.length;
  $('[data-mine-say]').textContent = t(hit === 0 ? 'my.none' : hit === list.length ? 'my.all' : 'my.some', { total: list.length, n: hit, tongue });
  $('[data-mine-note]').textContent = [other && t('my.brand', { n: other }), seen && t('my.seen', { n: seen, tongue })].filter(Boolean).join(' ');
  for (const li of document.querySelectorAll('.my-group [data-slug]')) { li.toggleAttribute('data-away', !leads[li.dataset.slug]); if (leads[li.dataset.slug]) li.querySelector('p span').textContent = leads[li.dataset.slug].name; }
  $('[data-mine-cards]').replaceChildren(...[...list].reverse().map((k) => knownCard(k, leads[k.slug], country)));
  if (list.length) $('[data-mine-from]').textContent = t('known.from', { week: leads[list[0].slug].week });
  history.replaceState(null, '', address());
  saveLabel(); find(); more();
}
/** 이름으로 줄이기. 묶음이 다 비면 묶음째 감춘다. */
const flat = (s) => s.normalize('NFC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');
function find() {
  const q = flat($('[data-mine-find]').value);
  for (const li of document.querySelectorAll('.my-group [data-slug]')) {
    const all = flat(li.querySelector('p span').textContent).includes(q), chipsIn = [...li.querySelectorAll('[data-chip]')];
    for (const c of chipsIn) c.hidden = !!q && !all && !flat(c.textContent).includes(q);
    li.hidden = li.hasAttribute('data-away') || chipsIn.every((c) => c.hidden);
  }
  // 찾은 것이 없는 묶음은 탭도 감추고, 보던 묶음이 비면 찾은 묶음을 연다
  const left = [...document.querySelectorAll('.my-group')].filter((g) => { const any = !!g.querySelector('[data-slug]:not([hidden])'); document.querySelector(`[data-tab="${g.dataset.panel}"]`).hidden = !any; return any; });
  if (left.length && !left.some((g) => g.classList.contains('on'))) openTab(left[0].dataset.panel);
  $('[data-panels]').hidden = !left.length; $('[data-mine-nofind]').hidden = left.length > 0;
}
$('[data-mine-find]').addEventListener('input', find);
/* 좁은 화면에서는 고르는 면과 결과 면을 번갈아 보여준다. 넓은 화면에서는 나란히 있다 */
const page = $('.my'), view = (name) => { page.dataset.view = name; };
function more() { const n = rows().length; $('[data-mine-more]').hidden = !n; $('[data-mine-more]').textContent = t('my.more', { n }); if (!n) view('pick'); }
$('[data-mine-more]').addEventListener('click', () => { view('result'); $('[data-mine-say]').focus({ preventScroll: true }); });
$('[data-mine-back]').addEventListener('click', () => { view('pick'); $('[data-mine-find]').focus({ preventScroll: true }); });
for (const c of chips) c.addEventListener('click', () => { const id = c.dataset.chip; picked = picked.includes(id) ? picked.filter((x) => x !== id) : [...picked, id]; draw(); });
for (const b of document.querySelectorAll('[data-in]')) b.addEventListener('click', () => { country = b.dataset.in; draw(); });
$('[data-mine-clear]').addEventListener('click', () => { picked = []; draw(); });
$('[data-mine-send]').addEventListener('click', (e) => send(e.currentTarget, { title: document.title, text: $('[data-mine-say]').textContent, url: new URL(address(), location.origin).href }));
$('[data-mine-save]').addEventListener('click', (e) => {
  const ok = picks().filter((p) => !has(p)).every((p) => toggle(p).ok);
  refreshList(); saveLabel();
  if (!ok) e.currentTarget.querySelector('span').textContent = t('list.blocked');
});
addEventListener('pageshow', saveLabel);
draw();
view(rows().length ? 'result' : 'pick'); // 받은 주소로 들어오면 결과부터 보인다
