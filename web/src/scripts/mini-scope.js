// 첫 화면의 측정기 시연을 되풀이해 보여준다. 화면에 보일 때만 움직인다. 작은 그림을 누르면 그 진열대로 바꾼다.
import { createStage } from './stage.js';
import { playDemo, tagOf } from './demo.js';

const root = document.querySelector('[data-mini-scope]'), stageBox = root.querySelector('[data-mini-stage]'), credit = root.querySelector('[data-mini-credit]'), srcs = root.querySelector('[data-mini-srcs]'), said = root.querySelector('[data-mini-said]'), { on: first, list, label } = JSON.parse(document.querySelector('#mini-scope').textContent);
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, picks = [...document.querySelectorAll('[data-mini]')], links = document.querySelectorAll('[data-mini-go]');
const photos = new Map();
const load = (n) => { if (!photos.has(n)) photos.set(n, (async () => { const img = new Image(); img.src = list[n].src; await img.decode(); const c = Object.assign(document.createElement('canvas'), { width: img.naturalWidth, height: img.naturalHeight }); c.getContext('2d').drawImage(img, 0, 0); return c; })()); return photos.get(n); };
let stage = null, stop = null, next = 0, seen = false, now = first, photo = null;
const rest = () => { stop?.(); clearTimeout(next); };
function play() {
  rest(); if (!seen || !stage || !photo) return;
  const { hits, reads } = list[now], few = stageBox.clientWidth * stageBox.clientHeight < 1e5 ? 6 : hits.length; // 작은 휴대폰에서는 이름표가 제품을 덮지 않게 높은 것부터 여섯 개만
  stop = playDemo(stage, photo, { hits: hits.slice(0, few), reads }, { tag: (h, n) => tagOf(h, n, { label, still: true, top: hits[0].power }) });
  if (!calm) next = setTimeout(play, 13500);
}
async function pick(n) {
  now = n;
  for (const b of picks) b.setAttribute('aria-pressed', String(Number(b.dataset.mini) === n));
  for (const a of links) a.hash = `#sample-${n + 1}`;
  said.textContent = list[n].said;
  credit.textContent = list[n].credit; credit.href = list[n].page;
  srcs.replaceChildren(...list[n].srcs.flatMap((s, k) => [k ? ', ' : '', Object.assign(document.createElement('a'), { href: s.href, target: '_blank', rel: 'noopener', textContent: s.name })]));
  try { const c = await load(n); if (now !== n) return; photo = c; play(); } catch { photos.delete(n); }
}
for (const b of picks) b.addEventListener('click', () => pick(Number(b.dataset.mini)));
load(first).then((c) => {
  stage = createStage(stageBox);
  stage.inset({ foot: 34 }); // 아래쪽 출처 두 줄을 이름표가 덮지 않게 한다
  photo ??= c; stageBox.classList.add('ready');
  new IntersectionObserver(([e]) => { if (e.isIntersecting === seen) return; seen = e.isIntersecting; if (seen) play(); else { rest(); stage.pause(); } }, { threshold: 0.2 }).observe(stageBox);
}).catch(() => {});
