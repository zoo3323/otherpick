import { createSearch, findProducts } from '../lib/search.js';
import { t } from '../lib/copy-ui.js';
import { read, recent } from './list.js';
import { knownCard } from './known.js';

const input = document.querySelector('#q'), out = document.querySelector('#found'), form = input.form;
const search = createSearch(JSON.parse(document.querySelector('#search-index').textContent));
const products = JSON.parse(document.querySelector('#product-index').textContent);
const say = (text) => Object.assign(document.createElement('p'), { textContent: text });

function tiles(matches) {
  const ul = document.createElement('ul');
  ul.className = 'found-tiles';
  for (const m of matches.slice(0, 3)) {
    const src = here(m.slug);
    const li = document.createElement('li'), a = src.cloneNode(true);
    a.removeAttribute('data-tile');
    const img = a.querySelector('img'); img.removeAttribute('data-item-img'); img.loading = 'eager';
    li.append(a); ul.append(li);
  }
  return ul;
}
let last = null;
const { country, away, awayName } = form.dataset;
const here = (slug) => document.querySelector(`[data-tile="${CSS.escape(slug)}"]`);
/** 이 나라에 있는 것은 그림으로, 다른 나라에만 있는 것은 그쪽 화면으로 가는 줄로 보여준다. */
function show(matches) {
  const mine = matches.filter((m) => here(m.slug)), far = matches.filter((m) => !here(m.slug));
  const nodes = mine.length ? [tiles(mine)] : [];
  if (!mine.length) for (const m of far) {
    const p = say(`${t('search.onlyAway', { item: m.name, country: awayName })} `);
    p.append(Object.assign(document.createElement('a'), { href: `/${away}/${m.slug}/`, textContent: t('search.goAway', { country: awayName }) }));
    nodes.push(p);
  }
  return nodes;
}
/** 제품 이름으로 찾은 줄 */
function rows(list) {
  const ul = document.createElement('ul');
  ul.className = 'found-rows';
  for (const p of list) {
    const li = document.createElement('li'), a = Object.assign(document.createElement('a'), { href: p.href }), b = document.createElement('b'), small = document.createElement('small');
    b.textContent = p.ko || p.local; small.textContent = p.item; a.append(b, small); li.append(a); ul.append(li);
  }
  return ul;
}
const { known, leads } = JSON.parse(document.querySelector('#known').textContent);
/** "치약", "무알코올 맥주"처럼 품목 안의 쓰임을 넣었으면 그 쓰임의 제품만 고른다. */
const flat = (s) => s.normalize('NFC').toLowerCase().replace(/무알콜|논알콜|논알코올/g, '무알코올').replace(/[^\p{L}\p{N}·]+/gu, '');
function byUse(q) {
  const want = flat(q);
  return Object.values(leads).flatMap((l) => l.cards.filter((c) => c.use && [c.use, ...c.use.split('·')].some((u) => flat(u) === want)).map((c) => ({ ...c, item: c.rank ? t('search.rank', { item: l.name, rank: c.rank }) : l.name })));
}
let goods = [], mine = [], fits = false; // 찾은 현지 제품, 찾은 한국 제품
function run() {
  const q = input.value.trim();
  goods = []; mine = []; fits = false;
  if (!q) { last = null; out.replaceChildren(); out.hidden = true; return; }
  last = search(q);
  out.hidden = false;
  if (last.status === 'blocked') return out.replaceChildren(say(last.message));
  mine = last.condition ? [] : findProducts(known, q, 9).filter((k) => here(k.slug)).sort((a, b) => !a.hit - !b.hit || a.rank - b.rank).slice(0, 2);
  // 품목 이름을 넣었으면 품목을, 제품 이름을 넣었으면 그 제품을 먼저 보여준다.
  if (mine.length && !(last.status === 'found' && last.matches[0].score >= 100)) return out.replaceChildren(...mine.map((k) => knownCard(k, leads[k.slug], country)));
  mine = [];
  const fit = byUse(q);
  fits = fit.length > 0;
  if (fits) return out.replaceChildren(...(last.status === 'found' || last.condition ? show(last.matches) : []), say(t('search.fit', { use: q })), rows(fit));
  if (last.status === 'found') return out.replaceChildren(...show(last.matches));
  goods = findProducts(products, q);
  if (last.condition) out.replaceChildren(say(t('search.condition', { condition: last.condition })), ...show(last.matches));
  else if (goods.length) out.replaceChildren(...(goods.every((p) => p.far) ? [say(t('search.farOnly', { country: awayName }))] : []), rows(goods));
  else if (last.status === 'maybe') out.replaceChildren(say(t('search.maybe')), ...show(last.matches));
  else out.replaceChildren(say(t('search.none')));
}
input.addEventListener('input', run);
// 쓰던 제품이나 쓰임으로 찾았으면 결과를 그대로 두고 자판만 내린다. 품목 화면으로 보내면 종류가 다른 1위가 먼저 나온다.
form.addEventListener('submit', (e) => { e.preventDefault(); run(); if (mine.length || fits) { input.blur(); out.scrollIntoView({ block: 'nearest' }); } else if (goods.length === 1 && !last?.condition) location.href = goods[0].href; else if (last?.status === 'found') location.href = `/${here(last.matches[0].slug) ? country : away}/${last.matches[0].slug}/`; });
form.addEventListener('reset', () => setTimeout(() => { run(); input.focus(); }));
input.value ||= new URLSearchParams(location.search).get('q') ?? ''; // 찾은 결과도 주소로 보낼 수 있다
if (input.value) run();

