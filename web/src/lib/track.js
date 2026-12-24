// 카메라가 움직여도 표시가 제품에 붙어 있게, 처음 잰 장면과 지금 장면을 맞춰 본다.
// 작은 흑백 그림(긴 쪽 160칸 안팎)만 쓰고 기기 안에서만 돈다. 화면 없이도 돈다.
// 자리 바꿈 T = { a, b, x, y }: 처음 장면의 (px, py) 는 지금 (a*px - b*py + x, b*px + a*py + y) 에 있다.

export const STILL = { a: 1, b: 0, x: 0, y: 0 };
export const at = (T, x, y) => [T.a * x - T.b * y + T.x, T.b * x + T.a * y + T.y];

export function gray(rgba) {
  const g = new Float32Array(rgba.length / 4);
  for (let i = 0; i < g.length; i++) g[i] = rgba[i * 4] * 0.3 + rgba[i * 4 + 1] * 0.59 + rgba[i * 4 + 2] * 0.11;
  return g;
}
/** 둘레 밝기를 빼서 무늬만 남긴다. 조명이나 노출이 바뀌어도 같은 무늬로 보인다. */
function pattern(g, w, h, r) {
  const sum = new Float64Array((w + 1) * (h + 1)), out = new Float32Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0, row = 0; x < w; x++) { row += g[y * w + x]; sum[(y + 1) * (w + 1) + x + 1] = sum[y * (w + 1) + x + 1] + row; }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const x0 = Math.max(0, x - r), y0 = Math.max(0, y - r), x1 = Math.min(w, x + r + 1), y1 = Math.min(h, y + r + 1);
    out[y * w + x] = g[y * w + x] - (sum[y1 * (w + 1) + x1] - sum[y0 * (w + 1) + x1] - sum[y1 * (w + 1) + x0] + sum[y0 * (w + 1) + x0]) / ((x1 - x0) * (y1 - y0));
  }
  return out;
}
function half(g, w, h) {
  const W = w >> 1, H = h >> 1, out = new Float32Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) out[y * W + x] = (g[2 * y * w + 2 * x] + g[2 * y * w + 2 * x + 1] + g[(2 * y + 1) * w + 2 * x] + g[(2 * y + 1) * w + 2 * x + 1]) / 4;
  return { g: out, w: W, h: H };
}
/** 한 장면을 세 가지 크기의 무늬로 준비한다. */
export function look(g, w, h) {
  const two = half(g, w, h), four = half(two.g, two.w, two.h);
  return { w, h, one: pattern(g, w, h, 5), two: { g: pattern(two.g, two.w, two.h, 4), w: two.w, h: two.h }, four: { g: pattern(four.g, four.w, four.h, 3), w: four.w, h: four.h } };
}
const R = 5; // 조각 하나는 11x11칸
/** 처음 장면에서 따라가기 좋은 조각을 골고루 고른다. */
export function anchor(scene) {
  const { one, w, h } = scene, cols = w >= h ? 9 : 6, rows = w >= h ? 6 : 9, spots = [];
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    let best = null;
    const x0 = Math.round(c * w / cols), x1 = Math.round((c + 1) * w / cols), y0 = Math.round(r * h / rows), y1 = Math.round((r + 1) * h / rows);
    for (let y = Math.max(R + 1, y0); y < Math.min(h - R - 1, y1); y += 2) for (let x = Math.max(R + 1, x0); x < Math.min(w - R - 1, x1); x += 2) {
      // 가로로도 세로로도 무늬가 있어야 한 자리로 정해진다. 선반 모서리처럼 한 방향뿐인 곳은 미끄러진다.
      let gx = 0, gy = 0, e = 0;
      for (let v = -R; v <= R; v += 2) for (let u = -R; u <= R; u += 2) { const i = (y + v) * w + x + u; gx += (one[i + 1] - one[i - 1]) ** 2; gy += (one[i + w] - one[i - w]) ** 2; }
      e = Math.min(gx, gy);
      if (!best || e > best.e) best = { x, y, e };
    }
    if (best && best.e > 36 * 20) spots.push(best);
  }
  for (const s of spots) { s.power = 0; for (let v = -R; v <= R; v++) for (let u = -R; u <= R; u++) s.power += one[(s.y + v) * w + s.x + u] ** 2; }
  return { scene, spots };
}

/** 흐린 그림 전체를 (dx, dy) 만큼 옮겨 가며 가장 잘 겹치는 자리를 찾는다. 돌려주는 cost 는 0이면 똑같고 1 가까우면 남남. */
function slide(ref, now, T, reach, step, k) {
  let best = { cost: Infinity, x: 0, y: 0 };
  const { g: A, w, h } = ref, B = now.g, a = T.a, b = T.b, tx = T.x / k, ty = T.y / k;
  for (let dy = -reach[1]; dy <= reach[1]; dy++) for (let dx = -reach[0]; dx <= reach[0]; dx++) {
    let diff = 0, all = 0, n = 0;
    for (let y = 1; y < h; y += step) for (let x = 1; x < w; x += step) {
      const X = Math.round(a * x - b * y + tx + dx), Y = Math.round(b * x + a * y + ty + dy);
      if (X < 0 || Y < 0 || X >= w || Y >= h) continue;
      const p = A[y * w + x], q = B[Y * w + X];
      diff += Math.abs(p - q); all += Math.abs(p) + Math.abs(q); n++;
    }
    if (n < (w * h) / (step * step) * 0.3) continue;
    const cost = diff / (all + 1e-6);
    if (cost < best.cost) best = { cost, x: dx, y: dy };
  }
  return { cost: best.cost, T: { a, b, x: T.x + best.x * k, y: T.y + best.y * k } };
}
/** 짝지은 점들에 가장 잘 맞는 자리 바꿈(이동, 크기, 기울기) */
function fit(pairs) {
  let n = pairs.length, mx = 0, my = 0, qx = 0, qy = 0;
  for (const p of pairs) { mx += p.x; my += p.y; qx += p.X; qy += p.Y; }
  mx /= n; my /= n; qx /= n; qy /= n;
  let c = 0, s = 0, d = 0;
  for (const p of pairs) { const x = p.x - mx, y = p.y - my, X = p.X - qx, Y = p.Y - qy; c += x * X + y * Y; s += x * Y - y * X; d += x * x + y * y; }
  if (d < 1) return null;
  const a = c / d, b = s / d;
  return { a, b, x: qx - (a * mx - b * my), y: qy - (b * mx + a * my) };
}
const middle = (list) => list.toSorted((p, q) => p - q)[list.length >> 1];

