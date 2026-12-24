import { CLOSE, around, confirm, deeper, mergeReads, middle, place, soon, tilesOf } from '../lib/shelf-merge.js';
import { arrange, link } from '../lib/labels.js';
import { t } from '../lib/copy-ui.js';
import { nameNodes } from './names.js';
import { refreshList } from './app.js';
import { createScope } from './scope.js';
import { openTab } from './tabs.js';
import { relayout, reveal } from './pager.js';

const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const root = $('[data-scan]'), { country } = root.dataset;
const { items, tongue, lang, samples, week } = JSON.parse($('#scan-data').textContent);
const start = $('[data-scan-start]'), result = $('[data-scan-result]'), view = $('[data-scan-view]'), out = $('[data-scan-out]'), low = $('[data-scan-low]');
const title = $('[data-scan-title]'), sub = $('[data-scan-sub]'), bar = $('[data-scan-bar]'), credit = $('[data-scan-credit]'), picks = $('[data-scan-picks]');
const chapterOf = Object.fromEntries(Object.entries(items).map(([slug, i]) => [slug, i.chapter]));
const asked = new URLSearchParams(location.search).get('item'), picked = items[asked] ? asked : null; // 품목 화면에서 왔으면 그 품목
const SIDE = 3600, SEND = 1024; // 사진 전체를 다루는 한도와 한 칸을 보낼 크기(긴 쪽)
try { localStorage.setItem('country', country); } catch {}

const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids.filter((k) => k !== null && k !== undefined && k !== false)); return n; };
const canvasOf = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });
let job = 0; // 새 사진을 고르면 앞 사진의 늦은 답을 버린다

