// 그림 시트(web/art)를 품목별 정사각 그림으로 자른다. 물건을 가운데 두고, 바탕은 묶음마다 정한 옅은 색 하나로 맞춘다.
import sharp from 'sharp';
import { readFile, mkdir, rm } from 'node:fs/promises';
const root = new URL('../', import.meta.url);
const cfg = JSON.parse(await readFile(new URL('content/items.config.json', root), 'utf8'));
const GRID = { beauty: [3, 4], food: [3, 3], drink: [3, 3], home: [3, 3], fun: [3, 2] };
const OUT = 560, FILL = 0.76; // 물건의 긴 쪽이 칸에서 차지하는 비율
const out = new URL('src/assets/items/', root);
await rm(out, { recursive: true, force: true });
await mkdir(out, { recursive: true });
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
for (const ch of cfg.chapters) {
  const [cols, rows] = GRID[ch.id], tint = rgb(ch.tint);
  const { data, info } = await sharp(decodeURIComponent(new URL(`art/${ch.id}.png`, root).pathname)).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width: W, height: H } = info, N = W * H;
  // 자리마다 조금씩 다른 바탕색을 칸 네 귀퉁이에서 재어 이어 붙인다.
  const med = (a) => a.sort((p, q) => p - q)[a.length >> 1];
  const probe = (cx, cy) => { const v = [[], [], []]; for (let y = Math.max(0, cy - 9); y < Math.min(H, cy + 9); y++) for (let x = Math.max(0, cx - 9); x < Math.min(W, cx + 9); x++) for (let k = 0; k < 3; k++) v[k].push(data[(y * W + x) * 3 + k]); return v.map(med); };
  const base = [[4, 4], [W - 5, 4], [4, H - 5], [W - 5, H - 5]].map(([x, y]) => probe(x, y));
  const bgAt = (x, y, k) => { const u = x / W, v = y / H; return (base[0][k] * (1 - u) + base[1][k] * u) * (1 - v) + (base[2][k] * (1 - u) + base[3][k] * u) * v; };
  const far = new Uint8Array(N);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = y * W + x; far[i] = Math.hypot(...[0, 1, 2].map((k) => data[i * 3 + k] - bgAt(x, y, k))) > 26 ? 1 : 0; }
  // 붙어 있는 덩어리를 찾아 가운데가 속한 칸에 준다.
  const label = new Int32Array(N).fill(-1), stack = [], cells = Array.from({ length: cols * rows }, () => ({ x0: W, y0: H, x1: 0, y1: 0, n: 0 }));
  for (let s = 0; s < N; s++) {
    if (!far[s] || label[s] >= 0) continue;
    const c = { n: 0, sx: 0, sy: 0, x0: W, y0: H, x1: 0, y1: 0 }; label[s] = s; stack.push(s);
    while (stack.length) { const i = stack.pop(), x = i % W, y = (i / W) | 0; c.n++; c.sx += x; c.sy += y; c.x0 = Math.min(c.x0, x); c.x1 = Math.max(c.x1, x); c.y0 = Math.min(c.y0, y); c.y1 = Math.max(c.y1, y);
      for (const j of [x ? i - 1 : -1, x < W - 1 ? i + 1 : -1, i - W, i + W]) if (j >= 0 && j < N && far[j] && label[j] < 0) { label[j] = s; stack.push(j); } }
    if (c.n < 150) continue;
    const cell = cells[Math.min(rows - 1, Math.floor(c.sy / c.n / (H / rows))) * cols + Math.min(cols - 1, Math.floor(c.sx / c.n / (W / cols)))];
    cell.n += c.n; cell.x0 = Math.min(cell.x0, c.x0); cell.x1 = Math.max(cell.x1, c.x1); cell.y0 = Math.min(cell.y0, c.y0); cell.y1 = Math.max(cell.y1, c.y1);
  }
  for (let n = 0; n < ch.items.length; n++) {
    const c = cells[n], w = c.x1 - c.x0, h = c.y1 - c.y0, side = Math.round(Math.max(w, h) / FILL);
    const left = Math.round((c.x0 + c.x1) / 2 - side / 2), top = Math.round((c.y0 + c.y1) / 2 - side / 2 + side * 0.01);
    // 물건 둘레의 실제 바탕색을 다시 재어, 바탕과 거의 같은 곳은 정한 색으로 완전히 덮는다.
    const ring = [[], [], []];
    for (let y = c.y0 - 14; y <= c.y1 + 14; y += 2) for (let x = c.x0 - 14; x <= c.x1 + 14; x += 2) if (x >= 0 && y >= 0 && x < W && y < H && (x < c.x0 - 6 || x > c.x1 + 6 || y < c.y0 - 6)) for (let k = 0; k < 3; k++) ring[k].push(data[(y * W + x) * 3 + k]);
    const near = ring.map(med);
    const buf = Buffer.alloc(side * side * 3), M = 34; // 그림자가 이어지는 폭
    for (let y = 0; y < side; y++) for (let x = 0; x < side; x++) {
      const X = left + x, Y = top + y, o = (y * side + x) * 3;
      // 옆 칸 물건이 끼어들면 그 자리는 바탕으로 덮는다.
      const own = X >= c.x0 && X <= c.x1 && Y >= c.y0 && Y <= c.y1, theirs = !own && cells.some((o, k) => k !== n && X >= o.x0 - 14 && X <= o.x1 + 14 && Y >= o.y0 - 14 && Y <= o.y1 + 14);
      const inside = X >= 0 && Y >= 0 && X < W && Y < H && !theirs;
      // 물건에서 멀어질수록 바탕색으로 넘어가 옆 칸 물건이 들어오지 않게 한다.
      const d = Math.max(c.x0 - X, X - c.x1, c.y0 - Y, Y - c.y1, 0); let keep = inside ? Math.max(0, Math.min(1, (M - d) / (M * 0.6))) : 0;
      const off = inside ? Math.hypot(...[0, 1, 2].map((k) => data[(Y * W + X) * 3 + k] - near[k])) : 0, s = Math.max(0, Math.min(1, (off - 5) / 11));
      keep *= s * s * (3 - 2 * s);
      for (let k = 0; k < 3; k++) { const v = keep ? Math.min(255, data[(Y * W + X) * 3 + k] * (off < 60 ? tint[k] / near[k] : 1 + (tint[k] / near[k] - 1) * Math.max(0, 1 - (off - 60) / 60))) : tint[k]; buf[o + k] = Math.max(0, Math.min(255, Math.round(v * keep + tint[k] * (1 - keep)))); }
    }
    await sharp(buf, { raw: { width: side, height: side, channels: 3 } }).resize(OUT, OUT, { kernel: 'lanczos3' }).png().toFile(decodeURIComponent(new URL(`${ch.items[n]}.png`, out).pathname));
  }
  console.log(ch.id, ch.items.length, cells.slice(0, ch.items.length).map((c) => `${c.x1 - c.x0}x${c.y1 - c.y0}`).join(' '));
}
