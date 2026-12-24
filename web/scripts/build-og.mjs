// 공유 그림(1200x630)과 앱 아이콘을 만든다. 실행: node scripts/build-og.mjs
// 글자를 글꼴에서 꺼낸 도형으로 바꿔 SVG에 넣는다. 컴퓨터에 깔린 글꼴 설정에 따라 결과가 달라지지 않게 하려는 것이고,
// 글꼴에 없는 글자가 있으면 네모로 그리지 않고 멈춘다.
import { existsSync } from 'node:fs';
import { mkdir, readFile, readdir, rm } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import subsetFont from 'subset-font';
import { Blob as HbBlob, Buffer as HbBuffer, Face, Font, shape } from 'harfbuzzjs';
import { topProduct } from '../src/lib/seo.js';
import { COUNTRIES } from '../src/lib/countries.js';
import { t } from '../src/lib/copy.js';
import { mergeReads } from '../src/lib/shelf-merge.js';
import { arrange, link } from '../src/lib/labels.js';
import { nounOf, productId } from '../src/lib/product.js';

const at = (p) => fileURLToPath(new URL(`../${p}`, import.meta.url));
const W = 1200;
const H = 630;
const LEFT = 64;
const INK = '#14171C';
const RAIL = '#AAB1BC';

// ---------- 글꼴 ----------
const pretendard = (w) => at(`node_modules/pretendard/dist/public/static/Pretendard-${w}.otf`);
async function loadFont(path, axes) {
  let data = await readFile(path);
  if (axes) {
    let latin = ''; for (let i = 32; i < 0x17f; i++) latin += String.fromCharCode(i);
    data = await subsetFont(data, latin + '\u2018\u2019\u2013', { targetFormat: 'truetype', variationAxes: axes });
  }
  const face = new Face(new HbBlob(data), 0);
  return { font: new Font(face), upem: face.upem, path };
}

function layout(face, text, size) {
  const buffer = new HbBuffer();
  buffer.addText(text);
  buffer.guessSegmentProperties();
  shape(face.font, buffer);
  const scale = size / face.upem;
  let x = 0;
  const glyphs = buffer.getGlyphInfosAndPositions().map((g) => {
    if (g.codepoint === 0) throw new Error(`글꼴에 없는 글자: "${text}" (${face.path})`);
    const placed = { id: g.codepoint, x: x + (g.xOffset ?? 0) };
    x += g.xAdvance ?? 0;
    return placed;
  });
  return { glyphs, scale, width: x * scale };
}
const widthOf = (face, text, size) => layout(face, text, size).width;

function drawText(face, text, { x, y, size, fill }) {
  const { glyphs, scale } = layout(face, text, size);
  return glyphs
    .map((g) => {
      const d = face.font.glyphToPath(g.id);
      return d ? `<path fill="${fill}" transform="translate(${x + g.x * scale} ${y}) scale(${scale} ${-scale})" d="${d}"/>` : '';
    })
    .join('');
}