function refine(from, now, T, reach) {
  const { scene, spots } = from, { w, h } = scene, A = scene.one, B = now.one, pairs = [];
  let seen = 0;
  for (const s of spots) {
    const [cx, cy] = at(T, s.x, s.y);
    if (cx < R + 2 || cy < R + 2 || cx > w - R - 3 || cy > h - R - 3) continue;
    seen++;
    const cost = (dx, dy) => {
      let sum = 0;
      for (let v = -R; v <= R; v++) for (let u = -R; u <= R; u++) {
        const X = Math.round(cx + T.a * u - T.b * v) + dx, Y = Math.round(cy + T.b * u + T.a * v) + dy;
        if (X < 0 || Y < 0 || X >= w || Y >= h) { sum += 400; continue; }
        const d = A[(s.y + v) * w + s.x + u] - B[Y * w + X]; sum += d * d;
      }
      return sum;
    };
    let best = { c: Infinity, dx: 0, dy: 0 };
    for (let dy = -reach; dy <= reach; dy++) for (let dx = -reach; dx <= reach; dx++) { const c = cost(dx, dy); if (c < best.c) best = { c, dx, dy }; }
    if (best.c > s.power * 0.75) continue;
    // 칸 사이의 자리까지 어림한다
    const peak = (l, m, r) => { const d = l - 2 * m + r; return d > 0 ? Math.max(-0.5, Math.min(0.5, (l - r) / (2 * d))) : 0; };
    pairs.push({ x: s.x, y: s.y, X: Math.round(cx) + best.dx + peak(cost(best.dx - 1, best.dy), best.c, cost(best.dx + 1, best.dy)), Y: Math.round(cy) + best.dy + peak(cost(best.dx, best.dy - 1), best.c, cost(best.dx, best.dy + 1)) });
  }
  if (pairs.length < 6) return null;
  const off = pairs.map((p) => { const [x, y] = at(T, p.x, p.y); return [p.X - x, p.Y - y]; }), ox = middle(off.map((o) => o[0])), oy = middle(off.map((o) => o[1]));
  let good = pairs.filter((_, i) => Math.hypot(off[i][0] - ox, off[i][1] - oy) < 3.5), now2 = null;
  for (const limit of [2.2, 1.4]) {
    if (good.length < 6) return null;
    now2 = fit(good);
    if (!now2) return null;
    good = pairs.filter((p) => { const [x, y] = at(now2, p.x, p.y); return Math.hypot(p.X - x, p.Y - y) < limit; });
  }
  if (good.length < 6) return null;
  const T2 = fit(good), size = Math.hypot(T2.a, T2.b);
  return size > 0.4 && size < 2.5 ? { T: T2, sure: good.length / seen, n: good.length } : null;
}

/** 지금 장면에서 처음 장면이 어디로 갔는지. 못 찾으면 null. last 는 바로 앞의 답. */
export function follow(from, now, last) {
  if (last) {
    const near = slide(from.scene.two, now.two, last, [5, 5], 2, 2), r = refine(from, now, near.T, 3);
    if (r && r.sure > 0.4) return r;
  }
  // 놓쳤으면 크기를 바꿔 가며 화면 전체에서 다시 찾는다
  const { w, h } = from.scene.four;
  let best = null;
  for (const s of [1, 0.85, 1.18, 0.7, 1.4]) {
    const T = { a: s, b: 0, x: from.scene.w * (1 - s) / 2, y: from.scene.h * (1 - s) / 2 }, r = slide(from.scene.four, now.four, T, [Math.round(w * 0.55), Math.round(h * 0.55)], 2, 4);
    if (!best || r.cost < best.cost) best = r;
  }
  if (!best || best.cost > 0.8) return null;
  const close = slide(from.scene.two, now.two, best.T, [3, 3], 2, 2), r = refine(from, now, close.T, 4);
  return r && r.sure > 0.45 && r.n >= 8 ? r : null;
}

/** 두 장면이 얼마나 다른가(손떨림 보기). 0에 가까우면 멈춰 있다. */
export function moved(p, q) { let d = 0; for (let i = 0; i < p.length; i += 3) d += Math.abs(p[i] - q[i]); return d / (p.length / 3); }
/** 무늬가 얼마나 또렷한가. 흐리거나 빈 벽이면 작다. */
export function crisp(scene) { let s = 0; for (const v of scene.one) s += v * v; return Math.sqrt(s / scene.one.length); }
