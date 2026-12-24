// 이름표 자리 잡기. 제품이 다닥다닥 붙어 있어도 이름표끼리 겹치지 않고, 다른 추천 제품을 되도록 가리지 않게 한다.
// 측정기(scripts/stage.js)와 결과 사진(scripts/scan.js)이 함께 쓴다. 화면 없이도 돈다.
const over = (x, y, w, h, q, m) => Math.max(0, Math.min(x + w, q.x + q.w) - Math.max(x, q.x) + m) * Math.max(0, Math.min(y + h, q.y + q.h) - Math.max(y, q.y) + m);

const far = (x, y, w, h, q) => Math.hypot(Math.max(0, q.x - x - w, x - q.x - q.w), Math.max(0, q.y - y - h, y - q.y - q.h));

/**
 * spots: [{ x, y, w, h }] 제품 네모의 가운데와 크기(또는 null), sizes: [{ w, h }] 이름표 크기
 * room: { left, top, right, bottom } 이름표가 들어갈 자리, fixed: 이미 놓여서 피해야 할 네모들(순서는 spots 와 같다)
 * avoid: 이름표가 덮거나 가려지면 안 되는 자리(닫기 단추처럼 사진 위에 떠 있는 것)
 * last: 앞서 놓은 자리(제품에서 떨어진 만큼). 아직 괜찮으면 그대로 둔다. 카메라가 흔들릴 때 표가 튀지 않는다.
 * 돌려주는 것: [{ x, y, w, h }] 왼쪽 위 자리. 앞에 있는 것(숫자가 높은 것)부터 좋은 자리를 갖는다.
 */
export function arrange(spots, sizes, room, { fixed = [], avoid = [], last = new Map() } = {}) {
  const put = [...fixed], boxes = spots.map((s) => s && { x: s.x - s.w / 2, y: s.y - s.h / 2, w: s.w, h: s.h });
  spots.forEach((s, n) => {
    if (!s || put[n] || !sizes[n]) return;
    const { w, h } = sizes[n], inX = (x) => Math.max(room.left, Math.min(room.right - w, x)), inY = (y) => Math.max(room.top, Math.min(room.bottom - h, y));
    const cost = (x, y) => {
      let c = Math.hypot(Math.max(0, x - s.x, s.x - x - w), Math.max(0, y - s.y - s.h / 2, s.y - s.h / 2 - y - h)) + (y > s.y ? 3 : 0);
      for (const q of put) if (q) c += over(x, y, w, h, q, 4) > 0 ? 5000 + over(x, y, w, h, q, 0) : 0;
      for (const q of avoid) c += over(x, y, w, h, q, 4) > 0 ? 5000 + over(x, y, w, h, q, 0) : 0;
      boxes.forEach((q, m) => { if (q) c += over(x, y, w, h, q, 2) / (q.w * q.h) * (m === n ? 160 : m ? 120 : 260) + (m !== n && far(x, y, w, h, q) < 12 ? 16 : 0); }); // 옆 제품에 붙으면 그 제품 이름처럼 보인다
      return c;
    };
    let best = Infinity, x = inX(s.x - w / 2), y = inY(s.y - h / 2);
    const at = (X, Y, bonus = 0) => { X = inX(X); Y = inY(Y); const c = cost(X, Y) - bonus; if (c < best) { best = c; x = X; y = Y; } };
    const o = last.get(n); if (o) at(s.x + o[0], s.y + o[1], 26);
    for (let d = 0; d < 10; d++) for (const i of [0, -0.5, 0.5, -1, 1]) {
      const r = 5 + d * 13, X = s.x - w / 2 + i * w * 0.9;
      at(X, s.y - s.h / 2 - h - r); at(X, s.y + s.h / 2 + r);
      if (i) at(i < 0 ? s.x - s.w / 2 - w - r : s.x + s.w / 2 + r, s.y - h / 2 + (Math.abs(i) - 0.5) * s.h);
    }
    last.set(n, [x - s.x, y - s.y]); put[n] = { x, y, w, h };
  });
  // 두 이름표의 자리를 맞바꾸는 편이 제품에 더 가까우면 바꾼다. 줄이 다른 제품을 가로지르지 않게 한다.
  const mine = spots.map((s, n) => n).filter((n) => spots[n] && sizes[n] && !fixed[n]), gap = (n, q) => far(q.x, q.y, q.w, q.h, boxes[n]);
  for (const i of mine) for (const j of mine) {
    if (j <= i) continue;
    const to = (n, q) => ({ ...sizes[n], x: Math.max(room.left, Math.min(room.right - sizes[n].w, q.x + (q.w - sizes[n].w) / 2)), y: Math.max(room.top, Math.min(room.bottom - sizes[n].h, q.y + (q.h - sizes[n].h) / 2)) }), a = to(i, put[j]), b = to(j, put[i]);
    if (gap(i, a) + gap(j, b) > gap(i, put[i]) + gap(j, put[j]) - 10) continue;
    const busy = [...put.filter((q, n) => q && n !== i && n !== j), ...avoid], hits = (q, list) => list.some((z) => over(q.x, q.y, q.w, q.h, z, 2) > 0);
    if (hits(a, [...busy, b]) || hits(b, busy)) continue;
    for (const [n, q] of [[i, a], [j, b]]) { put[n] = q; last.set(n, [q.x - spots[n].x, q.y - spots[n].y]); }
  }
  return put;
}
/** 놓은 이름표끼리 겹치거나 덮으면 안 되는 곳을 덮었는지. 자리가 모자란다는 뜻이다. */
export const crowded = (put, avoid = []) => put.some((q, n) => q && [...put.slice(0, n), ...avoid].some((z) => z && over(q.x, q.y, q.w, q.h, z, 0) > 4));
/** 이름표에서 제품까지 잇는 줄. 바로 붙어 있으면 null */
export function link(q, s, gap = 9) {
  const x = Math.max(q.x, Math.min(q.x + q.w, s.x)), y = Math.max(q.y, Math.min(q.y + q.h, s.y)), a = Math.max(s.x - s.w / 2, Math.min(s.x + s.w / 2, x)), b = Math.max(s.y - s.h / 2, Math.min(s.y + s.h / 2, y));
  return Math.hypot(x - a, y - b) < gap ? null : [x, y, a, b];
}