/* 사진 준비 */
async function open(blob) {
  const img = await createImageBitmap(blob, { imageOrientation: 'from-image' }).catch(() => null) ?? await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = URL.createObjectURL(blob); });
  const scale = Math.min(1, SIDE / Math.max(img.width, img.height)), c = canvasOf(Math.round(img.width * scale), Math.round(img.height * scale));
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
  return c;
}
function cut(photo, { x, y, w, h }) {
  const k = Math.min(1, SEND / Math.max(w, h)), c = canvasOf(Math.round(w * k), Math.round(h * k)), g = c.getContext('2d');
  g.imageSmoothingQuality = 'high';
  g.drawImage(photo, x, y, w, h, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', 0.85);
}
/** 제품 하나를 네모나게 잘라 카드에 넣는다. 내가 찍은 바로 그 제품이 보인다. */
function crop(photo, b, px = 224) {
  const W = photo.width, H = photo.height, side = Math.min(W, H, Math.max(b.w * W, b.h * H, Math.min(W, H) * 0.08) * 1.12), cx = (b.x + b.w / 2) * W, cy = (b.y + b.h / 2) * H;
  const x = Math.max(0, Math.min(W - side, cx - side / 2)), y = Math.max(0, Math.min(H - side, cy - side / 2)), c = canvasOf(px, px), g = c.getContext('2d');
  g.imageSmoothingQuality = 'high';
  g.drawImage(photo, x, y, side, side, 0, 0, px, px);
  c.setAttribute('aria-hidden', 'true');
  return c;
}

/* 서버에 한 칸씩 보내기. close 는 제품 하나를 크게 잘라 다시 읽는 것 */
const read = (image, close = false) => soon(async () => {
  try { return await (await fetch(`/api/shelf?in=${country}${close ? '&close' : ''}`, { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: image })).json(); }
  catch { return { error: navigator.onLine ? 'model' : 'offline' }; }
}, close ? CLOSE : {});

/* 보여주기 */
const seen = new Set(); // 이미 나타난 표시는 다시 움직이지 않는다
function marks(photo, hits, done) {
  const W = 1000, H = Math.round(1000 * photo.height / photo.width), spots = hits.filter((h) => h.box);
  const boxes = spots.map(({ box: b }) => { const w = Math.max(b.w * W, 22), h = Math.max(b.h * H, 22); return [Math.max(4, (b.x + b.w / 2) * W - w / 2 - 4), Math.max(4, (b.y + b.h / 2) * H - h / 2 - 4), w + 8, h + 8].map((n) => Math.round(n)); });
  const rect = ([x, y, w, h], extra) => `<rect x="${x}" y="${y}" width="${Math.min(w, W - x - 4)}" height="${Math.min(h, H - y - 4)}" rx="8" ${extra}/>`;
  const svg = `<svg viewBox="0 0 ${W} ${H}" aria-hidden="true">${done && spots.length ? `<defs><mask id="dim"><path fill="#fff" d="M0 0h${W}v${H}H0z"/>${boxes.map((b) => rect(b, 'fill="#000"')).join('')}</mask></defs><path class="dim" mask="url(#dim)" d="M0 0h${W}v${H}H0z"/>` : ''}${boxes.map((b, i) => rect(b, `class="ring under"`) + rect(b, `class="ring${spots[i].power === hits[0].power ? ' best' : ''}" data-ring="${hits.indexOf(spots[i])}"`)).join('')}</svg>`;
  $('svg', view)?.remove(); for (const b of $$('.pin', view)) b.remove();
  view.insertAdjacentHTML('beforeend', svg);
  spots.forEach((h, i) => {
    const n = hits.indexOf(h), key = h.item + h.local, b = el('button', { type: 'button', className: `pin${h.power === hits[0].power ? ' best' : ''}${seen.has(key) ? '' : ' new'}`, }, el('span', { textContent: h.ko || h.local }), el('b', { textContent: h.power }));
    b.setAttribute('aria-label', t('scan.pin', { n: h.power, name: h.ko || h.local }));
    b.onclick = () => focusOn(n, true);
    seen.add(key); view.append(b);
  });
  settle = () => {
    // 숫자(넓은 화면에서는 이름도)를 제품 가까이에, 서로 겹치지 않게 놓는다
    const pins = $$('.pin', view), k = view.clientWidth / W, at = boxes.map(([x, y, w, h]) => ({ x: (x + w / 2) * k, y: (y + h / 2) * k, w: w * k, h: h * k }));
    if (!pins.length || !k) return;
    const put = arrange(at, pins.map((p) => ({ w: p.offsetWidth, h: p.offsetHeight })), { left: 4, top: 4, right: view.clientWidth - 4, bottom: H * k - 4 });
    pins.forEach((p, i) => { p.style.left = `${put[i].x}px`; p.style.top = `${put[i].y}px`; });
    for (const l of $$('.tie', view)) l.remove();
    const lines = put.map((q, i) => link(q, at[i], 6)).filter(Boolean).map((l) => `<path class="tie" d="M${l[0] / k} ${l[1] / k}L${l[2] / k} ${l[3] / k}"/>`).join('');
    $('svg', view).insertAdjacentHTML('beforeend', lines);
  };
  settle();
}
let settle = () => {};
new ResizeObserver(() => settle()).observe(view);
function focusOn(n, scroll) {
  for (const r of $$('[data-ring]', view)) r.classList.toggle('on', r.dataset.ring === String(n));
  for (const c of $$('[data-hit]', out)) c.classList.toggle('on', c.dataset.hit === String(n));
  const card = scroll && $(`[data-hit="${n}"]`, out); if (card) { openTab('v-hits'); reveal(card); }
}
const nameOf = (local, cls) => { const s = el('span', { className: `local ${cls}`, lang }); s.append(...nameNodes(local, lang)); return s; };
/** 답한 AI 수만큼 동그라미를 잇고 추천한 수만큼 채운다 */
const votes = (h) => { const dots = el('span', { className: 'dots' }); dots.setAttribute('aria-hidden', 'true'); for (let i = 0; i < h.ofAi; i++) dots.append(el('i', { className: i < h.ai ? 'on' : '' })); return el('p', { className: 'votes' }, dots, el('span', { textContent: t('scan.count', { tongue, ofAi: h.ofAi, ai: h.ai, of: h.of, n: h.n }) })); };
const saveBtn = (h) => { const i = items[h.item], b = el('button', { type: 'button', className: 'small' }, el('span', { textContent: t('list.save') })); Object.assign(b.dataset, { save: '', country, slug: h.item, local: h.local, ko: h.ko ?? '', kind: h.kind === 'brand' ? 'brand' : 'product', noun: i.noun ?? '', href: i.pages[h.local] ?? i.href, ...(h.rank ? { rank: h.rank } : {}) }); return b; };
const lineOf = (h) => { const n = items[h.item]; return n.color; };

/** 순위 글자를 누르면 그 순위가 나온 GenRank.com 품목 화면이 열린다 */
const rankLink = (slug, rank) => { const i = items[slug], text = rank ? t('known.rank', { item: i.name, rank }) : i.name, a = el('a', { className: 'src', href: i.from, target: '_blank', rel: 'noopener', textContent: text }); a.setAttribute('aria-label', t('scan.src', { text })); return a; };

function hitCard(photo, h, n) {
  const i = items[h.item], card = el('li', { className: 'hit' }), text = el('div', { className: 'hit-text' }), href = i.pages[h.local] ?? i.href;
  card.dataset.hit = n; card.style.setProperty('--line', lineOf(h));
  const pic = el('button', { type: 'button', className: 'hit-pic' }, h.box ? crop(photo, h.box) : null);
  pic.setAttribute('aria-label', t('scan.where.is', { name: h.ko || h.local }));
  pic.onclick = () => focusOn(n);
  text.append(nameOf(h.local, 'hit-local'), el('p', { className: 'ko' }, el('a', { href, textContent: h.ko || t('scan.item', { item: i.name }) })));
  const v = votes(h); v.lastChild.textContent = t('scan.count.short', { ofAi: h.ofAi, ai: h.ai }); v.prepend(rankLink(h.item, h.rank));
  text.append(v);
  if (h.kind === 'line') text.append(el('p', { className: 'what', textContent: t('scan.line') }));
  const save = saveBtn(h); save.prepend(document.querySelector('#hit-bag').content.firstElementChild.cloneNode(true));
  card.append(pic, text, el('div', { className: 'hit-side' }, el('p', { className: 'hit-n' }, el('small', { textContent: t('scope.power') }), el('b', { textContent: h.power })), save));
  return card;
}
/** 제목과 목록. 줄마다 따로 돌려줘서 화면에 다 안 들어가면 다음 쪽으로 넘어간다. 제목은 첫 줄에 붙는다. */
const block = (h, note, cls, rows) => rows.map((r, n) => el('section', { className: `scan-block ${cls}` }, n === 0 && el('h3', { textContent: h }), n === 0 && note && el('p', { className: 'scan-why', textContent: note }), r));
function lower(photo, { hits, near, brands, others, item }) {
  const list = [], row = (h, ...text) => el('div', { className: 'mini' }, h.box ? crop(photo, h.box) : el('i'), el('div', {}, ...text)), read = (texts) => el('p', {}, el('span', { className: 'read', lang, textContent: texts.join(', ') }));
  const i = items[item];
  if (i) {
    const have = new Set([...hits, ...brands].map((h) => h.local)), gone = i.top.filter((p) => !have.has(p.local));
    list.push(...block(t(gone.length === i.top.length ? 'scan.gone.all' : 'scan.gone', { item: i.name }), t('scan.gone.note'), 'goner', gone.map((p) => {
      const b = el('button', { type: 'button', className: 'small dark', textContent: t('scan.show') }), li = el('div', { className: 'gone' }, el('b', { className: 'num', textContent: t('scan.rank', { rank: p.rank }) }), el('div', {}, nameOf(p.local, 'gone-local'), p.ko && el('p', { className: 'ko', textContent: p.ko })), b);
      for (const [k, v] of Object.entries(p)) if (v !== null && v !== undefined) b.dataset[k] = v;
      b.dataset.show = ''; li.style.setProperty('--line', i.color);
      return li;
    })));
    if (i.koTop) list.push(el('p', { className: 'scan-ko' }, `${t('scan.ko', { item: i.name })} `, el('b', { textContent: i.koTop }), ' ', el('a', { href: i.href, textContent: t('scan.koGo') })));
  }
  list.push(...block(t('scan.near'), null, '', near.map((h) => row(h, read(h.texts), el('p', {}, `${t('scan.near.is')} `, el('b', { textContent: h.ko || h.local }))))));
  list.push(...block(t('scan.brands'), t('scan.brands.note'), '', brands.map((h) => row(h, el('p', {}, el('b', { textContent: h.ko || h.local }), h.rank ? ` ${t('scan.rankOf', { tongue, item: items[h.item].name })} ${t('scan.rank', { rank: h.rank })}` : ''), read(h.texts.slice(0, 3))))));
  if (hits.length) list.push(el('p', { className: 'scan-note', textContent: t('scan.power.note') }), el('p', { className: 'scan-note' }, `${t('scan.srcs')} `, ...[...new Set(hits.map((h) => h.item))].flatMap((slug, n) => [n > 0 && ', ', rankLink(slug)]), `, ${t('scan.week', { week })}`));
  const some = []; for (let n = 0; n < others.length; n += 12) some.push(el('p', { className: 'names', lang }, ...others.slice(n, n + 12).map((x) => el('span', { textContent: x }))));
  list.push(...block(t('scan.others', { n: others.length }), null, '', some));
  return list;
}
function paint(photo, reads, { done, total, error }) {
  const m = mergeReads(reads, { item: picked, chapterOf }), end = done === total, { hits, brands, near } = m, readN = m.others.length + [...hits, ...near, ...brands].reduce((n, g) => n + g.texts.length, 0);
  root.dataset.state = end ? 'done' : 'reading';
  if (m.item) root.style.setProperty('--line', items[m.item].color);
  bar.hidden = end; bar.style.setProperty('--done', done / total);
  title.textContent = hits.length ? t('scan.found', { n: hits.length }) : !end ? t('scan.reading') : error && !readN ? t(`scan.error.${error}`) : !readN ? t('scan.blank') : brands.length ? t('scan.foundBrand', { n: brands.length }) : t('scan.none');
  if (scope.open) scope.update(m, reads, { done, total, error, readN });
  sub.textContent = !end ? t('scan.progress', { total, done }) : error && !readN ? t(`scan.error.${error}.how`) : !readN ? t('scan.blank.how') : [t(hits.length ? 'scan.read' : brands.length ? 'scan.read.brand' : 'scan.read.none', { n: readN }) + (hits.length ? `, ${t('scan.week', { week })}` : ''), error && t('scan.part')].filter(Boolean).join(' ');
  marks(photo, hits, end);
  // 찾은 제품이 있으면 나머지는 사진 아래로 내린다. 넓은 화면에서 사진 밑이 비지 않는다.
  const rest = end && readN ? lower(photo, m) : [], nodes = hits.length ? hits.map((h, n) => hitCard(photo, h, n)) : rest.map((x) => el('li', {}, x));
  low.replaceChildren(...(end && hits.length ? rest : [])); root.dataset.rest = low.children.length ? 'yes' : 'no'; root.dataset.few = end && hits.length < 4 ? hits.length : 'no'; relayout(); $('[data-tab="v-hits"]').textContent = t('scan.tab', { n: hits.length }); if (!low.children.length) openTab('v-hits');
  if (end && error && !readN && error !== 'spent' && error !== 'off') nodes.push(el('li', {}, el('button', { type: 'button', className: 'primary', textContent: t('scan.retry'), onclick: () => last?.() })));
  out.replaceChildren(...nodes);
  refreshList();
}
let last = null;
function show(photo) {
  seen.clear(); out.replaceChildren(); low.replaceChildren(); title.textContent = t('scan.reading'); sub.textContent = '';
  const c = canvasOf(photo.width, photo.height); c.getContext('2d').drawImage(photo, 0, 0); c.setAttribute('role', 'img'); c.setAttribute('aria-label', t('scan.photo'));
  view.replaceChildren(c); view.style.setProperty('--ratio', photo.width / photo.height);
  // 사진 둘레에 남는 자리는 같은 사진을 흐리게 깔아 채운다
  const tiny = canvasOf(24, 18); tiny.getContext('2d').drawImage(photo, 0, 0, 24, 18); view.parentElement.style.setProperty('--blur', `url(${tiny.toDataURL('image/jpeg', 0.8)})`);
  start.hidden = true; result.hidden = false; credit.hidden = true; picks.hidden = true;
}
/** 칸이 읽힐 때마다 그 칸을 밝힌다 */
function grid(photo, tiles) {
  return tiles.map((x) => { const d = el('span', { className: 'scan-cell' }); Object.assign(d.style, { left: `${x.x / photo.width * 100}%`, top: `${x.y / photo.height * 100}%`, width: `${x.w / photo.width * 100}%`, height: `${x.h / photo.height * 100}%` }); view.append(d); return d; });
}
async function run(photo, live = false) {
  const me = ++job; last = () => run(photo);
  show(photo); if (!live) scope.photo(photo); history.replaceState(null, '', location.pathname + location.search);
  const W = photo.width, H = photo.height, tiles = tilesOf(W, H), cells = grid(photo, tiles), reads = [], known = new Map();
  let done = 0, total = tiles.length + 1, error = null; // 마지막 한 걸음은 못 맞춘 이름을 크게 다시 읽는 것
  const tick = () => me === job && paint(photo, reads, { done, total, error }), pixels = (b) => ({ x: b.x * W, y: b.y * H, w: b.w * W, h: b.h * H });
  tick();
  await Promise.all(tiles.map(async (tile, i) => {
    const r = await read(cut(photo, tile));
    if (me !== job) return;
    if (r.error) error = r.error;
    else {
      const sure = await confirm(r.reads.map((x) => ({ ...x, box: place(x.box, tile, W, H) })), (box) => read(cut(photo, around(box, W, H)), true), known);
      if (me !== job) return;
      reads.push(...sure.reads); error = sure.error ?? error;
    }
    done++; cells[i].classList.add('ok');
    tick();
  }));
  if (me !== job) return;
  if (!error) {
    // 읽은 이름이 거의 없으면 한 제품을 바짝 비춘 것으로 보고 가운데를 다시 읽는다
    if (!reads.some((x) => x.match.length) && new Set(reads.map((x) => x.text)).size <= 3) {
      const one = await middle((box) => read(cut(photo, pixels(box)), true));
      if (one.read) reads.push(one.read);
      error = one.error;
    } else reads.splice(0, Infinity, ...await deeper(reads, (box, room) => read(cut(photo, around(box, W, H, room)), true)));
    if (me !== job) return;
  }
  done++; tick();
  if (me === job && !scope.open) title.focus({ preventScroll: true });
}
async function sample(n) {
  const me = ++job, s = samples[n], photo = await open(await (await fetch(s.src)).blob());
  if (me !== job) return;
  last = null; show(photo);
  const cells = grid(photo, tilesOf(s.size[0], s.size[1]).map((x) => ({ x: x.x * photo.width / s.size[0], y: x.y * photo.height / s.size[1], w: x.w * photo.width / s.size[0], h: x.h * photo.height / s.size[1] })));
  cells.forEach((c) => c.classList.add('ok'));
  paint(photo, s.reads, { done: 1, total: 1 });
  credit.replaceChildren(el('a', { href: s.page, target: '_blank', rel: 'noopener', textContent: t('scan.credit', { by: s.by, license: s.license }) }), el('span', { textContent: ` ${t('scan.sample.read')}` })); credit.hidden = false; picks.hidden = false;
  for (const b of $$('.picks [data-sample]')) b.setAttribute('aria-pressed', String(Number(b.dataset.sample) === n));
  history.replaceState(null, '', `#sample-${n + 1}`);
  const m = mergeReads(s.reads, { item: picked, chapterOf });
  scope.demo(photo, m, s.reads, t('scope.sample', { by: s.by }), new Set(s.reads.map((r) => r.text)).size);
}
const home = () => { job++; result.hidden = true; start.hidden = false; root.dataset.state = 'start'; history.replaceState(null, '', location.pathname + location.search); };

/* 측정기 */
const scope = createScope($('[data-scope]'), {
  items, lang, el, crop, votes, nameOf, shot: (photo) => run(photo, true), again: () => { job++; }, camera: () => camera(),
  close: (done) => { if (done) { title.focus({ preventScroll: true }); } else home(); },
});
const sorry = $('[data-cam-sorry]');
async function camera() {
  job++; sorry.hidden = true;
  try { await scope.camera(); } catch (e) { sorry.textContent = t(/NotAllowed|Security/.test(e?.name) ? 'scope.denied' : 'scope.nocam'); sorry.hidden = false; }
}
for (const b of $$('[data-scope-open]')) b.addEventListener('click', camera);
for (const input of $$('[data-scan-file]')) input.addEventListener('change', async () => {
  const [file] = input.files; input.value = '';
  if (!file) return;
  try { await run(await open(file)); } catch { start.hidden = true; result.hidden = false; view.replaceChildren(); out.replaceChildren(); low.replaceChildren(); title.textContent = t('scan.error.file'); sub.textContent = t('scan.error.file.how'); }
});
for (const b of $$('[data-sample]')) b.addEventListener('click', () => sample(Number(b.dataset.sample)));
$('[data-scan-back]').addEventListener('click', home);
const first = location.hash.match(/^#sample-(\d)$/); // 예시 결과도 주소로 보낼 수 있다
if (first && samples[first[1] - 1]) sample(first[1] - 1);
if (location.hash === '#start') { history.replaceState(null, '', location.pathname + location.search); camera(); }
