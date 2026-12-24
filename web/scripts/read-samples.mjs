// 진열대 찍기 화면의 예시 사진을 실제 서버로 읽어 content/shelf-samples.json 에 적는다.
// 사람이 찍은 사진과 똑같은 길을 지난다: 같은 칸 나누기, 같은 크기, 같은 서버, 같은 맞추기.
// 사용: npx wrangler pages dev 를 띄운 뒤 node scripts/read-samples.mjs http://127.0.0.1:8790
import { existsSync } from 'node:fs';
import fs from 'node:fs/promises';
import sharp from 'sharp';
import { CLOSE, around, confirm, deeper, place, soon, tilesOf } from '../src/lib/shelf-merge.js';
const base = process.argv[2] ?? 'http://127.0.0.1:8790', file = new URL('../content/shelf-samples.json', import.meta.url), list = JSON.parse(await fs.readFile(file, 'utf8'));
// --data: 다시 읽지 않고, 저장해 둔 결과의 추천 수와 AI 픽 숫자만 새 목록으로 맞춘다.
if (base === '--data') {
  if (!existsSync(new URL('../shelf-data/jp.json', import.meta.url))) process.exit();
  for (const [country, samples] of Object.entries(list)) {
    const rows = JSON.parse(await fs.readFile(new URL(`../shelf-data/${country}.json`, import.meta.url)));
    for (const s of samples) for (const r of s.reads) r.match = r.match.flatMap((m) => { const c = rows.find((x) => x.item === m.item && x.local === m.local); return c ? [{ tier: m.tier, item: c.item, local: c.local, ko: c.ko, kind: c.kind, n: c.n, of: c.of, ai: c.ai, ofAi: c.ofAi, rank: c.rank, power: c.power, page: c.page }] : []; });
  }
  await fs.writeFile(file, JSON.stringify(list, null, 1) + '\n');
  process.exit();
}
const only = process.argv.slice(3);
for (const [country, samples] of Object.entries(list)) for (const s of samples) {
  if (only.length && !only.includes(s.file)) continue;
  const photo = sharp(await fs.readFile(new URL(`../src/assets/samples/${s.file}.jpg`, import.meta.url))), { width: W, height: H } = await photo.metadata();
  s.size = [W, H];
  const send = async ({ x, y, w, h }, close = '') => {
    const jpg = await photo.clone().extract({ left: x, top: y, width: Math.min(w, W - x), height: Math.min(h, H - y) }).resize(1024, 1024, { fit: 'inside', withoutEnlargement: true }).jpeg({ quality: 85 }).toBuffer();
    const res = await soon(async () => (await fetch(`${base}/api/shelf?in=${country}${close}`, { method: 'POST', headers: { Origin: base, 'Content-Type': 'text/plain' }, body: `data:image/jpeg;base64,${jpg.toString('base64')}` })).json().catch(() => ({ error: 'model' })), close ? CLOSE : {});
    if (res.error && !close) throw new Error(`${s.file}: ${res.error}`);
    return res;
  };
  const known = new Map(), t0 = Date.now();
  const reads = await Promise.all(tilesOf(W, H).map(async (tile) => (await confirm((await send(tile)).reads.map((r) => ({ ...r, box: place(r.box, tile, W, H) })), (box) => send(around(box, W, H), '&close'), known)).reads));
  s.reads = await deeper(reads.flat(), (box, room) => send(around(box, W, H, room), '&close'));
  for (const r of s.reads) if (r.box) for (const k of ['x', 'y', 'w', 'h']) r.box[k] = Math.round(r.box[k] * 1e4) / 1e4;
  console.log(s.file, tilesOf(W, H).length + '칸', s.reads.length + '개 읽음', ((Date.now() - t0) / 1000).toFixed(1) + '초', [...new Set(s.reads.filter((r) => r.match[0]).map((r) => `${r.match[0].tier}:${r.match[0].ko ?? r.match[0].local} ← ${r.text}`))].join(', '));
}
await fs.writeFile(file, JSON.stringify(list, null, 1) + '\n');
