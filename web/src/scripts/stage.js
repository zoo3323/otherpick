// 측정기 그림판. 카메라나 사진 위에 조준원, 읽은 자리, 추천받은 제품들을 그린다.
// 잠기면 주변은 흑백이 되고 추천받은 제품만 색이 남는다. 제품마다 이름과 숫자를 달고, 가장 높은 하나만 노랗다.
// 첫 화면의 작은 시연과 찍기 화면이 함께 쓴다.
import { arrange, crowded, link } from '../lib/labels.js';
import { STILL, anchor, at, crisp, follow, gray, look } from '../lib/track.js';

const GO = '#ffd21f', INK = '#14171c', GRID = 160, HOLD = 650;
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const out4 = (t) => 1 - (1 - Math.max(0, Math.min(1, t))) ** 4;
const span = (now, from, ms) => Math.max(0, Math.min(1, (now - from) / ms));
const mix = (a, b, t) => a + (b - a) * t;
const canvasOf = (w, h) => Object.assign(document.createElement('canvas'), { width: Math.round(w), height: Math.round(h) });

/**
 * root 안에 필요한 것: video(카메라를 쓸 때만), canvas[data-base], canvas[data-hud], [data-tags]
 * on: { still(), aim({ hold, clear }), lost(bool), tap(n), settle() }
 */