try { localStorage.setItem('country', country); } catch {}

/* 노선도: 품목을 바꾸면 세 언어의 1위가 함께 바뀐다 */
const demo = JSON.parse(document.querySelector('#demo').textContent), board = document.querySelector('[data-demo]');
const pickBtns = [...board.querySelectorAll('[data-pick]')], shot = board.querySelector('.board-img');
const showBtn = board.querySelector('[data-board-show]'), moreLink = board.querySelector('[data-board-more]');
function pick(n) {
  const d = demo[n];
  pickBtns.forEach((b, i) => b.setAttribute('aria-pressed', i === n));
  board.style.setProperty('--line', d.line); board.style.setProperty('--tint', d.tint);
  board.querySelector('.route-q').textContent = d.ask;
  const mixed = board.querySelector('[data-mixed]'); mixed.textContent = d.mixed ?? ''; mixed.hidden = !d.mixed;
  for (const el of board.querySelectorAll('[data-stop]')) el.textContent = d[el.dataset.stop];
  for (const el of board.querySelectorAll('[data-made]')) el.textContent = d.made[el.dataset.made] ?? '';
  board.querySelector('[data-stop-local]').textContent = d.show.local;
  board.querySelector('a.stop-in').href = d.href;
  for (const a of board.querySelectorAll('[data-from]')) a.href = d.from[a.dataset.from];
  Object.assign(showBtn.dataset, d.show);
  moreLink.href = d.here;
  shot.href = d.here; shot.firstElementChild.src = d.img;
  // 선이 다시 그려지게 노선을 통째로 새로 꽂는다.
  const route = board.querySelector('[data-route]').cloneNode(true); route.classList.add('again'); board.querySelector('[data-route]').replaceWith(route);
}
pickBtns.forEach((b, n) => b.addEventListener('click', () => pick(n)));
addEventListener('load', () => demo.slice(1).forEach((d) => { new Image().src = d.img; }));

const lines = [...document.querySelectorAll('.lines a')];
const io = new IntersectionObserver((es) => {
  for (const e of es) { const a = lines.find((l) => l.hash === `#${e.target.id}`); if (e.isIntersecting) a?.setAttribute('aria-current', 'true'); else a?.removeAttribute('aria-current'); }
}, { rootMargin: '-76px 0px -85% 0px' });
document.querySelectorAll('.chapter').forEach((s) => io.observe(s));

/* 담은 것이 남아 있으면 이어서 보여주게 한다 */
function left() {
  const list = read(), rest = list.filter((x) => !x.done).length, box = document.querySelector('[data-left]');
  box.hidden = !rest; box.querySelector('span').textContent = t('home.left', { total: list.length, left: rest });
}
left(); addEventListener('pageshow', left); addEventListener('storage', left);

/* 지난번에 본 품목 */
const seen = recent().filter((x) => x.country === country && here(x.slug)).slice(0, 4), seenBox = document.querySelector('[data-seen-list]');
if (seen.length) {
  seenBox.append(...seen.map((x) => { const a = Object.assign(document.createElement('a'), { href: `/${country}/${x.slug}/`, textContent: here(x.slug).querySelector('.tile-ko').textContent }); return a; }));
  seenBox.hidden = false;
}
