// 시연: 실제 매장 사진을 카메라처럼 훑고, 미리 읽어 둔 결과로 측정기를 움직인다.
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const node = (tag, text) => Object.assign(document.createElement(tag), { textContent: text });

/** 제품에 붙는 표. 이름과 숫자를 함께 적는다. 가장 높은 하나는 크고 노랗다. */
export function tagOf(h, n, { label, say, still = false, top = 0 }) {
  const el = document.createElement(still ? 'span' : 'button'), num = node('b', '0');
  el.className = `tag${n ? (h.power && h.power === top ? ' tie' : '') : ' best'}${h.power ? '' : ' plain'}`;
  if (!still) { el.type = 'button'; el.setAttribute('aria-pressed', 'false'); el.setAttribute('aria-label', say(h)); }
  el.append(node('span', h.ko || h.local));
  if (h.power) { num.dataset.to = h.power; if (!n) el.append(node('small', label)); el.append(num); }
  return el;
}
/** 한 번 재생하고 잠긴 채로 둔다. 돌려주는 함수를 부르면 멈춘다. */
export function playDemo(stage, photo, { hits, reads }, { tag, onRead, onLock } = {}) {
  const timers = [], later = (ms, f) => timers.push(setTimeout(f, calm() ? 0 : ms)), seen = reads.filter((r) => r.box);
  stage.still(photo, 'demo');
  // 진열대 옆쪽에서 시작해 찾을 제품이 모두 보이는 자리로 옮겨 간다
  stage.pan(hits, 0, 0.12); stage.aim(); later(250, () => stage.pan(hits, 1700)); later(700, () => stage.hush(900));
  later(1750, () => { stage.read(); onRead?.(0); });
  const order = seen.toSorted((a, b) => a.box.x - b.box.x);
  order.forEach((r, n) => later(1900 + n / order.length * 1500, () => { stage.update({ reads: order.slice(0, n + 1), done: (n + 1) / order.length * 6, total: 6 }); onRead?.(n + 1, r); }));
  later(3650, () => { if (tag) stage.lock(hits, tag); onLock?.(); });
  return () => timers.forEach(clearTimeout);
}