// ---------- 줄바꿈 ----------
// 띄어쓰기, 가운뎃점, 여는 괄호에서만 줄을 바꾼다. 낱말 중간에서 끊으면 매대 글자와 달라 보인다.
function wrap(face, text, size, max) {
  const lines = [];
  let line = '';
  for (const piece of text.split(/(?<=[ ·・/])|(?=[「『（(])/)) {
    if (line && widthOf(face, (line + piece).trimEnd(), size) > max) {
      lines.push(line.trimEnd());
      line = '';
    }
    line += piece;
  }
  if (line.trim()) lines.push(line.trimEnd());
  return lines.every((l) => widthOf(face, l, size) <= max) ? lines : null;
}
/** 줄 수 안에 들어가는 크기와 줄바꿈을 큰 것부터 모두 돌려준다. */
const options = (face, text, max, sizes, limit) =>
  sizes.map((size) => ({ size, lines: wrap(face, text, size, max) })).filter((o) => o.lines && o.lines.length <= limit);

// ---------- 그리기 ----------
const svg = (background, body) =>
  Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><path fill="${background}" d="M0 0h${W}v${H}H0z"/>${body}</svg>`);
const savePng = (image, file) => image.flatten().png({ palette: true, quality: 92, effort: 7 }).toFile(file);
const BAND = 84;
const band = (color, text, fonts) => `<path fill="${color}" d="M0 ${H - BAND}h${W}v${BAND}H0z"/>` + drawText(fonts.bold, text, { x: LEFT, y: H - 31, size: 30, fill: '#FFFFFF' });
/** 화면과 같은 역 번호 모양의 순위 */
function rankMark(text, { x, y, color }, fonts) {
  const size = 30, w = Math.max(76, widthOf(fonts.black, text, size) + 34);
  return `<rect x="${x + 4}" y="${y + 4}" width="${w - 8}" height="68" rx="15" fill="#fff" stroke="${color}" stroke-width="8"/>` + drawText(fonts.black, text, { x: x + (w - widthOf(fonts.black, text, size)) / 2, y: y + 49, size, fill: INK });
}

async function itemCard(item, chapter, country, fonts) {
  const picture = at(`src/assets/items/${item.slug}.png`);
  if (!existsSync(picture)) throw new Error(`${item.slug}: 품목 그림이 없어요.`);
  const ART = 470, max = W - LEFT - ART - 24;
  const top = topProduct(item);
  const names = [
    ...options(fonts.black, item.name, max, [116, 106, 96, 86], 1),
    ...options(fonts.black, item.name, max, [88, 78, 70], 2),
  ];
  // 화면과 같이 등록 표시는 빼고, 글꼴에 없는 붙임표는 보통 붙임표로 쓴다.
  const shown = top && (top.local || top.ko).replace(/[®™©]/g, '').replace(/[\u2010\u2011]/g, '-');
  const face = !top?.local ? fonts.bold : country.lang === 'ja' ? fonts.ja : fonts.en;
  const products = top ? options(face, shown, max, [66, 60, 54, 48, 43, 38, 34, 30], 3) : [null];
  const FLOOR = H - BAND - 46;
  const heightOf = (p) => (p ? (p.lines.length - 1) * p.size * 1.26 + p.size + 24 + 76 : 0);
  const nameBottom = (n) => 62 + n.size * (1 + (n.lines.length - 1) * 1.12);
  let picked = null;
  for (const n of names) {
    const fits = (p) => FLOOR - heightOf(p) - nameBottom(n) >= 26;
    const p = products.find((o) => fits(o) && (!o || o.size >= 43)) ?? products.find(fits);
    if (p !== undefined) { picked = [n, p]; break; }
  }
  if (!picked) throw new Error(`${item.slug}: 글자가 너무 길어 그림에 들어가지 않아요.`);
  const [name, product] = picked;

  let y = 62 + name.size * 0.84, body = '';
  for (const line of name.lines) {
    body += drawText(fonts.black, line, { x: LEFT - name.size * 0.04, y, size: name.size, fill: INK });
    y += name.size * 1.12;
  }
  if (product) {
    let py = FLOOR - (product.lines.length - 1) * product.size * 1.26 - product.size * 0.1;
    const my = py - product.size * 0.9 - 24 - 76;
    if (top.rank) body += rankMark(t('route.place', { rank: top.rank }), { x: LEFT, y: my, color: chapter.color }, fonts);
    const mw = top.rank ? Math.max(76, widthOf(fonts.black, t('route.place', { rank: top.rank }), 30) + 34) + 18 : 0;
    body += drawText(fonts.bold, t('item.asked', { tongue: country.tongue }), { x: LEFT + mw, y: my + 49, size: 30, fill: INK });
    for (const line of product.lines) {
      // 여는 괄호는 왼쪽 절반이 비어 있어 그만큼 당겨야 줄이 맞는다.
      const x = LEFT - (/^[「『（]/.test(line) ? product.size * 0.45 : 0);
      body += drawText(face, line, { x, y: py, size: product.size, fill: INK });
      py += product.size * 1.26;
    }
  }
  body += band(chapter.color, `${t('site.name')}  ·  ${t('og.data')}`, fonts);
  const art = { input: await sharp(picture).resize(ART, ART).png().toBuffer(), left: W - ART - 8, top: Math.round((H - BAND - ART) / 2) };
  await savePng(sharp(await sharp(svg(chapter.tint, body)).composite([art]).png().toBuffer()), at(`public/og/${country.id}-${item.slug}.png`));
}

/** 첫 화면의 노선도를 그대로 옮긴다: 질문 하나가 세 언어에서 서로 다른 1위로 갈라진다. */
/** 제품 공유 그림. 링크만 받아도 그림을 직원에게 보여줄 수 있게 현지어 이름을 가장 크게 쓴다. */
async function productCard(p, item, chapter, country, fonts) {
  const face = country.lang === 'ja' ? fonts.ja : fonts.en, max = W - LEFT * 2;
  const name = p.local.replace(/[®™©]/g, '').replace(/[\u2010\u2011]/g, '-');
  const fit = options(face, name, max, [128, 116, 104, 94, 84, 76, 68, 60, 54, 48, 42], 3).find((o) => o.lines.length * o.size * 1.24 <= 330);
  if (!fit) throw new Error(`${name}: 이름이 너무 길어 공유 그림에 들어가지 않아요.`);
  const asks = COUNTRIES[country.id].ask, ask = (p.kind === 'brand' ? asks.brand(nounOf(country.id, item, p, words[country.id])) : asks.product)[0][0].replace(/\u200b/g, '');
  let body = drawText(face, ask, { x: LEFT, y: 92, size: 40, fill: INK });
  const high = fit.lines.length * fit.size * 1.24;
  let y = 122 + (H - BAND - 122 - 84 - high) / 2 + fit.size * 0.96;
  for (const line of fit.lines) { body += drawText(face, line, { x: LEFT - (/^[「『（]/.test(line) ? fit.size * 0.45 : 0), y, size: fit.size, fill: INK }); y += fit.size * 1.24; }
  const ko = p.ko && options(fonts.black, p.ko, max, [38, 34, 30, 26], 1)[0];
  if (ko) body += drawText(fonts.black, ko.lines[0], { x: LEFT, y: H - BAND - 34, size: ko.size, fill: INK });
  body += band(chapter.color, `${t('site.name')}  ·  ${item.name}  ·  ${t('og.data')}`, fonts);
  await savePng(sharp(svg('#FFFFFF', body)), at(`public/og/p/${productFile(country.id, item, p)}`));
}
const productFile = (id, item, p) => `${id}-${item.slug}-${productId(p.page)}.png`;

/** 질문 공유 그림. 그 질문에서 AI 몇 개가 어떤 제품을 추천했는지 그대로 보여준다. */
async function questionCard(q, items, country, chapter, fonts) {
  const face = country.lang === 'ja' ? fonts.ja : fonts.en, max = W - LEFT * 2;
  const rows = [...new Map(items.flatMap((i) => i.questions.find((x) => x.slug === q.slug).picks.map(({ at: n, ais }) => [i.products[n].local, { p: i.products[n], ais }]))).values()].sort((a, b) => b.ais - a.ais).slice(0, 3);
  const ko = options(fonts.black, q.ko, max, [68, 60, 54, 48, 42], 2)[0], local = options(face, q.local, max, [32, 28, 25], 2)[0];
  let y = 58 + ko.size * 0.86, body = '';
  for (const line of ko.lines) { body += drawText(fonts.black, line, { x: LEFT, y, size: ko.size, fill: INK }); y += ko.size * 1.18; }
  y += 4 - (ko.size - 40) * 0.3;
  for (const line of local.lines) { body += drawText(face, line, { x: LEFT, y, size: local.size, fill: '#565D68' }); y += local.size * 1.35; }
  const top = y + 14, step = Math.min(96, (H - BAND - 26 - top) / Math.max(1, rows.length));
  rows.forEach(({ p, ais }, n) => {
    const cy = top + step * (n + 0.5);
    for (let i = 0; i < q.aisTotal; i++) body += `<circle cx="${LEFT + 16 + i * 40}" cy="${cy}" r="13" fill="${i < ais ? chapter.color : '#fff'}" stroke="${chapter.color}" stroke-width="6"/>`;
    const x = LEFT + q.aisTotal * 40 + 24, name = options(fonts.black, p.ko || p.local, W - LEFT - x - 170, [42, 38, 34, 30, 26, 23], 1)[0];
    if (!name) throw new Error(`${q.slug}: 이름이 너무 길어요.`);
    const count = `${q.aisTotal}개 중 ${ais}개`;
    body += drawText(fonts.black, name.lines[0], { x, y: cy + name.size * 0.35, size: name.size, fill: INK }) + drawText(fonts.bold, count, { x: W - LEFT - widthOf(fonts.bold, count, 28), y: cy + 10, size: 28, fill: INK });
  });
  body += band(chapter.color, `${t('site.name')}  ·  ${t('og.data')}`, fonts);
  await savePng(sharp(svg('#FFFFFF', body)), at(`public/og/q/${country.id}-${q.slug}.png`));
}

/** 설명 화면 그림: 같은 질문을 세 언어로 물었다는 것 */
async function aboutCard(fonts, color) {
  const title = options(fonts.black, t('about.title'), W - LEFT * 2, [88, 80, 72], 1)[0];
  let body = drawText(fonts.black, title.lines[0], { x: LEFT - 3, y: 140, size: title.size, fill: INK });
  [[fonts.black, '세안제 추천해 줘'], [fonts.ja, 'おすすめの洗顔料は？'], [fonts.en, 'What are the best face washes?']].forEach(([face, text], n) => {
    const y = 196 + n * 112, w = widthOf(face, text, 40) + 60;
    body += `<rect x="${LEFT}" y="${y}" width="${w}" height="84" rx="18" fill="${n ? color : INK}"/>` + drawText(face, text, { x: LEFT + 30, y: y + 56, size: 40, fill: '#FFFFFF' });
  });
  body += band(INK, `${t('site.name')}  ·  ${t('og.data')}`, fonts);
  await savePng(sharp(svg('#FFFFFF', body)), at('public/og/about.png'));
}

/** 세 언어 1위가 어느 나라 브랜드인지 세어 역으로 늘어놓은 그림 */
async function diffCard(books, fonts) {
  const { brands } = JSON.parse(await readFile(at('content/origin.json'), 'utf8')), us = new Map(books.us.items.map((i) => [i.slug, i]));
  const rows = books.jp.items.filter((i) => us.has(i.slug) && [i.koTop, i.localTop, us.get(i.slug).localTop].every((n) => brands[n]));
  const colorOf = Object.fromEntries(books.jp.chapters.map((c) => [c.id, c.color]));
  const title = options(fonts.black, t('diff.title'), W - LEFT * 2, [72, 66, 60, 54], 1)[0];
  let body = drawText(fonts.black, title.lines[0], { x: LEFT - 3, y: 118, size: title.size, fill: INK });
  [['한국어', '한국', 'KR', (i) => i.koTop], ['일본어', '일본', 'JP', (i) => i.localTop], ['영어', '미국', 'US', (i) => us.get(i.slug).localTop]].forEach(([tongue, place, code, top], n) => {
    const y = 218 + n * 116, cells = rows.map((i) => [brands[top(i)] === code, colorOf[i.chapter]]).sort((a, b) => b[0] - a[0]), step = (W - LEFT * 2) / cells.length;
    body += drawText(fonts.bold, t('route.in', { tongue }), { x: LEFT, y, size: 32, fill: INK });
    const count = `${place} 브랜드 ${cells.filter(([on]) => on).length}개`;
    body += drawText(fonts.black, count, { x: W - LEFT - widthOf(fonts.black, count, 36), y, size: 36, fill: INK });
    cells.forEach(([on, color], i) => { const x = LEFT + step * (i + 0.5); body += `<circle cx="${x}" cy="${y + 38}" r="9" fill="${on ? color : '#fff'}" stroke="${on ? color : RAIL}" stroke-width="5"/>`; });
  });
  body += band(INK, `${t('site.name')}  ·  ${t('og.data')}`, fonts);
  await savePng(sharp(svg('#FFFFFF', body)), at('public/og/diff.png'));
}

/** 같은 AI에 언어만 바꿔 물은 결과. 동그라미 하나가 AI 하나에 물은 질문 하나다. */
async function aiCard(fonts, [none, two, all]) {
  const rows = JSON.parse(await readFile(at('src/data/same.json'), 'utf8')).questions.flatMap((q) => q.rows), n = (k) => rows.filter((r) => r.kinds === k).length;
  const cells = [[n(3), none, none], [n(2), '#FFFFFF', two], [n(1), '#FFFFFF', all]].flatMap(([count, fill, line]) => Array.from({ length: count }, () => [fill, line]));
  const title = options(fonts.black, t('ai.title'), W - LEFT * 2, [80, 72, 66, 60], 1)[0], cols = 20, step = (W - LEFT * 2) / cols, r = 15, sub = options(fonts.bold, t('og.ai', { total: rows.length, n: n(3) }), W - LEFT * 2, [38, 36, 34, 32], 1)[0];
  let body = drawText(fonts.black, title.lines[0], { x: LEFT - 3, y: 122, size: title.size, fill: INK });
  body += drawText(fonts.bold, sub.lines[0], { x: LEFT, y: 186, size: sub.size, fill: INK });
  cells.forEach(([fill, line], i) => { body += `<circle cx="${LEFT + step * (i % cols + 0.5)}" cy="${238 + Math.floor(i / cols) * 44}" r="${r}" fill="${fill}" stroke="${line}" stroke-width="7"/>`; });
  body += drawText(fonts.bold, t('og.key', { n: n(3), two: n(2), all: n(1) }), { x: LEFT, y: 522, size: 28, fill: INK });
  body += band(INK, `${t('site.name')}  ·  ${t('og.data')}`, fonts);
  await savePng(sharp(svg('#FFFFFF', body)), at('public/og/ai.png'));
}

/** 쓰던 제품이 현지어로는 몇 위인지. 줄 하나가 제품 하나다. */
async function myCard(jp, fonts) {
  const names = JSON.parse(await readFile(at('content/names.ko.json'), 'utf8')), known = JSON.parse(await readFile(at('content/ko-known.json'), 'utf8')).jp;
  const rows = ['suncare', 'pens', 'icecream', 'snacks'].map((slug) => jp.items.find((i) => i.slug === slug)).filter((i) => i?.koTop).map((i) => {
    const pair = (known[i.slug] ?? []).find((k) => i.koLeaders.includes(k.ko) && i.products.some((p) => p.rank && p.local === k.local)), ko = pair?.ko ?? i.koTop;
    return { ko: names[ko] ?? ko, rank: pair ? i.products.find((p) => p.local === pair.local).rank : null, brand: pair && pair.same !== '제품', color: jp.chapters.find((c) => c.id === i.chapter).color };
  });
  const title = options(fonts.black, t('my.title'), W - LEFT * 2, [58, 54, 50, 46], 1)[0];
  let body = drawText(fonts.black, title.lines[0], { x: LEFT - 2, y: 116, size: title.size, fill: INK });
  rows.forEach((r, n) => {
    const y = 176 + n * 88, say = r.rank ? `일본어 ${r.brand ? '브랜드 ' : ''}${t('route.place', { rank: r.rank })}` : '일본어 1~3위에 없음';
    body += `<circle cx="${LEFT + 20}" cy="${y + 26}" r="15" fill="${r.rank ? r.color : '#fff'}" stroke="${r.rank ? r.color : RAIL}" stroke-width="8"/>` + drawText(fonts.bold, r.ko, { x: LEFT + 60, y: y + 39, size: 38, fill: INK });
    body += drawText(fonts.black, say, { x: W - LEFT - widthOf(fonts.black, say, 38), y: y + 39, size: 38, fill: r.rank ? r.color : INK });
  });
  body += band(INK, `${t('site.name')}  ·  ${t('og.data')}`, fonts);
  await savePng(sharp(svg('#FFFFFF', body)), at('public/og/my.png'));
}

/** 진열대 찍기. 매장 장면(AI로 만든 사진) 옆에 무엇을 하는지 적는다. */
/** 측정기 화면을 그대로 옮긴 그림: 실제 진열대 사진에서 추천받은 제품마다 이름과 AI 픽 숫자가 붙는다. */
async function scopeCard(fonts, country, title, sub, out) {
  const samples = await readContent('shelf-samples');
  const { s, hits } = samples[country].map((x) => ({ s: x, hits: mergeReads(x.reads, {}).hits.filter((y) => y.box && y.power) })).sort((p, q) => q.hits.length - p.hits.length)[0];
  const file = at(`src/assets/samples/${s.file}.jpg`), { width: PW, height: PH } = await sharp(file).metadata(), LEFT_EDGE = 520;
  // 글자 오른쪽에 제품이 가장 많이 들어오는 자리를 고른다. 가장 높은 제품은 꼭 넣는다.
  const mid = (h) => [(h.box.x + h.box.w / 2) * PW, (h.box.y + h.box.h / 2) * PH];
  let best = null;
  for (const zoom of [1, 1.12, 1.25]) {
    const k = Math.max(W / PW, H / PH) * zoom;
    for (let left = -Math.round(300 / k / 20) * 20; left <= PW - W / k + 1; left += 20) for (let top = 0; top <= PH - H / k + 1; top += 20) {
      const inside = hits.filter((h) => { const [x, y] = mid(h).map((v, i) => (v - [left, top][i]) * k); return x > LEFT_EDGE + 40 && x < W - 40 && y > 50 && y < H - 44; });
      if (inside.includes(hits[0]) && (!best || inside.length > best.inside.length)) best = { inside, left: Math.round(left), top: Math.round(top), k };
    }
  }
  const { inside, left, top, k } = best, gap = Math.max(0, Math.round(-left * k)), from = Math.max(0, left); // 사진이 모자란 왼쪽은 글자 자리라 어둡게 채운다
  const photo = await sharp(await sharp(file).extract({ left: from, top, width: Math.min(PW - from, Math.round((W - gap) / k)), height: Math.min(PH - top, Math.round(H / k)) }).resize(W - gap, H).toBuffer()).extend({ left: gap, background: INK }).toBuffer();
  const dim = await sharp(photo).grayscale().linear(0.4, 0).toColourspace('srgb').png().toBuffer(), lit = [], first = hits[0].power;
  const spots = inside.map((h) => { const [x, y] = mid(h); return { x: (x - left) * k, y: (y - top) * k, w: h.box.w * PW * k + 12, h: h.box.h * PH * k + 12 }; });
  const names = inside.map((h, n) => { const size = n ? 21 : 30, name = h.ko ?? h.local; return { name, size, nw: widthOf(fonts.black, name, size), num: String(h.power) }; });
  const sizes = names.map((q, n) => (n ? { w: q.nw + widthOf(fonts.black, q.num, 27) + 34, h: 40 } : { w: Math.max(q.nw, widthOf(fonts.black, t('scope.power'), 24) + 12 + widthOf(fonts.black, q.num, 72)) + 36, h: 124 }));
  const put = arrange(spots, sizes, { left: LEFT_EDGE, top: 14, right: W - 14, bottom: H - 14 });
  let body = '';
  for (const [n, q] of spots.entries()) {
    const x = Math.round(Math.max(0, q.x - q.w / 2)), y = Math.round(Math.max(0, q.y - q.h / 2)), w = Math.round(Math.min(q.w, W - x)), h = Math.round(Math.min(q.h, H - y)), l = Math.min(20, w * 0.32), color = inside[n].power === first ? '#FFD21F' : '#FFFFFF';
    lit.push({ input: await sharp(photo).extract({ left: x, top: y, width: w, height: h }).toBuffer(), left: x, top: y });
    const tie = link(put[n], q), d = [[x, y, 1, 1], [x + w, y, -1, 1], [x + w, y + h, -1, -1], [x, y + h, 1, -1]].map(([a, b, i, j]) => `M${a} ${b + j * l}V${b}H${a + i * l}`).join('') + (tie ? `M${tie[0]} ${tie[1]}L${tie[2]} ${tie[3]}` : '');
    body += `<path d="${d}" fill="none" stroke="${INK}" stroke-width="9" stroke-linejoin="round" stroke-linecap="round"/><path d="${d}" fill="none" stroke="${color}" stroke-width="5" stroke-linejoin="round" stroke-linecap="round"/>`;
  }
  put.forEach((p, n) => {
    const q = names[n], yellow = inside[n].power === first;
    body += `<rect x="${p.x}" y="${p.y}" width="${p.w}" height="${p.h}" rx="${n ? 10 : 14}" fill="${yellow ? '#FFD21F' : '#FFFFFF'}" stroke="${INK}" stroke-width="4"/>`;
    if (n) { body += drawText(fonts.black, q.name, { x: p.x + 12, y: p.y + 27, size: q.size, fill: INK }) + drawText(fonts.black, q.num, { x: p.x + p.w - 12 - widthOf(fonts.black, q.num, 27), y: p.y + 30, size: 27, fill: INK }); return; }
    const nw = widthOf(fonts.black, q.num, 72), lw = widthOf(fonts.black, t('scope.power'), 24), x = p.x + (p.w - nw - lw - 12) / 2;
    body += drawText(fonts.black, q.name, { x: p.x + (p.w - q.nw) / 2, y: p.y + 40, size: q.size, fill: INK }) + drawText(fonts.black, t('scope.power'), { x, y: p.y + 106, size: 24, fill: INK }) + drawText(fonts.black, q.num, { x: x + lw + 12, y: p.y + 106, size: 72, fill: INK });
  });
  const head = options(fonts.black, title.replace(/\u00a0/g, ' '), 470, [92, 84, 76, 68, 62, 56, 50], 2)[0], say = options(fonts.bold, sub, 440, [33, 30, 28], 4)[0];
  let yy = 150; for (const line of head.lines) { body += drawText(fonts.black, line, { x: 56, y: yy, size: head.size, fill: '#FFFFFF' }); yy += head.size * 1.18; }
  yy += 6; for (const line of say.lines) { body += drawText(fonts.bold, line, { x: 58, y: yy, size: say.size, fill: '#FFFFFF' }); yy += say.size * 1.42; }
  body += drawText(fonts.bold, t('og.data'), { x: 58, y: H - 74, size: 21, fill: '#FFFFFF' }) + drawText(fonts.bold, `사진: ${s.by}, ${s.license.replace(/ \(.*/, '')}`, { x: 58, y: H - 42, size: 21, fill: '#FFFFFF' });
  const over = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><defs><linearGradient id="g"><stop offset="0" stop-color="${INK}" stop-opacity=".96"/><stop offset=".4" stop-color="${INK}" stop-opacity=".9"/><stop offset=".52" stop-color="${INK}" stop-opacity="0"/></linearGradient></defs><rect width="${W}" height="${H}" fill="url(#g)"/>${body}</svg>`);
  await sharp(dim).composite([...lit, { input: over, left: 0, top: 0 }]).png({ palette: true, quality: 90, effort: 9 }).toFile(at(out));
}

