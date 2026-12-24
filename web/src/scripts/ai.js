// 언어별 답 화면. 질문 그림을 누르면 그 질문의 답만 보여준다. 고른 질문은 주소 끝에 남아서 그대로 보낼 수 있다.
import { openTab } from './tabs.js';
const root = document.querySelector('.ai'), answers = new Map([...root.querySelectorAll('[data-answer]')].map((a) => [a.dataset.answer, a])), tiles = [...root.querySelectorAll('[data-q]')], slugs = tiles.map((a) => a.dataset.q);
const nav = root.querySelector('[data-ask-nav]'), box = root.querySelector('.ai-answers'), calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
let now = null;
function open(slug, way = 0) {
  if (!answers.has(slug)) return false;
  now = slug;
  for (const [k, a] of answers) a.classList.toggle('on', k === slug);
  for (const a of tiles) { if (a.dataset.q === slug) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current'); }
  box.style.setProperty('--tint', answers.get(slug).style.getPropertyValue('--tint'));
  if (way && !calm) answers.get(slug).animate([{ opacity: 0.2, transform: `translateX(${way * 18}px)` }, { opacity: 1, transform: 'none' }], { duration: 240, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' });
  return true;
}
const go = (slug, way) => { if (open(slug, way)) history.replaceState(null, '', `#${slug}`); };
const step = (d) => go(slugs[(slugs.indexOf(now) + d + slugs.length) % slugs.length], d);
for (const a of tiles) a.addEventListener('click', (e) => {
  if (e.metaKey || e.ctrlKey || e.shiftKey) return;
  e.preventDefault(); const small = !box.checkVisibility(); go(a.dataset.q, 1);
  if (small) { openTab('v-answers'); answers.get(now).querySelector('h2').focus({ preventScroll: true }); }
});
nav.hidden = false;
for (const b of nav.querySelectorAll('button')) b.addEventListener('click', () => step(Number(b.dataset.step)));
let x = 0, y = 0;
box.addEventListener('touchstart', (e) => { [x, y] = [e.changedTouches[0].clientX, e.changedTouches[0].clientY]; }, { passive: true });
box.addEventListener('touchend', (e) => { const dx = e.changedTouches[0].clientX - x, dy = e.changedTouches[0].clientY - y; if (Math.abs(dx) > 44 && Math.abs(dx) > Math.abs(dy) * 1.5) step(dx < 0 ? 1 : -1); }, { passive: true });
const follow = () => { if (open(decodeURIComponent(location.hash.slice(1)))) openTab('v-answers'); };
open(root.dataset.first); addEventListener('hashchange', follow); follow();
