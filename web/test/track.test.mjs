import test from 'node:test';
import assert from 'node:assert/strict';
import { STILL, anchor, at, crisp, follow, look, moved } from '../src/lib/track.js';

// 크기와 색이 제각각인 네모가 깔린 가짜 진열대. 자리 바꿈을 거꾸로 풀어 "움직인 뒤의 장면"을 그린다.
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const boxes = Array.from({ length: 420 }, () => [rnd() * 400 - 120, rnd() * 400 - 120, 3 + rnd() * 14, 3 + rnd() * 16, rnd() * 220]);
const world = (x, y) => { let v = 90; for (const [bx, by, w, h, c] of boxes) if (x >= bx && y >= by && x < bx + w && y < by + h) v = c; return v; };
const W = 90, H = 160;
const draw = (T, light = 1) => { const g = new Float32Array(W * H), d = T.a * T.a + T.b * T.b; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let s = 0; for (const [u, v] of [[0.25, 0.25], [0.75, 0.75]]) { const X = x + u - T.x, Y = y + v - T.y; s += world((T.a * X + T.b * Y) / d, (T.a * Y - T.b * X) / d); } g[y * W + x] = s / 2 * light + (light - 1) * 30; } return look(g, W, H); };
const turn = (deg, s, x, y) => { const r = deg * Math.PI / 180; return { a: Math.cos(r) * s, b: Math.sin(r) * s, x, y }; };
const wrong = (T, U) => Math.max(...[[20, 30], [70, 30], [45, 80], [20, 130], [70, 130]].map(([x, y]) => { const [p, q] = at(T, x, y), [r, s] = at(U, x, y); return Math.hypot(p - r, q - s); }));
const from = anchor(draw(STILL));

test('조금씩 움직이고 기울고 다가가도 자리를 따라간다', () => {
  let last = STILL;
  for (let i = 1; i <= 14; i++) {
    const real = turn(i * 0.5, 1 + i * 0.018, i * 2.4, -i * 2), r = follow(from, draw(real, 1 + i * 0.02), last);
    assert.ok(r, `${i}번째에서 놓침`); assert.ok(wrong(r.T, real) < 1.6, `${i}번째 오차 ${wrong(r.T, real).toFixed(2)}`); last = r.T;
  }
});
test('갑자기 크게 움직여도 다시 찾는다', () => { const real = turn(0, 1, 30, -42), r = follow(from, draw(real), null); assert.ok(r); assert.ok(wrong(r.T, real) < 1.6); });
test('다른 진열대를 비추면 붙이지 않는다', () => { assert.equal(follow(from, draw(turn(0, 1, 5000, 5000)), STILL), null); assert.equal(follow(from, draw(turn(0, 1, -210, 190)), STILL), null); });
test('멈춤과 또렷함을 잰다', () => { const a = draw(STILL); assert.ok(moved(a.one, a.one) === 0); assert.ok(moved(a.one, draw(turn(0, 1, 5, 0)).one) > 5); assert.ok(crisp(a) > 10); assert.ok(crisp(look(new Float32Array(W * H).fill(80), W, H)) < 1); });