async function icons(source, mark) {
  // 안드로이드가 둥글게 잘라도 노선이 남도록 maskable만 그림을 줄인다.
  const masked = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><path fill="${INK}" d="M0 0h512v512H0z"/><g transform="translate(256 256) scale(.72) translate(-256 -240)">${mark}</g></svg>`;
  for (const [file, size, input] of [
    ['icon-192.png', 192, source],
    ['icon-512.png', 512, source],
    ['apple-touch-icon.png', 180, source.replace(' rx="112"', '')],
    ['maskable-512.png', 512, masked],
  ]) await sharp(Buffer.from(input), { density: 288 }).resize(size, size).png({ palette: true, quality: 92 }).toFile(at(`public/icons/${file}`));
}

const favicon = await readFile(at('public/icons/favicon.svg'), 'utf8');
const mark = favicon.match(/<g id="mark">([\s\S]*?)<\/g>/)[1];
const fonts = {
  black: await loadFont(pretendard('ExtraBold')),
  bold: await loadFont(pretendard('Bold')),
  semibold: await loadFont(pretendard('SemiBold')),
  en: await loadFont(at('fonts-src/Overpass-wght.ttf'), { wght: 800 }),
  ja: await loadFont(at('fonts-src/BIZUDPGothic-Bold.ttf')),
};
for (const dir of ['p', 'q']) await mkdir(at(`public/og/${dir}`), { recursive: true });
const readContent = async (f) => JSON.parse(await readFile(at(`content/${f}.json`), 'utf8'));
const words = Object.fromEntries(await Promise.all(Object.keys(COUNTRIES).map(async (id) => [id, { locals: await readContent(`${id}/items`), shelves: await readContent(`${id}/shelves`) }])));
await icons(favicon, mark);
console.log('아이콘 4개를 만들었어요.');

const keepProducts = new Set(), keepQuestions = new Set(), keep = new Set(['home.png', 'home-us.png', 'diff.png', 'ai.png', 'my.png', 'about.png', 'shelf.png']), books = {};
for (const id of Object.keys(COUNTRIES)) books[id] = JSON.parse(await readFile(at(`src/data/${id}.json`), 'utf8'));
await scopeCard(fonts, 'jp', t('site.name'), t('home.lead'), 'public/og/home.png');
await scopeCard(fonts, 'us', t('site.name'), t('home.lead'), 'public/og/home-us.png');
await diffCard(books, fonts);
await aboutCard(fonts, books.jp.chapters[0].color);
await myCard(books.jp, fonts);
await scopeCard(fonts, 'jp', t('scan.title'), t('og.shelf.sub'), 'public/og/shelf.png');
await aiCard(fonts, ['#C9245F', '#007A56', '#1A5FCB']);
for (const [id, { items, chapters }] of Object.entries(books)) {
  const chapterOf = new Map(chapters.map((c) => [c.id, c]));
  for (const item of items) {
    await itemCard(item, chapterOf.get(item.chapter), COUNTRIES[id], fonts);
    keep.add(`${id}-${item.slug}.png`);
    for (const p of item.products) { await productCard(p, item, chapterOf.get(item.chapter), COUNTRIES[id], fonts); keepProducts.add(productFile(id, item, p)); }
  }
  const asked = new Map();
  for (const item of items) for (const q of item.questions) if (q.ko && q.picks.length) asked.set(q.slug, [...(asked.get(q.slug) ?? []), item]);
  for (const [slug, list] of asked) { await questionCard(list[0].questions.find((q) => q.slug === slug), list, COUNTRIES[id], chapterOf.get(list[0].chapter), fonts); keepQuestions.add(`${id}-${slug}.png`); }
}
// 목록에서 빠진 품목의 옛 그림은 지운다.
for (const file of await readdir(at('public/og'))) if (file.endsWith('.png') && !keep.has(file)) await rm(at(`public/og/${file}`));
for (const file of await readdir(at('public/og/p'))) if (!keepProducts.has(file)) await rm(at(`public/og/p/${file}`));
for (const file of await readdir(at('public/og/q'))) if (!keepQuestions.has(file)) await rm(at(`public/og/q/${file}`));
console.log(`첫 화면 2장, 비교 3장, 설명, 진열대, 품목 ${keep.size - 7}장, 제품 ${keepProducts.size}장, 질문 ${keepQuestions.size}장의 공유 그림을 만들었어요.`);
