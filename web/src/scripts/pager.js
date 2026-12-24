// 한 화면에 들어오는 만큼만 보여주고 나머지는 단추나 옆으로 밀기로 넘긴다. 스크롤을 만들지 않는다.
// [data-pages] 의 바로 아래 자식이 한 줄씩이다. 나누는 셈은 lib/pages.js 에 있다.
import { t } from '../lib/copy-ui.js';
import { pagesOf } from '../lib/pages.js';

const made = new Map(), alive = () => { for (const b of made.keys()) if (!b.isConnected) made.delete(b); return made; }, calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const button = (label, d) => { const b = Object.assign(document.createElement('button'), { type: 'button', innerHTML: `<svg class="icon" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>` }); b.setAttribute('aria-label', label); return b; };

function pager(box) {
  const bar = Object.assign(document.createElement('div'), { className: 'pager', hidden: true }), say = document.createElement('span');
  const prev = button(t('pager.prev'), 'M15 5l-7 7 7 7'), next = button(t('pager.next'), 'M9 5l7 7-7 7');
  say.setAttribute('aria-live', 'polite'); bar.append(prev, say, next); box.after(bar);
  let pages = [[]], at = 0, size = '';
  const measure = () => `${box.clientWidth}x${box.clientHeight}`;
  function paint() {
    const on = new Set(pages[at]);
    for (const k of box.children) k.classList.toggle('pg-off', pages.length > 1 && !on.has(k));
    say.textContent = `${at + 1} / ${pages.length}`; prev.disabled = !at; next.disabled = at === pages.length - 1;
    size = measure();
  }
  function layout() {
    if (!box.clientWidth || /auto|scroll/.test(getComputedStyle(box).overflowY)) return; // 접혀 있거나 다른 탭에 있다. 떠 있는 목록은 나누지 않는다
    const stay = pages[at]?.[0];
    for (const k of box.children) k.classList.remove('pg-off');
    const split = () => {
      const kids = [...box.children].filter((k) => k.offsetHeight), rows = [], pad = parseFloat(getComputedStyle(box).paddingTop) + parseFloat(getComputedStyle(box).paddingBottom);
      for (const k of kids) { const top = k.offsetTop, bottom = top + k.offsetHeight, last = rows.at(-1); if (last && top < last.bottom - 1) { last.kids.push(k); last.bottom = Math.max(last.bottom, bottom); } else rows.push({ top, bottom, kids: [k] }); }
      return pagesOf(rows, box.clientHeight - pad).map((p) => p.flatMap((n) => rows[n].kids));
    };
    bar.hidden = true; pages = split();
    if (pages.length > 1) { bar.hidden = false; pages = split(); } // 넘기는 단추가 차지하는 높이를 빼고 다시 센다
    const keep = pages.findIndex((p) => p.includes(stay)); at = keep < 0 ? 0 : keep;
    paint();
  }
  const go = (n) => {
    const to = Math.max(0, Math.min(pages.length - 1, n)), way = to - at; if (!way) return;
    at = to; paint();
    if (!calm()) box.animate([{ opacity: 0.2, transform: `translateX(${way > 0 ? 18 : -18}px)` }, { opacity: 1, transform: 'none' }], { duration: 240, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' });
  };
  prev.onclick = () => go(at - 1); next.onclick = () => go(at + 1);
  let x = 0, y = 0;
  box.addEventListener('touchstart', (e) => { [x, y] = [e.changedTouches[0].clientX, e.changedTouches[0].clientY]; }, { passive: true });
  box.addEventListener('touchend', (e) => { const dx = e.changedTouches[0].clientX - x, dy = e.changedTouches[0].clientY - y; if (Math.abs(dx) > 44 && Math.abs(dx) > Math.abs(dy) * 1.5) go(at + (dx < 0 ? 1 : -1)); }, { passive: true });
  new ResizeObserver(() => { if (measure() !== size) layout(); }).observe(box);
  // 줄이 늘거나 줄거나 감춰지면 다시 나눈다. 줄 안에서 일어난 일(줄에 딸린 창을 여는 것 등)에는 움직이지 않는다
  new MutationObserver((all) => { const list = all.filter((m) => (m.type === 'childList' ? m.target : m.target.parentElement) === box); if (!list.length) return; if (list.some((m) => m.type === 'attributes')) at = 0; layout(); }).observe(box, { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden'] });
  layout();
  return { layout, show(el) { const n = pages.findIndex((p) => p.some((k) => k.contains(el))); if (n >= 0) { at = n; paint(); } } };
}
/** 이 요소가 들어 있는 쪽을 편다 */
export function reveal(el) { for (let box = el.closest('[data-pages]'); box; box = box.parentElement.closest('[data-pages]')) { made.get(box)?.layout(); made.get(box)?.show(el); } }
export const relayout = () => { for (const p of alive().values()) p.layout(); };
/** 나중에 만든 목록을 쪽으로 나눈다. 화면에 붙인 다음에 부른다. */
export function paged(box) { alive(); if (!made.has(box)) made.set(box, pager(box)); return box; }
document.querySelectorAll('[data-pages]').forEach(paged);
addEventListener('resize', relayout);
document.fonts?.ready.then(relayout);
