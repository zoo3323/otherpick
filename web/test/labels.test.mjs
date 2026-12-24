// 이름표 자리 잡기: 다닥다닥 붙은 제품에서도 이름표가 겹치지 않아야 한다.
import test from 'node:test';
import assert from 'node:assert/strict';
import { arrange, crowded, link } from '../src/lib/labels.js';

const room = { left: 6, top: 6, right: 384, bottom: 400 }, hit = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
test('붙어 있는 제품 아홉 개의 이름표가 서로 겹치지 않고 화면 안에 있다', () => {
  const spots = Array.from({ length: 9 }, (_, i) => ({ x: 60 + (i % 3) * 30 + Math.floor(i / 3) * 90, y: 80 + Math.floor(i / 3) * 110, w: 26, h: 44 })), sizes = spots.map((_, i) => (i ? { w: 110, h: 26 } : { w: 120, h: 60 }));
  const put = arrange(spots, sizes, room);
  put.forEach((a, i) => { assert.ok(a.x >= room.left && a.y >= room.top && a.x + a.w <= room.right && a.y + a.h <= room.bottom, `${i} 화면 밖`); put.slice(i + 1).forEach((b, j) => assert.ok(!hit(a, b), `${i}와 ${i + 1 + j} 겹침`)); });
});
test('제품이 조금 움직이면 이름표도 같은 만큼만 움직인다', () => {
  const spots = [{ x: 100, y: 200, w: 30, h: 50 }, { x: 150, y: 200, w: 30, h: 50 }], sizes = [{ w: 100, h: 40 }, { w: 90, h: 26 }], last = new Map();
  const a = arrange(spots, sizes, room, { last }), b = arrange(spots.map((s) => ({ ...s, x: s.x + 3, y: s.y - 2 })), sizes, room, { last });
  a.forEach((p, i) => { assert.ok(Math.abs(b[i].x - p.x - 3) < 0.01); assert.ok(Math.abs(b[i].y - p.y + 2) < 0.01); });
});
test('이미 놓인 이름표는 피하고, 안 보이는 제품은 건너뛴다', () => {
  const fixed = [{ x: 60, y: 120, w: 100, h: 50 }], put = arrange([null, { x: 110, y: 200, w: 30, h: 50 }, null], [undefined, { w: 90, h: 26 }], room, { fixed });
  assert.ok(!hit(put[1], fixed[0])); assert.equal(put[2], undefined);
});
test('이름표가 제품에 붙어 있으면 줄을 긋지 않는다', () => {
  const s = { x: 100, y: 100, w: 30, h: 50 };
  assert.equal(link({ x: 60, y: 44, w: 80, h: 26 }, s), null);
  assert.deepEqual(link({ x: 60, y: 10, w: 80, h: 26 }, s), [100, 36, 100, 75]);
});
test('나란한 두 제품의 이름표가 서로 뒤바뀐 자리에 놓이지 않는다', () => {
  const spots = [{ x: 145, y: 50, w: 30, h: 30 }, { x: 78, y: 50, w: 30, h: 30 }], sizes = [{ w: 138, h: 26 }, { w: 138, h: 26 }], put = arrange(spots, sizes, room, { avoid: [{ x: 12, y: 10, w: 48, h: 48 }] });
  assert.ok(!hit(...put)); assert.ok(put.every((p) => !hit(p, { x: 12, y: 10, w: 48, h: 48 })), '단추를 가림');
  const gap = (p, s) => Math.hypot(Math.max(0, s.x - s.w / 2 - p.x - p.w, p.x - s.x - s.w / 2), Math.max(0, s.y - s.h / 2 - p.y - p.h, p.y - s.y - s.h / 2));
  assert.ok(gap(put[0], spots[0]) + gap(put[1], spots[1]) <= gap(put[1], spots[0]) + gap(put[0], spots[1]) + 10);
});
test('겹친 이름표를 알아챈다', () => {
  const a = { x: 0, y: 0, w: 50, h: 20 };
  assert.ok(crowded([a, { x: 40, y: 10, w: 50, h: 20 }])); assert.ok(!crowded([a, undefined, { x: 60, y: 0, w: 50, h: 20 }])); assert.ok(crowded([a], [{ x: 10, y: 10, w: 48, h: 48 }]));
});
