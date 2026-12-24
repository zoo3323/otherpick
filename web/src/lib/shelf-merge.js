// 사진을 칸으로 나누고, 칸마다 읽은 결과를 한 장의 결과로 합친다. 화면 없이도 돈다.

/** 사진을 네모에 가까운 칸으로 나눈다. 이웃 칸과 조금 겹쳐서 경계에 걸린 제품도 한 칸에는 온전히 들어간다. */
export function tilesOf(W, H) {
  const total = Math.min(W, H) >= 1900 ? 12 : Math.max(W, H) >= 2600 ? 6 : 4; // 넓게 찍은 사진은 잘게 나눠야 작은 이름까지 읽힌다
  let best = null;
  for (let c = 1; c <= total; c++) for (let r = 1; r * c <= total; r++) {
    const score = c * r - Math.abs(Math.log(W / c / (H / r))) * 2.2;
    if (!best || score > best.score) best = { c, r, score };
  }
  const { c, r } = best, w = c > 1 ? Math.round(W / c * 1.14) : W, h = r > 1 ? Math.round(H / r * 1.14) : H;
  return Array.from({ length: c * r }, (_, i) => ({ x: c > 1 ? Math.round((i % c) * (W - w) / (c - 1)) : 0, y: r > 1 ? Math.round(Math.floor(i / c) * (H - h) / (r - 1)) : 0, w, h }));
}
/** 칸 안의 위치(0~1)를 사진 전체의 위치(0~1)로 바꾼다. cut 은 칸 가장자리에 걸려 잘렸을 수 있다는 뜻. */
export function place(box, tile, W, H) {
  if (!box) return null;
  const [x0, y0, x1, y1] = box, cut = x0 < 0.015 || y0 < 0.015 || x1 > 0.985 || y1 > 0.985;
  return { x: (tile.x + x0 * tile.w) / W, y: (tile.y + y0 * tile.h) / H, w: (x1 - x0) * tile.w / W, h: (y1 - y0) * tile.h / H, cut };
}

const pause = (ms, value) => new Promise((ok) => setTimeout(ok, ms, value));
/**
 * 답이 늦으면 같은 것을 한 번 더 보내고 먼저 온 답을 쓴다. 한 칸 때문에 매장에서 1분을 기다리는 일이 있어서 넣었다.
 * wait 안에 답이 없거나 실패하면 다시 보내고, limit 이 지나면 그 칸은 포기한다.
 */
export async function soon(send, { wait = 9000, limit = 26000 } = {}) {
  const bad = (r) => !r || r.error === 'model', stop = pause(limit, { error: 'model' });
  const first = send(), early = await Promise.race([first, pause(wait, null)]);
  if (!bad(early)) return early;
  const second = send(), either = await Promise.race([first.then((r) => (bad(r) ? second : r)), second.then((r) => (bad(r) ? first : r)), stop]);
  return either ?? { error: 'model' };
}

/** 크게 다시 읽기를 기다리는 시간. 답은 보통 1초 안에 오지만 서버가 붐비면 10초를 넘긴다. */
export const CLOSE = { wait: 5000, limit: 18000 };

/** 제품 하나를 가운데 두고 넉넉하게 자를 네모(화소). */
export function around(b, W, H, room = 1.35) {
  const side = Math.min(Math.max(b.w * W, b.h * H) * room, W, H), x = (b.x + b.w / 2) * W - side / 2, y = (b.y + b.h / 2) * H - side / 2;
  return { x: Math.round(Math.max(0, Math.min(W - side, x))), y: Math.round(Math.max(0, Math.min(H - side, y))), w: Math.round(side), h: Math.round(side) };
}
/**
 * 추천 제품으로 보이는 것만 크게 잘라 다시 읽는다. 두 번 다 같은 제품으로 맞아야 남긴다.
 * look(상자) 는 { match } 또는 { error } 를 돌려준다. 확인하지 못한 이름은 '추천 목록에 없는 제품'에도 넣지 않는다.
 */
export async function confirm(reads, look, known = new Map()) {
  const groups = new Map(), out = [];
  let error = null;
  for (const r of reads) {
    if (!r.match.length) { out.push(r); continue; }
    const key = r.match.map((m) => `${m.tier}/${m.item}/${m.local}`).join('|');
    groups.set(key, [...(groups.get(key) ?? []), r]);
  }
  await Promise.all([...groups].map(async ([key, list]) => {
    if (known.get(key)) { out.push(...list); return; } // 다른 칸에서 이미 확인한 제품
    const tries = list.filter((r) => r.box).sort((a, b) => a.box.cut - b.box.cut || b.box.w * b.box.h - a.box.w * a.box.h).slice(0, 2);
    for (const r of tries) {
      const again = await look(r.box);
      if (again.error) { error = again.error; continue; }
      const match = r.match.map((m) => { const a = again.match.find((x) => x.item === m.item && x.local === m.local); return a && { ...m, tier: a.tier === 'near' ? 'near' : m.tier }; }).filter(Boolean);
      if (!match.length) continue;
      // 크게 보니 종류가 달랐으면 크게 읽은 이름을 쓴다. 다른 칸의 같은 이름은 따로 확인한다.
      const kept = match.every((m) => m.tier === r.match[0].tier);
      if (kept) known.set(key, true);
      // 이름은 믿어도 자리는 틀릴 수 있다. 크게 다시 읽어 본 자리에만 sure 를 붙이고, 표시는 그 자리에 건다.
      out.push(...(kept ? list : [r]).map((x) => ({ ...x, box: x === r ? { ...x.box, sure: true } : x.box, text: kept ? x.text : again.text ?? x.text, match })));
      return;
    }
  }));
  return { reads: out, error };
}

