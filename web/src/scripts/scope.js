// 측정기 화면. 카메라를 켜고, 멈추면 찍고, 읽는 동안과 결과를 카메라 위에 보여준다.
import { t } from '../lib/copy-ui.js';
import { createStage } from './stage.js';
import { playDemo, tagOf } from './demo.js';
import { paged, reveal } from './pager.js';

const DEMO = 0.24; // 시연에서 고른 제품을 화면의 얼마만큼 크기로 비출지. 주변 진열대가 함께 보여야 한다.
const FEW = 4; // 이만큼 이하로 찾으면 줄마다 찍힌 모습도 함께 보여준다
const MOST = 12; // 한 화면에 함께 표시하는 제품 수

/** tools: { items, lang, shot(photo), again(), close(hasResult), el, crop, votes, nameOf } */
export function createScope(dlg, tools) {
  const $ = (s) => dlg.querySelector(s), { el, crop, votes, nameOf, items } = tools;
  const panel = $('[data-scope-panel]'), note = $('[data-scope-note]'), lostSay = $('[data-scope-lost]'), soundBtn = $('[data-scope-sound]'), album = $('[data-scope-album]'), picks = $('[data-scope-picks]');
  const stageEl = $('[data-stage]'); // 닫을 때 이 표시가 지워지므로 처음에 한 번만 찾는다
  let stage = null, stopDemo = null, photo = null, merged = null, ended = false, kind = 'camera', at = 0, count = 0, extra = null;

  /* 소리와 진동. 매장에서 쓰는 물건이라 처음에는 꺼 둔다. */
  let loud = false, ctx = null, lastTick = 0;
  try { loud = localStorage.getItem('scope-sound') === '1'; } catch {}
  const beep = (hz, ms, gain = 0.05, when = 0) => { if (!loud || !ctx) return; const o = ctx.createOscillator(), a = ctx.createGain(), s = ctx.currentTime + when; o.type = 'square'; o.frequency.value = hz; a.gain.setValueAtTime(gain, s); a.gain.exponentialRampToValueAtTime(0.0001, s + ms / 1000); o.connect(a).connect(ctx.destination); o.start(s); o.stop(s + ms / 1000); };
  const wakeSound = () => { if (loud) { ctx ??= new AudioContext(); ctx.resume(); } };
  const paintSound = () => soundBtn.setAttribute('aria-pressed', String(loud));
  soundBtn.addEventListener('click', () => { loud = !loud; try { localStorage.setItem('scope-sound', loud ? '1' : '0'); } catch {} wakeSound(); beep(880, 90); if (loud) navigator.vibrate?.(30); paintSound(); });

  const btn = (cls, text, onclick) => el('button', { type: 'button', className: cls, textContent: text, onclick });
  /** 판의 높이만큼 조준원과 표시가 위로 비켜난다. 넓은 화면에서는 판이 옆에 있다. */
  const fill = (state, ...kids) => { panel.dataset.is = state; panel.replaceChildren(...kids.flat().filter(Boolean), ...(kind === 'demo' ? [picks] : [])); requestAnimationFrame(() => stage?.inset(kind !== 'camera' ? { top: 0, bottom: 0, keep: floats() } : { top: $('[data-scope-top]').offsetHeight, bottom: matchMedia('(min-width: 960px)').matches ? 0 : panel.offsetHeight })); };
  /** 사진 위에 떠 있는 단추와 글. 이름표가 이 밑으로 들어가면 안 된다. */
  const floats = () => { const o = stageEl.getBoundingClientRect(); return [$('[data-scope-close]'), soundBtn, note].filter((x) => x.textContent !== '' || x !== note).filter((x) => getComputedStyle(x).visibility !== 'hidden').map((x) => { const r = x.getBoundingClientRect(); return { x: r.x - o.x, y: r.y - o.y, w: r.width, h: r.height }; }); };
  /** 사진의 높이를 찾은 제품 수에 맞춘다. 적게 찾았으면 사진을 키우되, 찾은 제품이 옆으로 잘리지 않는 만큼만. */
  function roomFor(list) {
    const b = list.map((h) => h.box).filter(Boolean), wide = b.length ? Math.max(...b.map((x) => x.x + x.w)) - Math.min(...b.map((x) => x.x)) : 1;
    dlg.style.setProperty('--rows', list.length < 2 ? 0 : list.length <= FEW ? 1 + list.length * 2.2 : list.length + 1); dlg.dataset.few = list.length <= FEW ? 'yes' : 'no'; dlg.style.setProperty('--tall', Math.max(1, Math.min(1.6, 0.86 / wide)).toFixed(3));
  }
  const head = (text, sub) => [el('h2', { className: 'scope-say', textContent: text }), sub && el('p', { className: 'scope-sub', textContent: sub })];
  const acts = (...b) => el('div', { className: 'scope-acts' }, ...b);
  const againBtn = (cls = 'second') => btn(cls, t(kind === 'camera' ? 'scope.again' : 'scope.camera'), () => (kind === 'camera' ? aim() : tools.camera()));

  function ready(ratio = 1) { // ratio: 사진의 가로 나누기 세로
    stage?.close(); stopDemo?.(); stopDemo = null; ended = false; merged = null; photo = null; lostSay.hidden = true; note.textContent = '';
    paintSound();
    shown = []; locked = ''; at = 0; one = null;
    stage = createStage(stageEl, {
      still: () => shoot(), tap: (n) => choose(n), count: (p, v) => { const now = performance.now(); if (now - lastTick > 45) { lastTick = now; beep(520 + p * 700, 28, 0.03); } const b = at === 0 && panel.querySelector('.plate-n b'); if (b) b.textContent = v; },
      settle: () => { const b = at === 0 && shown[0]?.power && panel.querySelector('.plate-n b'); if (b) b.textContent = shown[0].power; beep(1320, 90); beep(1760, 170, 0.05, 0.1); if (loud) navigator.vibrate?.([35, 40, 70]); },
      lost: (yes) => { lostSay.hidden = !yes; }, turn: () => aim(),
      aim: ({ hold, clear }) => { const say = t(!clear ? 'scope.blur' : hold > 0.05 ? 'scope.hold' : 'scope.aim'), h = panel.querySelector('[data-aim]'); if (h && h.textContent !== say) h.textContent = say; },
    });
    dlg.dataset.kind = kind === 'camera' ? 'live' : 'still'; dlg.dataset.demo = kind === 'demo' ? 'yes' : 'no'; dlg.style.setProperty('--ratio', ratio); delete dlg.dataset.few; dlg.style.removeProperty('--rows'); dlg.style.removeProperty('--tall');
    if (!dlg.open) { dlg.showModal(); panel.focus({ preventScroll: true }); }
    stageEl.dataset.found = '';
  }
  function aim() {
    ended = false; merged = null; photo = null; lostSay.hidden = true; tools.again();
    stage.aim();
    fill('aim', el('p', { className: 'scope-say', textContent: t('scope.aim') }), acts(btn('primary', t('scope.now'), shoot), album));
    panel.firstChild.dataset.aim = '';
  }
  function shoot() {
    if (stage.state !== 'aim') return;
    wakeSound(); beep(660, 60); if (loud) navigator.vibrate?.(20);
    photo = stage.shoot(3600); begin(); tools.shot(photo);
  }
  const readSay = () => { const n = panel.querySelector('[data-n]'); if (n) n.textContent = count ? t('scope.read', { n: count }) : t('scope.read.wait'); };
  let early = '';
  /** 사진으로 잴 때는 읽은 이름을 차례로 늘어놓는다. 무엇을 읽었는지 보이고 아래가 비지 않는다. */
  const names = (texts) => { const box = panel.querySelector('.reading'); if (!box) return; const have = new Set([...box.children].map((x) => x.textContent)); for (const x of texts) if (!have.has(x)) { have.add(x); box.prepend(el('span', { textContent: x, lang: tools.lang })); } };
  const reading = () => { fill('read', el('h2', { className: 'scope-say', textContent: t('scope.reading') }), el('p', { className: 'scope-sub' }), kind === 'camera' ? null : el('div', { className: 'reading' })); panel.children[1].dataset.n = ''; panel.children[2]?.setAttribute('aria-hidden', 'true'); };
  function begin() { count = 0; early = ''; locked = ''; shown = []; at = 0; one = null; stage.read(); reading(); readSay(); }

  /* 결과 판 */
  function plate(h, n, more2 = false) {
    const i = items[h.item], best = h.power && h.power === shown[0].power, more = btn(best ? 'small dark' : 'small dark', t('scope.more'), () => close(true));
    const box = el('div', { className: `plate${best ? ' best' : ''}` }, h.box ? el('span', { className: 'plate-pic' }, crop(photo, h.box, shown.length === 1 ? 560 : 224)) : null,
      el('div', { className: 'plate-main' }, el('p', { className: 'plate-item', textContent: more2 ? t('scope.still') : h.power ? t(best ? 'scope.best' : 'scope.also', { item: i.name }) : t('scope.brand') }), el('h2', { className: 'plate-name', textContent: h.ko || h.local }), h.ko ? nameOf(h.local, 'plate-local') : null),
      h.power ? el('p', { className: 'plate-n' }, el('small', { textContent: t('scope.power') }), el('b', { textContent: h.power })) : null,
      h.power ? votes(h) : el('p', { className: 'votes', textContent: t('scan.brands.note') }), acts(more, againBtn('small')));
    return box;
  }
  /** 찾은 제품을 한 줄로 늘어놓는다. 누르면 그 제품을 크게 보고, 맨 앞을 누르면 다시 모두 본다. */
  function chips() {
    if (shown.length < 2) return null;
    const row = el('div', { className: `found${shown.length <= FEW ? ' few' : ''}` }), chip = (text, n, power, box) => { const b = el('button', { type: 'button', className: `found-one${power && power === shown[0].power ? ' best' : ''}`, onclick: () => choose(n) }, box && photo && shown.length <= FEW ? crop(photo, box) : null, el('span', { textContent: text }), power ? el('b', { textContent: power }) : null); b.setAttribute('aria-pressed', String(one === n)); return b; };
    row.dataset.pages = ''; row.setAttribute('role', 'group'); row.setAttribute('aria-label', t('scope.list'));
    row.append(chip(t('scope.all', { n: shown.length }), null), ...shown.map((h, n) => chip(h.ko || h.local, n, h.power, h.box)));
    return row;
  }
  const board = (n, early) => {
    const row = chips();
    fill('lock', row, plate(shown[n], n, early));
    if (!row) return;
    paged(row); reveal(row.querySelector('[aria-pressed="true"]')); // 고른 제품이 있는 쪽을 편다
  };
  function choose(n) { if (n === one) n = null; one = n; at = n ?? 0; stage.pick(n, kind === 'demo' ? DEMO : undefined); board(at, !ended); }
  let shown = [], locked = '', one = null; // one: 크게 보고 있는 제품. null 이면 모두
  /** 찾은 추천 제품을 모두 표시한다. 다 읽기 전에도 하나가 확인되면 먼저 표시하고, 찾는 대로 늘린다. */
  function lockOn(list, early) {
    const top = list[0], key = `${top.item}/${top.local}`, moved = key !== locked, chosen = one === null ? null : shown[one];
    const fresh = moved || list.length !== shown.length;
    shown = list; locked = key; if (kind === 'photo') roomFor(list);
    if (fresh) stage.lock(list, (h, n) => tagOf(h, n, { top: list[0].power, label: t('scope.power'), say: (x) => (x.power ? t('scan.pin', { n: x.power, name: x.ko || x.local }) : x.ko || x.local) }));
    const keep = chosen ? list.findIndex((h) => h.item === chosen.item && h.local === chosen.local) : -1;
    one = keep < 0 ? null : keep; at = one ?? 0;
    if (one !== null && fresh) stage.pick(one, kind === 'demo' ? DEMO : undefined);
    board(at, early);
    const b = moved && one === null && panel.querySelector('.plate-n b'); if (b) b.textContent = '0'; // 제품에 붙은 숫자와 함께 올라간다
  }
  function finish() {
    if (ended) return;
    ended = true;
    const { hits, brands, item } = merged, readN = extra.readN;
    const found = hits.length ? hits.slice(0, MOST) : brands.slice(0, 3);
    if (extra.error && !readN) { stage.lock([], tagOf); return void fill('none', head(t(`scan.error.${extra.error}`), t(`scan.error.${extra.error}.how`)), acts(againBtn('primary'), btn('second', t('scope.close'), () => close(false)))); }
    if (!readN) { stage.lock([], tagOf); return void fill('none', head(t('scan.blank'), t('scan.blank.how')), acts(againBtn('primary'), btn('second', t('scope.close'), () => close(false)))); }
    if (!found.length) {
      const top = items[item]?.top[0], ask = top && btn('primary', t('scope.ask'));
      if (ask) { for (const [k, v] of Object.entries(top)) if (v !== null && v !== undefined) ask.dataset[k] = v; ask.dataset.show = ''; }
      stage.lock([], tagOf);
      return void fill('none', head(t('scan.none'), top ? t('scope.none.top', { item: items[item].name, name: top.ko || top.local }) : t('scan.read.none', { n: readN })), acts(ask, btn('second', t('scope.more'), () => close(true)), againBtn()));
    }
    stageEl.dataset.found = hits.length ? 'yes' : 'brand';
    lockOn(found, false);
  }
  function close(result) { stopDemo?.(); stage?.close(); stage = null; dlg.close(); tools.close(result && (ended || shown.length > 0)); }
  $('[data-scope-close]').addEventListener('click', () => close(true));
  dlg.addEventListener('cancel', (e) => { e.preventDefault(); close(true); });
  dlg.addEventListener('close', () => { if (stage) close(true); }); // 안드로이드 뒤로 가기는 막을 수 없을 때가 있다
  // 화면을 끄거나 다른 앱으로 가면 카메라를 놓아 준다
  document.addEventListener('visibilitychange', () => { if (!stage?.live) return; if (document.hidden) stage.sleep(); else stage.wake().catch(() => close(true)); });

  return {
    get open() { return dlg.open; },
    async camera() {
      kind = 'camera'; wakeSound(); ready(); fill('aim', el('p', { className: 'scope-say', textContent: t('scope.opening') }));
      try { if (!navigator.mediaDevices?.getUserMedia) throw Object.assign(new Error(), { name: 'NotFoundError' }); await stage.camera(); } catch (e) { close(false); throw e; }
      if (stage) aim();
    },
    /** 고른 사진으로 재기. 읽는 일은 scan.js 가 한다. */
    photo(p) { kind = 'photo'; ready(p.width / p.height); photo = p; stage.still(p, 'photo'); begin(); },
    demo(p, m, reads, say, readN) {
      kind = 'demo'; ready(p.width / p.height); photo = p; merged = m; extra = { readN, error: null };
      note.textContent = say;
      fill('aim', el('p', { className: 'scope-say', textContent: t('scope.demo') }));
      const list = m.hits.length ? m.hits.slice(0, MOST) : m.brands.slice(0, 3);
      roomFor(list);
      stopDemo = playDemo(stage, p, { hits: list, reads }, { onRead: (n, r) => { count = n; if (panel.dataset.is !== 'read') reading(); readSay(); if (r) names([r.text]); }, onLock: finish });
    },
    update(m, reads, state) {
      if (!stage || kind === 'demo') return;
      merged = m; extra = state; count = state.readN;
      stage.update({ reads, done: state.done, total: state.total }); readSay(); names(reads.map((r) => r.text));
      if (state.done === state.total) finish();
      else if (m.hits.length) { const key = m.hits.slice(0, MOST).map((h) => h.local).join(); if (key !== early) { early = key; stageEl.dataset.found = 'yes'; lockOn(m.hits.slice(0, MOST), true); } }
    },
    fail(title, how) { ready(); fill('none', head(title, how), acts(btn('second', t('scope.close'), () => close(false)))); },
  };
}