export function createStage(root, on = {}) {
  const video = root.querySelector('video'), base = root.querySelector('[data-base]'), hud = root.querySelector('[data-hud]'), tags = root.querySelector('[data-tags]');
  const g = hud.getContext('2d'), bg = base.getContext('2d');
  let W = 1, H = 1, dpr = 1, raf = 0, stream = null, photo = null, live = false, mode = 'photo';
  let state = 'off', since = 0, reads = [], hits = [], pick = 0, near = false, offs = new Map(), done = 0, total = 1, born = new Map(), settled = false;
  let inset = { top: 0, bottom: 0 }, from = null, T = null, lostAt = 0, retry = 0, calmRef = null, calmT = null, calmAt = 0, hold = 0, clear = true, shots = 0;
  let cam = null, camFrom = null, camAt = 0, camMs = 0, sway = 0, path = null, panned = [[], 0], zoomed = 0.42;
  const small = canvasOf(1, 1), sg = small.getContext('2d', { willReadFrequently: true });

  /* 크기 */
  const fit = () => {
    const r = root.getBoundingClientRect(), w = Math.max(1, r.width), h = Math.max(1, r.height), turned = live && from && Math.abs(w / h - W / H) > 0.05;
    const grew = Math.abs(w - W) + Math.abs(h - H) > 1;
    [W, H] = [w, h]; dpr = Math.min(2, devicePixelRatio || 1);
    for (const c of [base, hud]) { c.width = Math.round(W * dpr); c.height = Math.round(H * dpr); }
    small.width = Math.max(24, Math.round(GRID * W / Math.max(W, H))); small.height = Math.max(24, Math.round(GRID * H / Math.max(W, H)));
    calmRef = null;
    if (turned) { from = null; T = null; on.turn?.(); }
    if (photo && !live && cam && grew) move(aimNow(), 0);
    if (photo && !live) frame(true);
  };
  /** 지금 상태에서 봐야 할 화면 */
  const aimNow = () => (state === 'lock' ? (near && hits[pick]?.box ? aimAt(hits[pick].box, zoomed) : wideAt(hits)) : mode === 'demo' ? wideAt(...panned) : aimAt(null));
  const watch = new ResizeObserver(fit); watch.observe(root);

  /* 지금 화면에 보이는 자리(원본 화소) */
  const cover = (w, h) => { const k = Math.max(W / w, H / h); return { x: (w - W / k) / 2, y: (h - H / k) / 2, w: W / k, h: H / k }; };
  const contain = (w, h) => { const top = inset.top, room = Math.max(80, H - inset.top - inset.bottom), k = Math.min(W / w, room / h); return { x: (w - W / k) / 2, y: h / 2 - (top + room / 2) / k, w: W / k, h: H / k }; };
  /** 사진 전체. 화면과 비율이 비슷하면 가장자리를 조금 잘라 빈칸 없이 채운다. */
  const whole = () => { const c = contain(photo.width, photo.height), k = Math.max(W / photo.width, Math.max(80, H - inset.top - inset.bottom) / photo.height); return k * c.w / W < 1.35 ? centre({ x: 0.5, y: 0.5, w: 0, h: 0 }, k) : c; };
  const seen = () => cover(video.videoWidth || 1, video.videoHeight || 1);

  /* 사진 위를 움직이는 가상 카메라 */
  function aimAt(b, zoom) {
    const all = whole(), room = Math.max(80, H - inset.top - inset.bottom);
    if (!b) return all;
    const pw = Math.max(b.w * photo.width, 1), ph = Math.max(b.h * photo.height, 1);
    const floor = mode === 'demo' ? Math.max(W / photo.width, room / photo.height) : W / all.w;
    return centre(b, Math.max(floor, Math.min(W * zoom / pw, room * zoom / ph, 1.7 * dpr, Math.max(W / photo.width, room / photo.height) * 2.6)));
  }
  /** 찾은 제품이 모두 들어오는 가장 큰 화면. 화면을 꽉 채우되 제품이 넘치면 더 멀리서 본다. */
  function wideAt(list, shift = 0) {
    const all = list.map((h) => h.box).filter(Boolean), room = Math.max(80, H - inset.top - inset.bottom), fill = Math.max(W / photo.width, room / photo.height);
    if (!all.length) return mode === 'demo' ? centre({ x: 0.5, y: 0.5, w: 0, h: 0 }, fill) : aimAt(null);
    const x = Math.min(...all.map((b) => b.x)), y = Math.min(...all.map((b) => b.y)), u = { x, y, w: Math.max(...all.map((b) => b.x + b.w)) - x, h: Math.max(...all.map((b) => b.y + b.h)) - y };
    const small = W / contain(photo.width, photo.height).w, k = Math.max(small, Math.min(fill, W * 0.9 / (u.w * photo.width), room * 0.84 / (u.h * photo.height)));
    // 화면에 검은 빈 곳을 남기지 않는다. 다 들어오지 않으면 가장 높은 제품을 포함해 제일 많이 보이는 자리를 고른다.
    if (k < fill * 0.98 && (mode === 'demo' || fill / small < 1.6)) {
      const w = W / fill / photo.width * 0.94, h = room / fill / photo.height * 0.94, mids = all.map((b) => [b.x + b.w / 2, b.y + b.h / 2]), [bx, by] = mids[0];
      const slide = (size, now, i) => { let top = null; for (let a = Math.max(0, now - size); a <= Math.min(1 - size, now) + 1e-6; a += 0.01) { const n = mids.filter((m) => m[i] >= a + 0.02 && m[i] <= a + size - 0.02).length; if (!top || n > top.n) top = { a, n, z: a }; else if (n === top.n) top.z = a; } return top ? (top.a + top.z) / 2 : (1 - size) / 2; };
      const x = slide(Math.min(1, w), bx, 0), y = slide(Math.min(1, h), by, 1);
      return centre({ x: x + shift, y, w: Math.min(1, w), h: Math.min(1, h) }, shift ? fill * 1.12 : fill);
    }
    return centre(shift ? { ...u, x: u.x + shift } : u, shift ? k * 1.16 : k);
  }
  function centre(b, k) {
    const room = Math.max(80, H - inset.top - inset.bottom), v = { w: W / k, h: H / k }, mid = (inset.top + room / 2) / H;
    v.x = (b.x + b.w / 2) * photo.width - v.w / 2; v.y = (b.y + b.h / 2) * photo.height - v.h * mid;
    // 사진이 화면보다 크면 사진 밖이 보이지 않게 한다
    const keep = (p, size, full, a, z) => (size * (z - a) >= full ? full / 2 - size * (a + z) / 2 : Math.max(-size * a, Math.min(full - size * z, p)));
    v.x = keep(v.x, v.w, photo.width, 0, 1); v.y = keep(v.y, v.h, photo.height, inset.top / H, (inset.top + room) / H);
    return v;
  }
  function move(to, ms) { camFrom = cam ?? to; camAt = performance.now(); camMs = calm() ? 0 : ms; cam = to; }
  function lens(now) {
    if (live) return seen();
    const p = camMs ? out4((now - camAt) / camMs) : 1, v = {};
    for (const k of ['x', 'y', 'w', 'h']) v[k] = mix((camFrom ?? cam)[k], cam[k], p);
    if (sway && !calm()) { const s = v.w * sway, drift = (p, low, high, d) => (high <= low ? p : Math.max(Math.min(low, p), Math.min(Math.max(high, p), p + d))); // 사진이 화면보다 작은 쪽으로는 흔들지 않는다
      v.x = drift(v.x, 0, photo.width - v.w, Math.sin(now / 1700) * s); v.y = drift(v.y, -v.h * inset.top / H, photo.height - v.h * (H - inset.bottom) / H, Math.sin(now / 2300 + 1) * s * 0.6); }
    return v;
  }

  /* 사진 속 네모(0~1)가 지금 화면 어디에 있나 */
  function spot(b, v) {
    if (live) {
      if (!T) return null;
      const [x, y] = at(T, (b.x + b.w / 2) * small.width, (b.y + b.h / 2) * small.height), k = Math.hypot(T.a, T.b);
      return { x: x / small.width * W, y: y / small.height * H, w: b.w * W * k, h: b.h * H * k, turn: Math.atan2(T.b, T.a) };
    }
    const k = W / v.w;
    return { x: ((b.x + b.w / 2) * photo.width - v.x) * k, y: ((b.y + b.h / 2) * photo.height - v.y) * k, w: b.w * photo.width * k, h: b.h * photo.height * k, turn: 0 };
  }
  const padded = (s) => ({ ...s, w: Math.max(s.w, 18) + 10, h: Math.max(s.h, 18) + 10 });

  /* 그리기 */
  const stroke = (color, width, draw, edge = 3) => { g.lineJoin = 'round'; g.lineCap = 'round'; for (const [c, w] of edge ? [[INK, width + edge], [color, width]] : [[color, width]]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); draw(); g.stroke(); } };
  function corners(s, color, width, alpha = 1) {
    const { x, y, w, h, turn = 0 } = s, l = Math.max(6, Math.min(30, Math.min(w, h) * 0.3)), a = w / 2, b = h / 2;
    g.save(); g.globalAlpha = alpha; g.translate(x, y); g.rotate(turn);
    stroke(color, width, () => { for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { g.moveTo(i * a, j * (b - l)); g.lineTo(i * a, j * b); g.lineTo(i * (a - l), j * b); } });
    g.restore();
  }
  const ringAt = () => { const room = H - inset.top - inset.bottom; return { x: W / 2, y: inset.top + room / 2, r: Math.max(48, Math.min(W * 0.36, room * 0.36)) }; };
  function ring(now, { x, y, r }, part, alpha) {
    g.save(); g.globalAlpha = alpha; g.translate(x, y);
    const turn = calm() ? 0 : now / (state === 'read' ? 900 : 5200);
    stroke('#fff', 2.5, () => { for (let i = 0; i < 48; i++) { const a = i / 48 * Math.PI * 2 + turn, l = i % 4 ? 5 : 11; g.moveTo(Math.cos(a) * (r + 7), Math.sin(a) * (r + 7)); g.lineTo(Math.cos(a) * (r + 7 + l), Math.sin(a) * (r + 7 + l)); } }, 2);
    stroke('#fff', 1.5, () => g.arc(0, 0, r, 0, Math.PI * 2), 2);
    if (part > 0.01) stroke('#fff', 6, () => g.arc(0, 0, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, part)));
    g.restore();
  }
  const source = () => (live ? video : photo);
  function paste(ctx, v) {
    const s = source(), sw = live ? video.videoWidth : photo.width, sh = live ? video.videoHeight : photo.height, k = W / v.w;
    // 사진 밖으로 나간 부분은 그리지 않는다
    const x0 = Math.max(0, v.x), y0 = Math.max(0, v.y), x1 = Math.min(sw, v.x + v.w), y1 = Math.min(sh, v.y + v.h);
    if (x1 > x0 && y1 > y0) ctx.drawImage(s, x0, y0, x1 - x0, y1 - y0, (x0 - v.x) * k, (y0 - v.y) * k, (x1 - x0) * k, (y1 - y0) * k);
  }
  /** 이 제품만 색을 남긴다 */
  function light(s, v, alpha) {
    if (alpha <= 0) return;
    g.save(); g.globalAlpha = alpha; g.beginPath();
    const c = Math.cos(s.turn), q = Math.sin(s.turn), p = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => [s.x + i * s.w / 2 * c - j * s.h / 2 * q, s.y + i * s.w / 2 * q + j * s.h / 2 * c]);
    g.moveTo(...p[0]); for (const x of p.slice(1)) g.lineTo(...x); g.closePath(); g.clip();
    paste(g, v); g.restore();
  }
  let bar = 0, hushAt = 0, hushMs = 1;
  function draw(now, v) {
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
    const c = ringAt(), t = now - since;
    if (state === 'aim') ring(now, c, hushAt ? span(now, hushAt, hushMs) : hold, out4(t / 400));
    if (state === 'read') {
      // 답이 오지 않는 동안에도 조금씩 차오른다. 다 온 것처럼 보이지는 않게 한다.
      bar = Math.max(bar, bar + (Math.min(0.97, (done + 0.85 * (1 - Math.exp(-t / 5200))) / total) - bar) * 0.06);
      ring(now, c, bar, 1);
      if (!calm()) {
        const y = inset.top + (H - inset.top - inset.bottom) * (0.5 - 0.5 * Math.cos(now / 620)), grad = g.createLinearGradient(0, y - 46, 0, y + 46);
        grad.addColorStop(0, 'rgba(255,255,255,0)'); grad.addColorStop(0.5, 'rgba(255,255,255,.34)'); grad.addColorStop(1, 'rgba(255,255,255,0)');
        // 사진이 화면보다 작으면 사진 위에서만 훑는다
        const k = W / v.w, x0 = live ? 0 : Math.max(0, -v.x * k), y0 = live ? 0 : Math.max(0, -v.y * k), x1 = live ? W : Math.min(W, (photo.width - v.x) * k), y1 = live ? H : Math.min(H, (photo.height - v.y) * k);
        g.save(); g.beginPath(); g.rect(x0, y0, x1 - x0, y1 - y0); g.clip(); g.fillStyle = grad; g.fillRect(0, y - 46, W, 92); g.restore();
      }
    }
    if (state === 'read' || state === 'lock') {
      const fade = state === 'lock' ? 1 - span(now, since, 500) * 0.6 : 1;
      if (state === 'read') for (const r of reads) {
        const s = r.box && spot(r.box, v); if (!s) continue;
        if (!born.has(r)) born.set(r, now);
        const p = calm() ? 1 : out4((now - born.get(r)) / 380), z = mix(1.5, 1, p);
        corners({ ...s, w: (s.w + 4) * z, h: (s.h + 4) * z }, '#fff', s.w < 40 ? 1.5 : 2, p * 0.9 * fade);
      }
    }
    if (state === 'lock') {
      const spots = hits.map((h) => (h.box ? spot(h.box, v) : null)).map((s) => s && padded(s)), put = place(spots, t);
      hits.forEach((h, n) => { if (spots[n]) light(spots[n], v, out4((t - (n ? wait(n) : 120)) / 420)); });
      // 숫자표가 제품에서 떨어져 있으면 줄로 잇는다
      hits.forEach((h, n) => { if (put[n] && spots[n]) tie(put[n], spots[n], first(h) ? GO : '#fff', out4((t - (n ? wait(n) : 480)) / 300)); });
      hits.forEach((h, n) => {
        const s = spots[n]; if (!s) return;
        if (n) { corners(s, first(h) ? GO : '#fff', near && n === pick ? 5 : 2.5, out4((t - wait(n)) / 300)); return; }
        const p = calm() ? 1 : out4((t - 60) / 560), color = h.power ? GO : '#fff';
        corners({ x: mix(c.x, s.x, p), y: mix(c.y, s.y, p), w: mix(c.r * 2, s.w, p), h: mix(c.r * 2, s.h, p), turn: s.turn * p }, color, s.w < 60 ? 4 : 6);
        const wave = span(now, since + 470, 620);
        if (!calm() && wave > 0 && wave < 1) { g.save(); g.globalAlpha = 1 - wave; stroke(color, 4, () => g.arc(s.x, s.y, Math.max(s.w, s.h) * (0.6 + wave * 0.9), 0, Math.PI * 2), 0); g.restore(); }
      });
      if (!settled && t > 1350) { settled = true; on.settle?.(); }
    }
  }
  const first = (h) => h.power && h.power === hits[0].power; // 숫자가 같으면 함께 노랗다
  const wait = (n) => 620 + n * 110; // 가장 높은 제품이 먼저, 나머지는 차례로
  /** 이름표와 제품을 잇는 줄 */
  function tie(q, s, color, alpha) {
    const l = alpha > 0 && !q.off && link(q, s); if (!l) return;
    g.save(); g.globalAlpha = alpha; stroke(color, 2.5, () => { g.moveTo(l[0], l[1]); g.lineTo(l[2], l[3]); }); g.restore();
  }
  /** 이름과 숫자를 제품 가까이에 놓는다. 화면 밖에 있으면 가장 높은 제품만 가장자리에서 그쪽을 가리킨다. */
  function place(spots, t) {
    const list = [...tags.children], fixed = [], sizes = [], room = { left: 6, right: W - 6, top: inset.top + 6, bottom: H - inset.bottom - (inset.foot ?? 0) - 6 };
    list.forEach((el, n) => {
      const s = spots[n], side = !s ? null : s.x < 8 ? 180 : s.x > W - 8 ? 0 : s.y < inset.top ? -90 : s.y > H - inset.bottom ? 90 : null, off = side !== null;
      el.hidden = !s || (off && n > 0); if (el.hidden) return;
      el.classList.toggle('off', off); // 크기를 재기 전에 바꾼다. 화면 밖을 가리킬 때는 이름표가 작다.
      const w = el.offsetWidth, h = el.offsetHeight; sizes[n] = { w, h };
      if (!off) return;
      const tall = Math.abs(side) === 90 ? 20 : 6;
      fixed[n] = { off, w, h, x: Math.max(24, Math.min(W - w - 24, s.x - w / 2)), y: Math.max(inset.top + tall, Math.min(H - inset.bottom - tall - h, s.y - h / 2)) };
      for (const q of inset.keep ?? []) if (fixed[n].x < q.x + q.w && fixed[n].x + w > q.x && fixed[n].y < q.y + q.h && fixed[n].y + h > q.y) fixed[n].y = q.y + q.h + 6;
      el.style.setProperty('--to', `${side}deg`); el.style.setProperty('--far', `${(tall === 20 ? h : w) / 2 + 6}px`);
    });
    const lay = () => arrange(spots.map((s, n) => (sizes[n] ? s : null)), sizes, room, { fixed, avoid: inset.keep, last: offs });
    let put = lay();
    // 사진이 작아서 이름표가 겹치면 숫자가 낮은 것부터 이름을 떼고 숫자만 남긴다. 이름은 아래 목록에 있다.
    for (let n = list.length - 1; n > 0 && crowded(put, inset.keep); n--) {
      if (!sizes[n] || list[n].matches('.bare, .plain')) continue;
      list[n].classList.add('bare'); sizes[n] = { w: list[n].offsetWidth, h: list[n].offsetHeight }; offs.clear(); put = lay();
    }
    list.forEach((el, n) => {
      if (!put[n]) return;
      const from = n ? wait(n) : 480, p = calm() ? 1 : out4((t - from) / 900), num = el.querySelector('b');
      el.style.transform = `translate(${put[n].x.toFixed(1)}px, ${put[n].y.toFixed(1)}px)`;
      el.style.opacity = t > from || calm() ? 1 : 0;
      if (num && num.dataset.to) { const v = String(Math.round(num.dataset.to * p)); if (num.textContent !== v) { num.textContent = v; if (n === 0) on.count?.(p, v); } }
    });
    return put;
  }

  /* 카메라: 멈췄는지 보고, 찍은 뒤에는 따라간다 */
  function glance() {
    const v = seen(); sg.drawImage(video, v.x, v.y, v.w, v.h, 0, 0, small.width, small.height);
    return look(gray(sg.getImageData(0, 0, small.width, small.height).data), small.width, small.height);
  }
  const gap = (A) => { const [x, y] = at(A, small.width / 2, small.height / 2); return Math.hypot(x - small.width / 2, y - small.height / 2); };
  function steady(now) {
    const scene = glance(); clear = crisp(scene) > 7;
    if (clear && calmRef) { const r = follow(calmRef, scene, calmT); calmT = r?.T ?? null; if (!r || gap(r.T) > 3.2 || Math.abs(Math.hypot(r.T.a, r.T.b) - 1) > 0.05) calmRef = null; } else calmRef = null;
    if (!calmRef && clear) { const a = anchor(scene); if (a.spots.length >= 10) { calmRef = a; calmT = STILL; calmAt = now; } }
    // 처음 1초는 겨눌 시간을 준다
    hold = calmRef ? span(now, Math.max(calmAt, since + 900), HOLD) : 0;
    on.aim?.({ hold, clear });
    if (hold >= 1 && !shots) { shots++; on.still?.(); }
  }
  function track(now) {
    if (!from || (!T && now < retry)) return;
    const r = follow(from, glance(), T);
    if (r) { T = T ? Object.fromEntries(Object.keys(r.T).map((k) => [k, mix(T[k], r.T[k], 0.72)])) : r.T; if (lostAt) on.lost?.(false); lostAt = 0; }
    else { T = null; retry = now + 220; if (!lostAt) lostAt = now; else if (now - lostAt > 900) on.lost?.(true); }
  }

  let beat = 0;
  function frame(once) {
    const now = performance.now();
    if (live) {
      if (video.readyState >= 2 && now - beat > 30) { beat = now; if (state === 'aim') steady(now); else if (state === 'read' || state === 'lock') track(now); }
      if (video.videoWidth) draw(now, seen());
    } else if (photo && cam) {
      const v = lens(now);
      bg.setTransform(dpr, 0, 0, dpr, 0, 0); bg.fillStyle = INK; bg.fillRect(0, 0, W, H); bg.imageSmoothingQuality = 'high'; paste(bg, v);
      draw(now, v);
    }
    if (once !== true) raf = requestAnimationFrame(frame);
  }
  const start = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(frame); };
  const set = (s) => { state = s; since = performance.now(); root.dataset.stage = s; settled = false; if (s !== 'lock') tags.replaceChildren(); };

  return {
    get state() { return state; }, get live() { return live; }, get size() { return [W, H]; },
    inset(v) { inset = { ...inset, ...v }; if (!live && photo && cam && state !== 'aim' && (mode === 'photo' || state === 'lock')) move(aimNow(), 500); },
    async camera() {
      stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 3840 }, height: { ideal: 2160 }, frameRate: { ideal: 30 } } });
      video.srcObject = stream; await video.play();
      live = true; root.dataset.live = ''; start();
    },
    aim() { from = null; T = null; calmRef = null; hold = 0; hushAt = 0; shots = 0; reads = []; hits = []; born.clear(); bar = 0; lostAt = 0; set('aim'); },
    /** 지금 보이는 만큼을 원본 크기로 찍고, 그 자리를 따라가기 시작한다 */
    shoot(limit) {
      const v = seen(), k = Math.min(1, limit / Math.max(v.w, v.h)), c = canvasOf(v.w * k, v.h * k);
      c.getContext('2d').drawImage(video, v.x, v.y, v.w, v.h, 0, 0, c.width, c.height);
      from = anchor(glance()); T = STILL; photo = c;
      return c;
    },
    still(p, how = 'photo') { live = false; delete root.dataset.live; photo = p; mode = how; sway = how === 'demo' ? 0.012 : 0; cam = null; fit(); move(aimAt(null), 0); if (how === 'photo') camFrom = cam; start(); },
    /** 시연: 찾을 제품이 모두 보이는 화면으로 ms 동안 옮겨 간다. shift 는 옆으로 비껴 서서 시작하는 만큼. */
    pan(list, ms, shift = 0) { panned = [list, shift]; move(wideAt(list, shift), ms); },
    /** 시연에서 조준원이 차오르게 한다 */
    hush(ms) { hushAt = performance.now(); hushMs = ms; },
    read() { bar = 0; done = 0; if (state !== 'read') set('read'); },
    update(next) { ({ reads = reads, done = done, total = total } = next); },
    /** 찾은 제품을 모두 표시한다. 이미 잠긴 뒤에 목록만 늘면 가장 높은 제품이 바뀔 때만 다시 조인다. */
    lock(list, tagOf) {
      const same = state === 'lock' && list[0] && hits[0]?.local === list[0].local && hits[0]?.item === list[0].item, before = since;
      hits = list; pick = 0; near = false; offs.clear(); set('lock'); if (same) { since = before; settled = true; }
      tags.replaceChildren(...list.map((h, n) => { const b = tagOf(h, n); b.addEventListener?.('click', () => on.tap?.(n)); return b; }));
      if (!live) move(wideAt(list), 900);
    },
    /** 제품 하나를 크게 본다. null 이면 다시 전체. */
    pick(n, zoom = 0.42) { zoomed = zoom; near = n !== null; pick = n ?? 0; offs.clear(); [...tags.children].forEach((b, i) => b.setAttribute('aria-pressed', String(i === n))); if (!live) move(near && hits[pick]?.box ? aimAt(hits[pick].box, zoom) : wideAt(hits), 700); },
    pause() { cancelAnimationFrame(raf); }, resume() { start(); },
    sleep() { for (const s of stream?.getTracks() ?? []) s.stop(); stream = null; cancelAnimationFrame(raf); },
    async wake() { if (live && !stream) await this.camera(); },
    close() { this.sleep(); watch.disconnect(); if (video) video.srcObject = null; tags.replaceChildren(); g.clearRect(0, 0, W, H); live = false; state = 'off'; delete root.dataset.live; delete root.dataset.stage; },
  };
}