/**
 * 제품 하나만 보일 만큼 바짝 비추면 칸 경계에서 이름이 잘린다. 그때는 가운데를 크기를 달리해 두 번 읽고, 둘이 같을 때만 믿는다.
 * look(상자) 는 confirm 과 같다. 돌려주는 것: { read } 또는 { read: null, error }
 */
export async function middle(look) {
  const box = { x: 0.14, y: 0.2, w: 0.72, h: 0.6 }, [a, b] = await Promise.all([look({ x: 0, y: 0, w: 1, h: 1 }), look(box)]);
  if (a.error || b.error) return { read: null, error: a.error ?? b.error };
  const match = a.match.map((m) => { const n = b.match.find((x) => x.item === m.item && x.local === m.local); return n && { ...m, tier: n.tier === 'near' ? 'near' : m.tier }; }).filter(Boolean);
  return { read: match.length ? { text: a.text, box: { ...box, cut: false, sure: true }, match } : null, error: null };
}

/**
 * 넓게 찍으면 "KIRIN BEER"처럼 회사 이름만 읽히는 제품이 많다. 이름을 못 맞춘 것만 크게 잘라 다시 읽는다.
 * 짧게 읽힌 것부터 max 개까지. 크기를 달리한 두 번이 같은 제품으로 맞을 때만 남긴다. look(상자, 여유) 는 confirm 과 같다.
 */
export async function deeper(reads, look, max = 24) {
  const len = (r) => same(r.text).replace(/\d+(ML|L)$|缶ビール|缶/g, '').length + (r.box.cut ? 4 : 0), have = new Set(reads.flatMap((r) => r.match.map((m) => `${m.item}/${m.local}`))), times = new Map(), gone = new Set(), out = [];
  const short = reads.filter((r) => !r.match.length && r.box).sort((a, b) => len(a) - len(b) || b.box.w * b.box.h - a.box.w * a.box.h)
    .filter((r) => { const k = same(r.text), n = times.get(k) ?? 0; times.set(k, n + 1); return n < 4; }).slice(0, max);
  let next = 0; // 한꺼번에 보내면 서버가 밀려서 여덟 개씩 읽는다
  const one = async (r) => {
    const a = await look(r.box, 1.2), hits = (a.match ?? []).filter((m) => m.tier === 'hit');
    if (!hits.length) return;
    if (hits.every((m) => have.has(`${m.item}/${m.local}`))) { gone.add(r); return; } // 이미 찾은 제품이 한 줄 더 있는 것
    for (const room of [1, 1.45]) {
      const b = await look(r.box, room), match = hits.filter((m) => b.match?.some((x) => x.tier === 'hit' && x.item === m.item && x.local === m.local));
      if (match.length) { gone.add(r); out.push({ text: a.text, box: { ...r.box, sure: true }, match }); return; }
    }
  };
  await Promise.all(Array.from({ length: 8 }, async () => { while (next < short.length) await one(short[next++]); }));
  return [...reads.filter((r) => !gone.has(r)), ...out];
}

const same = (s) => s.normalize('NFKC').toUpperCase().replace(/[^\p{L}\p{N}]/gu, '');
const WEIGHT = { hit: 3, brand: 1.5, near: 1 };
/** 이 사진이 어떤 품목의 진열대인지. 사람이 고른 품목이 있으면 그 품목. */
export function shelfOf(reads, picked = null) {
  if (picked) return picked;
  const votes = new Map();
  for (const { match } of reads) for (const m of match) votes.set(m.item, (votes.get(m.item) ?? 0) + WEIGHT[m.tier] / match.length + (m.rank ? 0.5 : 0));
  return [...votes].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
}
const nicer = (a, b) => (a?.sure !== b?.sure && (a?.sure || b?.sure)) ? (a?.sure ? a : b) : !b || (a && (b.cut && !a.cut || a.cut === b.cut && a.w * a.h > b.w * b.h)) ? a : b;

/**
 * reads: [{ text, box, match: [{ tier, item, local, ... }] }]
 * 돌려주는 것: hits(추천 제품), near(이름은 같은데 종류가 다름), brands(추천받은 브랜드), others(추천 목록에 없는 이름)
 */
export function mergeReads(reads, { item: picked = null, chapterOf = {} } = {}) {
  const item = shelfOf(reads, picked), groups = new Map(), others = new Map();
  const close = (m) => m.item === item || (chapterOf[m.item] && chapterOf[m.item] === chapterOf[item]);
  for (const { text, box, match } of reads) {
    // 제품이 맞으면 다른 품목이라도 알려 준다. 브랜드나 이름만 맞은 것은 이 진열대와 같은 묶음일 때만 믿는다.
    const m = match.find((x) => x.item === item) ?? match.find((x) => x.tier === 'hit' || close(x));
    if (!m) { if (!others.has(same(text))) others.set(same(text), text); continue; }
    const key = `${m.tier}/${m.item}/${m.local}`, g = groups.get(key) ?? { ...m, box: null, texts: [] };
    g.box = nicer(box, g.box);
    if (!g.texts.some((x) => same(x) === same(text))) g.texts.push(text);
    groups.set(key, g);
  }
  // AI 픽 숫자가 높은 것부터. 화면에서 가장 크게 짚는 제품과 목록의 첫 제품이 같아야 한다.
  const order = (a, b) => (b.power ?? 0) - (a.power ?? 0) || (b.item === item) - (a.item === item) || (a.rank ?? 9) - (b.rank ?? 9) || b.n / b.of - a.n / a.of;
  const of = (tier) => [...groups.values()].filter((g) => g.tier === tier).sort(order);
  return { item, hits: of('hit'), near: of('near'), brands: of('brand'), others: [...others.values()] };
}
